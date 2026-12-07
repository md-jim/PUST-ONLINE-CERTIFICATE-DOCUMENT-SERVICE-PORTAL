package portal

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"pust-portal/backend/internal/domain"
	"pust-portal/backend/internal/httputil"
	"pust-portal/backend/internal/workflow"
)

// AppError represents a structured HTTP error returned by portal services.
type AppError struct {
	Status  int
	Code    string
	Message string
	Fields  map[string]string
}

func (e *AppError) Error() string { return e.Message }

func errResp(status int, code, msg string, fields ...map[string]string) error {
	var f map[string]string
	if len(fields) > 0 {
		f = fields[0]
	}
	return &AppError{Status: status, Code: code, Message: msg, Fields: f}
}

func writeErr(w http.ResponseWriter, err error) {
	var ae *AppError
	if errors.As(err, &ae) {
		httputil.WriteError(w, ae.Status, ae.Code, ae.Message, ae.Fields)
		return
	}
	httputil.WriteError(w, http.StatusInternalServerError, "internal_error", "Something went wrong.", nil)
}

// Service implements all portal business operations backed by MySQL 8+.
type Service struct {
	db *sql.DB
}

// NewService creates a portal Service.
func NewService(db *sql.DB) *Service {
	return &Service{db: db}
}

func makeID(prefix string) string {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	return fmt.Sprintf("%s-%s", prefix, hex.EncodeToString(b))
}

func requireText(v, label string, max int) (string, error) {
	t := strings.TrimSpace(v)
	if t == "" {
		return "", errResp(http.StatusUnprocessableEntity, "validation_failed", fmt.Sprintf("%s is required.", label))
	}
	if len([]rune(t)) > max {
		return "", errResp(http.StatusUnprocessableEntity, "validation_failed", fmt.Sprintf("%s must be at most %d characters.", label, max))
	}
	return t, nil
}

func serviceDisplayName(items []domain.ApplicationItem) string {
	if len(items) == 0 {
		return "Document"
	}
	names := make([]string, len(items))
	for i, it := range items {
		if it.Quantity > 1 {
			names[i] = fmt.Sprintf("%s ×%d", it.ServiceName, it.Quantity)
		} else {
			names[i] = it.ServiceName
		}
	}
	if len(names) > 2 {
		return fmt.Sprintf("%s +%d more", names[0], len(names)-1)
	}
	return strings.Join(names, ", ")
}

func serviceNamesJoined(items []domain.ApplicationItem) string {
	if len(items) == 0 {
		return "Document"
	}
	names := make([]string, len(items))
	for i, it := range items {
		names[i] = it.ServiceName
	}
	return strings.Join(names, ", ")
}

func insertAuditTx(ctx context.Context, tx *sql.Tx, actor *domain.User, action string, appID, prevSt, newSt *string, details string, entity *domain.EntityRef, at time.Time) error {
	var actorID, actorRole *string
	actorName := "System"
	if actor != nil {
		if actor.ID != "" {
			id := actor.ID
			actorID = &id
		}
		if actor.Name != "" {
			actorName = actor.Name
		}
		if actor.Role != "" {
			r := actor.Role
			actorRole = &r
		}
	}
	var entType, entID *string
	if entity != nil {
		entType = &entity.Type
		entID = &entity.ID
	}
	_, err := tx.ExecContext(ctx,
		`INSERT INTO audit_logs (at, actor_id, actor_name, actor_role, action, application_id, prev_status, new_status, details, entity_type, entity_id)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		at, actorID, actorName, actorRole, action, appID, prevSt, newSt, details, entType, entID,
	)
	return err
}

func insertNotificationTx(ctx context.Context, tx *sql.Tx, recipientID, kind, nType, title, msg string, appID *string, at time.Time) error {
	_, err := tx.ExecContext(ctx,
		`INSERT INTO notifications (id, recipient_id, recipient_kind, type, title, message, application_id, created_at)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		makeID("nt"), recipientID, kind, nType, title, msg, appID, at,
	)
	return err
}

func staffRecipientsTx(ctx context.Context, tx *sql.Tx, assignedOfficerID *string, assignedTo workflow.UnitAssignment) ([]string, error) {
	if assignedOfficerID != nil && *assignedOfficerID != "" {
		return []string{*assignedOfficerID}, nil
	}

	var rows *sql.Rows
	var err error
	if assignedTo.Type == "department" && assignedTo.ID != nil {
		rows, err = tx.QueryContext(ctx,
			`SELECT id FROM users WHERE active = 1 AND deleted_at IS NULL AND role = 'department_officer' AND department_id = ?`,
			*assignedTo.ID,
		)
	} else if assignedTo.Type == "office" && assignedTo.ID != nil {
		rows, err = tx.QueryContext(ctx,
			`SELECT id FROM users WHERE active = 1 AND deleted_at IS NULL AND role = 'office_officer' AND office_id = ?`,
			*assignedTo.ID,
		)
	}

	var ids []string
	if rows != nil {
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			var id string
			if err := rows.Scan(&id); err != nil {
				_ = rows.Close()
				return nil, err
			}
			ids = append(ids, id)
		}
		_ = rows.Close()
	}

	if len(ids) > 0 {
		return ids, nil
	}

	// Fallback to active Super Admins (or when assignedTo is authority)
	sRows, err := tx.QueryContext(ctx,
		`SELECT id FROM users WHERE active = 1 AND deleted_at IS NULL AND role = 'super_admin'`,
	)
	if err != nil {
		return nil, err
	}
	defer func() { _ = sRows.Close() }()
	for sRows.Next() {
		var id string
		if err := sRows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, sRows.Err()
}

func notifyStaffTx(ctx context.Context, tx *sql.Tx, assignedOfficerID *string, assignedTo workflow.UnitAssignment, nType, title, msg, appID string, exceptID *string, at time.Time) error {
	ids, err := staffRecipientsTx(ctx, tx, assignedOfficerID, assignedTo)
	if err != nil {
		return err
	}
	seen := map[string]bool{}
	for _, id := range ids {
		if exceptID != nil && id == *exceptID {
			continue
		}
		if seen[id] {
			continue
		}
		seen[id] = true
		aID := appID
		if err := insertNotificationTx(ctx, tx, id, "staff", nType, title, msg, &aID, at); err != nil {
			return err
		}
	}
	return nil
}

func unitNameOfUserTx(ctx context.Context, tx *sql.Tx, actor domain.User) string {
	if actor.DepartmentID != nil {
		var name string
		if tx.QueryRowContext(ctx, `SELECT name FROM departments WHERE id = ?`, *actor.DepartmentID).Scan(&name) == nil {
			return name
		}
	}
	if actor.OfficeID != nil {
		var name string
		if tx.QueryRowContext(ctx, `SELECT name FROM offices WHERE id = ?`, *actor.OfficeID).Scan(&name) == nil {
			return name
		}
	}
	return "University Administration"
}

func mustJSON(v any) string {
	b, _ := json.Marshal(v)
	return string(b)
}
