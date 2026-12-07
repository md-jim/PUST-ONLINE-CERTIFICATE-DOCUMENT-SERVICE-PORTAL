package portal

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"pust-portal/backend/internal/domain"
)

func (s *Service) ListNotices(ctx context.Context, publishedOnly bool) ([]domain.Notice, error) {
	q := `SELECT id, title, DATE_FORMAT(publish_date, '%Y-%m-%d'), category, summary, attachment_name, published FROM notices`
	if publishedOnly {
		q += ` WHERE published = 1 AND publish_date <= UTC_DATE()`
	}
	q += ` ORDER BY publish_date DESC, created_at DESC`
	rows, err := s.db.QueryContext(ctx, q)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()

	out := []domain.Notice{}
	for rows.Next() {
		var n domain.Notice
		var attName sql.NullString
		var pubInt int
		if err := rows.Scan(&n.ID, &n.Title, &n.Date, &n.Category, &n.Summary, &attName, &pubInt); err != nil {
			return nil, err
		}
		if attName.Valid && attName.String != "" {
			n.Attachment = &domain.NoticeAttachment{Name: attName.String, Size: "placeholder"}
		}
		n.Published = pubInt == 1
		out = append(out, n)
	}
	return out, rows.Err()
}

type SaveNoticeInput struct {
	ID             string `json:"id"`
	Title          string `json:"title"`
	Category       string `json:"category"`
	Summary        string `json:"summary"`
	Date           string `json:"date"`
	AttachmentName string `json:"attachmentName"`
	Published      bool   `json:"published"`
}

func (s *Service) SaveNotice(ctx context.Context, in SaveNoticeInput, actor domain.User) (domain.Notice, error) {
	title := strings.TrimSpace(in.Title)
	summary := strings.TrimSpace(in.Summary)
	cat := strings.TrimSpace(in.Category)
	date := strings.TrimSpace(in.Date)
	if len([]rune(title)) < 5 || len([]rune(summary)) < 10 || cat == "" {
		return domain.Notice{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Title, category, summary and publication date are required.")
	}
	if _, err := time.Parse("2006-01-02", date); err != nil {
		return domain.Notice{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Choose a publication date")
	}

	attName := strings.TrimSpace(in.AttachmentName)
	var attPtr *string
	var attObj *domain.NoticeAttachment
	if attName != "" {
		attPtr = &attName
		attObj = &domain.NoticeAttachment{Name: attName, Size: "placeholder"}
	}
	pubInt := 0
	if in.Published {
		pubInt = 1
	}

	now := time.Now().UTC()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return domain.Notice{}, err
	}
	defer func() { _ = tx.Rollback() }()

	id := strings.TrimSpace(in.ID)
	action := "Created notice"
	if id != "" {
		action = "Edited notice"
		res, err := tx.ExecContext(ctx,
			`UPDATE notices SET title=?, category=?, summary=?, publish_date=?, attachment_name=?, published=?, updated_at=? WHERE id=?`,
			title, cat, summary, date, attPtr, pubInt, now, id,
		)
		if err != nil {
			return domain.Notice{}, err
		}
		if aff, _ := res.RowsAffected(); aff == 0 {
			return domain.Notice{}, errResp(http.StatusNotFound, "not_found", "Notice not found.")
		}
	} else {
		id = makeID("n")
		if _, err := tx.ExecContext(ctx,
			`INSERT INTO notices (id, title, category, summary, publish_date, attachment_name, published, created_by, created_at, updated_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			id, title, cat, summary, date, attPtr, pubInt, actor.ID, now, now,
		); err != nil {
			return domain.Notice{}, err
		}
	}

	if err := insertAuditTx(ctx, tx, &actor, action, nil, nil, nil, title, &domain.EntityRef{Type: "notice", ID: id}, now); err != nil {
		return domain.Notice{}, err
	}
	if err := tx.Commit(); err != nil {
		return domain.Notice{}, err
	}
	return domain.Notice{ID: id, Title: title, Date: date, Category: cat, Summary: summary, Attachment: attObj, Published: in.Published}, nil
}

func (s *Service) SetNoticePublished(ctx context.Context, id string, published bool, actor domain.User) error {
	now := time.Now().UTC()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	var title string
	if err := tx.QueryRowContext(ctx, `SELECT title FROM notices WHERE id = ?`, id).Scan(&title); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return errResp(http.StatusNotFound, "not_found", "Notice not found.")
		}
		return err
	}
	val := 0
	action := "Unpublished notice"
	if published {
		val = 1
		action = "Published notice"
	}
	if _, err := tx.ExecContext(ctx, `UPDATE notices SET published = ?, updated_at = ? WHERE id = ?`, val, now, id); err != nil {
		return err
	}
	if err := insertAuditTx(ctx, tx, &actor, action, nil, nil, nil, title, &domain.EntityRef{Type: "notice", ID: id}, now); err != nil {
		return err
	}
	return tx.Commit()
}

func (s *Service) DeleteNotice(ctx context.Context, id string, actor domain.User) error {
	now := time.Now().UTC()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	var title string
	if err := tx.QueryRowContext(ctx, `SELECT title FROM notices WHERE id = ?`, id).Scan(&title); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return errResp(http.StatusNotFound, "not_found", "Notice not found.")
		}
		return err
	}
	if _, err := tx.ExecContext(ctx, `DELETE FROM notices WHERE id = ?`, id); err != nil {
		return err
	}
	if err := insertAuditTx(ctx, tx, &actor, "Deleted notice", nil, nil, nil, title, &domain.EntityRef{Type: "notice", ID: id}, now); err != nil {
		return err
	}
	return tx.Commit()
}

func defaultSettings() domain.PortalSettings {
	return domain.PortalSettings{
		Contact: domain.ContactSettings{
			OfficeName: "[Responsible office — to be provided]",
			Address:    "[Official address — to be provided]",
			Phone:      "[Official phone — to be provided]",
			Email:      "[Official email — to be provided]",
			Hours:      "[Office hours — to be confirmed]",
		},
		Files: domain.FileSettings{MaxSizeMB: 2, MaxFiles: 10},
	}
}

func (s *Service) GetSettings(ctx context.Context) (domain.PortalSettings, error) {
	out := defaultSettings()
	rows, err := s.db.QueryContext(ctx, `SELECT setting_key, value_json FROM settings WHERE setting_key IN ('contact', 'files')`)
	if err != nil {
		return out, err
	}
	defer func() { _ = rows.Close() }()
	for rows.Next() {
		var k, v string
		if err := rows.Scan(&k, &v); err != nil {
			return out, err
		}
		switch k {
		case "contact":
			_ = json.Unmarshal([]byte(v), &out.Contact)
		case "files":
			_ = json.Unmarshal([]byte(v), &out.Files)
		}
	}
	return out, rows.Err()
}

func (s *Service) SaveSettings(ctx context.Context, next domain.PortalSettings, actor domain.User) (domain.PortalSettings, error) {
	if next.Files.MaxSizeMB < 0.1 || next.Files.MaxSizeMB > 10 || next.Files.MaxFiles < 1 || next.Files.MaxFiles > 20 {
		return domain.PortalSettings{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "File limits out of range.")
	}
	now := time.Now().UTC()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return domain.PortalSettings{}, err
	}
	defer func() { _ = tx.Rollback() }()

	cJSON := mustJSON(next.Contact)
	fJSON := mustJSON(next.Files)
	for _, kv := range [][2]string{{"contact", cJSON}, {"files", fJSON}} {
		if _, err := tx.ExecContext(ctx,
			`INSERT INTO settings (setting_key, value_json, updated_by, updated_at) VALUES (?, ?, ?, ?)
			 ON DUPLICATE KEY UPDATE value_json = VALUES(value_json), updated_by = VALUES(updated_by), updated_at = VALUES(updated_at)`,
			kv[0], kv[1], actor.ID, now,
		); err != nil {
			return domain.PortalSettings{}, err
		}
	}
	if err := insertAuditTx(ctx, tx, &actor, "Updated portal settings", nil, nil, nil, "Contact information and application file limits", &domain.EntityRef{Type: "settings", ID: "settings"}, now); err != nil {
		return domain.PortalSettings{}, err
	}
	if err := tx.Commit(); err != nil {
		return domain.PortalSettings{}, err
	}
	return next, nil
}

type ContactMessageInput struct {
	Name    string `json:"name"`
	Email   string `json:"email"`
	Subject string `json:"subject"`
	Message string `json:"message"`
}

func (s *Service) SubmitContactMessage(ctx context.Context, in ContactMessageInput) (string, error) {
	name := strings.TrimSpace(in.Name)
	email := strings.TrimSpace(in.Email)
	subj := strings.TrimSpace(in.Subject)
	msg := strings.TrimSpace(in.Message)
	if len([]rune(name)) < 2 || !strings.Contains(email, "@") || len([]rune(subj)) < 3 || len([]rune(msg)) < 10 || len([]rune(msg)) > 1000 {
		return "", errResp(http.StatusUnprocessableEntity, "validation_failed", "Please fill in all contact fields validly.")
	}
	id := makeID("msg")
	if _, err := s.db.ExecContext(ctx,
		`INSERT INTO contact_messages (id, name, email, subject, body, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
		id, name, email, subj, msg, time.Now().UTC(),
	); err != nil {
		return "", err
	}
	return id, nil
}

func (s *Service) ListAuditLogs(ctx context.Context, limit int) ([]domain.AuditLog, error) {
	if limit <= 0 || limit > 500 {
		limit = 200
	}
	rows, err := s.db.QueryContext(ctx,
		`SELECT id, at, actor_id, actor_name, actor_role, action, application_id, prev_status, new_status, details, entity_type, entity_id
		 FROM audit_logs ORDER BY at DESC, id DESC LIMIT ?`, limit,
	)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	out := []domain.AuditLog{}
	for rows.Next() {
		var l domain.AuditLog
		var at time.Time
		var actorID, actorRole, appID, prevSt, newSt, entType, entID sql.NullString
		if err := rows.Scan(&l.ID, &at, &actorID, &l.Actor.Name, &actorRole, &l.Action, &appID, &prevSt, &newSt, &l.Details, &entType, &entID); err != nil {
			return nil, err
		}
		l.At = at.UTC().Format(time.RFC3339Nano)
		l.Actor.ID = nullStrPtr(actorID)
		l.Actor.Role = nullStrPtr(actorRole)
		l.ApplicationID = nullStrPtr(appID)
		l.PrevStatus = nullStrPtr(prevSt)
		l.NewStatus = nullStrPtr(newSt)
		if entType.Valid && entID.Valid {
			l.Entity = &domain.EntityRef{Type: entType.String, ID: entID.String}
		}
		out = append(out, l)
	}
	return out, rows.Err()
}
