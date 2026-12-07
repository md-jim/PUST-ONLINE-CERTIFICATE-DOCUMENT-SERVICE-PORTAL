package files

import (
	"bytes"
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"pust-portal/backend/internal/domain"
	"pust-portal/backend/internal/httputil"
	"pust-portal/backend/internal/middleware"
	"pust-portal/backend/internal/permissions"
)

var allowedExts = map[string][]string{
	".pdf":  {"application/pdf"},
	".jpg":  {"image/jpeg"},
	".jpeg": {"image/jpeg"},
	".png":  {"image/png"},
}

var allowedKinds = map[string]bool{
	"": true, "id": true, "academic": true, "payment": true, "other": true,
}

// Service manages validated file uploads and authorized downloads.
type Service struct {
	db        *sql.DB
	uploadDir string
}

// NewService ensures uploadDir exists and returns a file Service.
func NewService(db *sql.DB, uploadDir string) (*Service, error) {
	if err := os.MkdirAll(uploadDir, 0o750); err != nil {
		return nil, fmt.Errorf("create upload dir %q: %w", uploadDir, err)
	}
	return &Service{db: db, uploadDir: uploadDir}, nil
}

// FileRules loads current file limits from DB settings (or defaults 2 MB / 10 files).
func (s *Service) FileRules(ctx context.Context) (maxSizeBytes int64, maxFiles int) {
	maxSizeBytes = 2 * 1024 * 1024
	maxFiles = 10
	if s.db == nil {
		return maxSizeBytes, maxFiles
	}
	var raw string
	if err := s.db.QueryRowContext(ctx, `SELECT value_json FROM settings WHERE setting_key = 'files'`).Scan(&raw); err == nil {
		var fs domain.FileSettings
		if json.Unmarshal([]byte(raw), &fs) == nil {
			if fs.MaxSizeMB >= 0.1 {
				maxSizeBytes = int64(fs.MaxSizeMB * 1024 * 1024)
			}
			if fs.MaxFiles >= 1 {
				maxFiles = fs.MaxFiles
			}
		}
	}
	return maxSizeBytes, maxFiles
}

// ValidateContent checks file extension, size, and magic bytes.
func ValidateContent(name string, content []byte, maxSizeBytes int64) (string, error) {
	cleanName := filepath.Base(strings.TrimSpace(name))
	if cleanName == "" || cleanName == "." || cleanName == ".." {
		return "", errors.New("Invalid file name.")
	}
	ext := strings.ToLower(filepath.Ext(cleanName))
	allowedMimes, ok := allowedExts[ext]
	if !ok {
		return "", fmt.Errorf("“%s” has an unsupported file type. Accepted: PDF, JPG, PNG.", cleanName)
	}
	size := int64(len(content))
	if size == 0 {
		return "", fmt.Errorf("“%s” is empty.", cleanName)
	}
	if size > maxSizeBytes {
		return "", fmt.Errorf("“%s” exceeds the maximum allowed file size.", cleanName)
	}

	detected := detectMIME(content)
	mimeOK := false
	for _, m := range allowedMimes {
		if detected == m {
			mimeOK = true
			break
		}
	}
	if !mimeOK {
		return "", fmt.Errorf("“%s” content does not match its extension (%s).", cleanName, detected)
	}
	return detected, nil
}

func detectMIME(data []byte) string {
	if bytes.HasPrefix(data, []byte("%PDF-")) {
		return "application/pdf"
	}
	if len(data) >= 3 && data[0] == 0xFF && data[1] == 0xD8 && data[2] == 0xFF {
		return "image/jpeg"
	}
	if len(data) >= 8 && bytes.Equal(data[:8], []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'}) {
		return "image/png"
	}
	return http.DetectContentType(data)
}

// Upload handles POST /api/v1/files (multipart/form-data).
func (s *Service) Upload(w http.ResponseWriter, r *http.Request) {
	user, ok := middleware.UserFromContext(r.Context())
	if !ok {
		httputil.WriteError(w, http.StatusUnauthorized, "unauthorized", "Authentication required.", nil)
		return
	}

	maxBytes, _ := s.FileRules(r.Context())
	// Cap total multipart body slightly above maxBytes for form headers.
	r.Body = http.MaxBytesReader(w, r.Body, maxBytes+512*1024)
	if err := r.ParseMultipartForm(maxBytes + 512*1024); err != nil {
		httputil.WriteError(w, http.StatusBadRequest, "file_too_large", "Uploaded file exceeds maximum allowed size.", nil)
		return
	}

	fh, header, err := r.FormFile("file")
	if err != nil {
		httputil.WriteError(w, http.StatusBadRequest, "missing_file", "Choose a file to upload.", nil)
		return
	}
	defer func() { _ = fh.Close() }()

	data, err := io.ReadAll(io.LimitReader(fh, maxBytes+1))
	if err != nil {
		httputil.WriteError(w, http.StatusBadRequest, "read_error", "Could not read uploaded file.", nil)
		return
	}

	mimeType, err := ValidateContent(header.Filename, data, maxBytes)
	if err != nil {
		httputil.WriteError(w, http.StatusUnprocessableEntity, "invalid_file", err.Error(), nil)
		return
	}

	kind := strings.TrimSpace(r.FormValue("kind"))
	if !allowedKinds[kind] {
		kind = ""
	}

	fileID := makeFileID("file")
	ext := strings.ToLower(filepath.Ext(filepath.Base(header.Filename)))
	storageKey := fileID + ext
	diskPath := filepath.Join(s.uploadDir, storageKey)
	if err := os.WriteFile(diskPath, data, 0o640); err != nil {
		httputil.WriteError(w, http.StatusInternalServerError, "storage_error", "Could not store uploaded file.", nil)
		return
	}

	now := time.Now().UTC()
	cleanName := filepath.Base(strings.TrimSpace(header.Filename))
	if _, err := s.db.ExecContext(r.Context(),
		`INSERT INTO application_files (id, application_id, name, size_bytes, mime_type, kind, storage_key, uploaded_by, added_at)
		 VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?)`,
		fileID, cleanName, int64(len(data)), mimeType, kind, storageKey, user.ID, now,
	); err != nil {
		_ = os.Remove(diskPath)
		httputil.WriteError(w, http.StatusInternalServerError, "db_error", "Could not record uploaded file.", nil)
		return
	}

	httputil.WriteJSON(w, http.StatusCreated, domain.ApplicationFile{
		ID:      fileID,
		Name:    cleanName,
		Size:    int64(len(data)),
		Type:    mimeType,
		Kind:    kind,
		AddedAt: now.Format(time.RFC3339Nano),
	})
}

// Download handles GET /api/v1/files/{id} with ownership/scope checks.
func (s *Service) Download(w http.ResponseWriter, r *http.Request) {
	user, ok := middleware.UserFromContext(r.Context())
	if !ok {
		httputil.WriteError(w, http.StatusUnauthorized, "unauthorized", "Authentication required.", nil)
		return
	}

	id := r.PathValue("id")
	var appID sql.NullString
	var name, mimeType, storageKey, uploadedBy string
	err := s.db.QueryRowContext(r.Context(),
		`SELECT application_id, name, mime_type, storage_key, uploaded_by FROM application_files WHERE id = ?`,
		id,
	).Scan(&appID, &name, &mimeType, &storageKey, &uploadedBy)
	if errors.Is(err, sql.ErrNoRows) {
		httputil.WriteError(w, http.StatusNotFound, "not_found", "File not found.", nil)
		return
	}
	if err != nil {
		httputil.WriteError(w, http.StatusInternalServerError, "db_error", "Could not load file metadata.", nil)
		return
	}

	authorized := false
	if !appID.Valid {
		authorized = uploadedBy == user.ID || user.Role == domain.RoleSuperAdmin
	} else if user.Role == domain.RoleStudent {
		var ownerID string
		if err := s.db.QueryRowContext(r.Context(), `SELECT student_id FROM applications WHERE id = ?`, appID.String).Scan(&ownerID); err == nil {
			authorized = ownerID == user.ID
		}
	} else if domain.IsAdminRole(user.Role) {
		app, err := loadAppScopeInfo(r.Context(), s.db, appID.String)
		if err == nil {
			authorized = permissions.CanView(user, app)
		}
	}

	if !authorized {
		httputil.WriteError(w, http.StatusForbidden, "forbidden", "You do not have permission to access this file.", nil)
		return
	}

	diskPath := filepath.Join(s.uploadDir, filepath.Base(storageKey))
	f, err := os.Open(diskPath)
	if err != nil {
		httputil.WriteError(w, http.StatusNotFound, "file_missing", "File content is unavailable on storage.", nil)
		return
	}
	defer func() { _ = f.Close() }()

	w.Header().Set("Content-Type", mimeType)
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, strings.ReplaceAll(filepath.Base(name), `"`, "")))
	_, _ = io.Copy(w, f)
}

func loadAppScopeInfo(ctx context.Context, db *sql.DB, appID string) (domain.Application, error) {
	var app domain.Application
	var deptID string
	var unitType, unitID sql.NullString
	err := db.QueryRowContext(ctx,
		`SELECT id, student_id, department_id, assigned_unit_type, assigned_unit_id FROM applications WHERE id = ?`,
		appID,
	).Scan(&app.ID, &app.StudentID, &deptID, &unitType, &unitID)
	if err != nil {
		return app, err
	}
	app.Academic.DepartmentID = deptID
	if unitType.Valid {
		app.AssignedTo.Type = unitType.String
	}
	if unitID.Valid {
		v := unitID.String
		app.AssignedTo.ID = &v
	}
	rows, err := db.QueryContext(ctx, `SELECT unit_id FROM application_history WHERE application_id = ? AND unit_id IS NOT NULL`, appID)
	if err == nil {
		defer func() { _ = rows.Close() }()
		for rows.Next() {
			var uid string
			if rows.Scan(&uid) == nil {
				u := uid
				app.History = append(app.History, domain.HistoryEntry{UnitID: &u})
			}
		}
	}
	return app, nil
}

func makeFileID(prefix string) string {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	return fmt.Sprintf("%s-%s", prefix, hex.EncodeToString(b))
}
