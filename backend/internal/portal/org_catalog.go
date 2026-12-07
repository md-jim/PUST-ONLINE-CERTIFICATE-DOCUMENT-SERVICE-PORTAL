package portal

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
	"strings"
	"time"

	"pust-portal/backend/internal/domain"
	"pust-portal/backend/internal/workflow"
)

var slugCleanRe = regexp.MustCompile(`[^a-z0-9]+`)

func (s *Service) ListFaculties(ctx context.Context) ([]domain.Faculty, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT id, name FROM faculties ORDER BY id`)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	out := []domain.Faculty{}
	for rows.Next() {
		var f domain.Faculty
		if err := rows.Scan(&f.ID, &f.Name); err != nil {
			return nil, err
		}
		out = append(out, f)
	}
	return out, rows.Err()
}

func (s *Service) ListDepartments(ctx context.Context) ([]domain.Department, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT id, faculty_id, name FROM departments ORDER BY id`)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	out := []domain.Department{}
	for rows.Next() {
		var d domain.Department
		if err := rows.Scan(&d.ID, &d.FacultyID, &d.Name); err != nil {
			return nil, err
		}
		out = append(out, d)
	}
	return out, rows.Err()
}

func (s *Service) SaveDepartment(ctx context.Context, id, name, facultyID string, actor domain.User) (domain.Department, error) {
	clean := strings.TrimSpace(name)
	if len([]rune(clean)) < 2 {
		return domain.Department{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Department name is required.")
	}
	facID := strings.TrimSpace(facultyID)
	if facID == "" {
		if err := s.db.QueryRowContext(ctx, `SELECT id FROM faculties ORDER BY id LIMIT 1`).Scan(&facID); err != nil {
			return domain.Department{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Faculty is required.")
		}
	}
	var dup int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM departments WHERE id <> ? AND LOWER(name) = LOWER(?)`, id, clean).Scan(&dup); err != nil {
		return domain.Department{}, err
	}
	if dup > 0 {
		return domain.Department{}, errResp(http.StatusConflict, "duplicate_name", "A department with this name already exists.")
	}

	now := time.Now().UTC()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return domain.Department{}, err
	}
	defer func() { _ = tx.Rollback() }()

	action := "Created department"
	if id != "" {
		action = "Edited department"
		res, err := tx.ExecContext(ctx, `UPDATE departments SET name = ?, faculty_id = ?, updated_at = ? WHERE id = ?`, clean, facID, now, id)
		if err != nil {
			return domain.Department{}, err
		}
		if aff, _ := res.RowsAffected(); aff == 0 {
			return domain.Department{}, errResp(http.StatusNotFound, "not_found", "Department not found.")
		}
	} else {
		id = makeID("dept")
		if _, err := tx.ExecContext(ctx, `INSERT INTO departments (id, faculty_id, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`, id, facID, clean, now, now); err != nil {
			return domain.Department{}, err
		}
	}

	if err := insertAuditTx(ctx, tx, &actor, action, nil, nil, nil, clean, &domain.EntityRef{Type: "department", ID: id}, now); err != nil {
		return domain.Department{}, err
	}
	if err := tx.Commit(); err != nil {
		return domain.Department{}, err
	}
	return domain.Department{ID: id, FacultyID: facID, Name: clean}, nil
}

func (s *Service) ListOffices(ctx context.Context) ([]domain.Office, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT id, name FROM offices ORDER BY id`)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	out := []domain.Office{}
	for rows.Next() {
		var o domain.Office
		if err := rows.Scan(&o.ID, &o.Name); err != nil {
			return nil, err
		}
		out = append(out, o)
	}
	return out, rows.Err()
}

func (s *Service) SaveOffice(ctx context.Context, id, name string, actor domain.User) (domain.Office, error) {
	clean := strings.TrimSpace(name)
	if len([]rune(clean)) < 2 {
		return domain.Office{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Office name is required.")
	}
	var dup int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM offices WHERE id <> ? AND LOWER(name) = LOWER(?)`, id, clean).Scan(&dup); err != nil {
		return domain.Office{}, err
	}
	if dup > 0 {
		return domain.Office{}, errResp(http.StatusConflict, "duplicate_name", "An office with this name already exists.")
	}

	now := time.Now().UTC()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return domain.Office{}, err
	}
	defer func() { _ = tx.Rollback() }()

	action := "Created office"
	if id != "" {
		action = "Edited office"
		res, err := tx.ExecContext(ctx, `UPDATE offices SET name = ?, updated_at = ? WHERE id = ?`, clean, now, id)
		if err != nil {
			return domain.Office{}, err
		}
		if aff, _ := res.RowsAffected(); aff == 0 {
			return domain.Office{}, errResp(http.StatusNotFound, "not_found", "Office not found.")
		}
	} else {
		id = makeID("office")
		if _, err := tx.ExecContext(ctx, `INSERT INTO offices (id, faculty_id, name, created_at, updated_at) VALUES (?, NULL, ?, ?, ?)`, id, clean, now, now); err != nil {
			return domain.Office{}, err
		}
	}

	if err := insertAuditTx(ctx, tx, &actor, action, nil, nil, nil, clean, &domain.EntityRef{Type: "office", ID: id}, now); err != nil {
		return domain.Office{}, err
	}
	if err := tx.Commit(); err != nil {
		return domain.Office{}, err
	}
	return domain.Office{ID: id, Name: clean}, nil
}

func (s *Service) ListServices(ctx context.Context, activeOnly bool) ([]domain.DocumentService, error) {
	q := `SELECT slug, category, name_en, name_bn, description, required_documents, fee, processing_time, delivery_method, eligibility, max_quantity, active
	      FROM document_services`
	if activeOnly {
		q += ` WHERE active = 1`
	}
	q += ` ORDER BY FIELD(category,'academic','student','special','management'), name_en`
	rows, err := s.db.QueryContext(ctx, q)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	out := []domain.DocumentService{}
	for rows.Next() {
		svc, err := scanService(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, svc)
	}
	return out, rows.Err()
}

func (s *Service) GetService(ctx context.Context, slug string) (domain.DocumentService, error) {
	row := s.db.QueryRowContext(ctx,
		`SELECT slug, category, name_en, name_bn, description, required_documents, fee, processing_time, delivery_method, eligibility, max_quantity, active
		 FROM document_services WHERE slug = ?`, slug,
	)
	svc, err := scanService(row)
	if errors.Is(err, sql.ErrNoRows) {
		return domain.DocumentService{}, errResp(http.StatusNotFound, "not_found", "Service not found.")
	}
	return svc, err
}

type SaveServiceInput struct {
	Slug              string   `json:"slug"`
	Category          string   `json:"category"`
	En                string   `json:"en"`
	Bn                string   `json:"bn"`
	Description       string   `json:"description"`
	RequiredDocuments []string `json:"requiredDocuments"`
	Fee               *float64 `json:"fee"`
	ProcessingTime    *string  `json:"processingTime"`
	DeliveryMethod    *string  `json:"deliveryMethod"`
	Eligibility       *string  `json:"eligibility"`
	Active            bool     `json:"active"`
}

func (s *Service) SaveService(ctx context.Context, in SaveServiceInput, actor domain.User) (domain.DocumentService, error) {
	en := strings.TrimSpace(in.En)
	bn := strings.TrimSpace(in.Bn)
	desc := strings.TrimSpace(in.Description)
	if len([]rune(en)) < 2 || len([]rune(bn)) < 2 || len([]rune(desc)) < 10 {
		return domain.DocumentService{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "English name, Bangla name and description are required.")
	}
	if !map[string]bool{"academic": true, "student": true, "special": true, "management": true}[in.Category] {
		return domain.DocumentService{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Invalid category.")
	}
	reqDocs := []string{}
	for _, d := range in.RequiredDocuments {
		if t := strings.TrimSpace(d); t != "" {
			reqDocs = append(reqDocs, t)
		}
	}
	maxQty := 1
	if in.Category == "academic" || in.Category == "student" {
		maxQty = 5
	}

	now := time.Now().UTC()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return domain.DocumentService{}, err
	}
	defer func() { _ = tx.Rollback() }()

	slug := strings.TrimSpace(in.Slug)
	isNew := slug == ""
	if isNew {
		base := strings.Trim(slugCleanRe.ReplaceAllString(strings.ToLower(en), "-"), "-")
		if base == "" {
			base = "service"
		}
		slug = base
		for n := 2; ; n++ {
			var c int
			if err := tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM document_services WHERE slug = ?`, slug).Scan(&c); err != nil {
				return domain.DocumentService{}, err
			}
			if c == 0 {
				break
			}
			slug = base + "-" + string(rune('0'+n))
			if n >= 10 {
				slug = makeID(base)
				break
			}
		}
	}

	reqJSON := mustJSON(reqDocs)
	proc := optTrim(in.ProcessingTime)
	deliv := optTrim(in.DeliveryMethod)
	elig := optTrim(in.Eligibility)
	activeInt := 0
	if in.Active {
		activeInt = 1
	}

	if isNew {
		if _, err := tx.ExecContext(ctx,
			`INSERT INTO document_services (slug, category, name_en, name_bn, description, required_documents, fee, processing_time, delivery_method, eligibility, max_quantity, active, created_at, updated_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			slug, in.Category, en, bn, desc, reqJSON, in.Fee, proc, deliv, elig, maxQty, activeInt, now, now,
		); err != nil {
			return domain.DocumentService{}, err
		}
		for pos, st := range workflow.DefaultWorkflowFor(in.Category) {
			if _, err := tx.ExecContext(ctx,
				`INSERT INTO service_workflow_stages (service_slug, position, stage_id, office_id) VALUES (?, ?, ?, ?)`,
				slug, pos, st.ID, st.OfficeID,
			); err != nil {
				return domain.DocumentService{}, err
			}
		}
	} else {
		res, err := tx.ExecContext(ctx,
			`UPDATE document_services SET category = ?, name_en = ?, name_bn = ?, description = ?, required_documents = ?, fee = ?, processing_time = ?, delivery_method = ?, eligibility = ?, max_quantity = ?, active = ?, updated_at = ? WHERE slug = ?`,
			in.Category, en, bn, desc, reqJSON, in.Fee, proc, deliv, elig, maxQty, activeInt, now, slug,
		)
		if err != nil {
			return domain.DocumentService{}, err
		}
		if aff, _ := res.RowsAffected(); aff == 0 {
			return domain.DocumentService{}, errResp(http.StatusNotFound, "not_found", "Service not found.")
		}
	}

	action := "Added document service"
	if !isNew {
		action = "Edited document service"
	}
	if err := insertAuditTx(ctx, tx, &actor, action, nil, nil, nil, en, &domain.EntityRef{Type: "service", ID: slug}, now); err != nil {
		return domain.DocumentService{}, err
	}
	if err := tx.Commit(); err != nil {
		return domain.DocumentService{}, err
	}
	return domain.DocumentService{
		Slug: slug, Category: in.Category, En: en, Bn: bn, Description: desc,
		RequiredDocuments: reqDocs, Fee: in.Fee, ProcessingTime: proc, DeliveryMethod: deliv,
		Eligibility: elig, MaxQuantity: maxQty, Active: in.Active,
	}, nil
}

func (s *Service) SetServiceActive(ctx context.Context, slug string, active bool, actor domain.User) error {
	now := time.Now().UTC()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	var nameEn string
	if err := tx.QueryRowContext(ctx, `SELECT name_en FROM document_services WHERE slug = ?`, slug).Scan(&nameEn); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return errResp(http.StatusNotFound, "not_found", "Service not found.")
		}
		return err
	}
	val := 0
	action := "Disabled document service"
	if active {
		val = 1
		action = "Enabled document service"
	}
	if _, err := tx.ExecContext(ctx, `UPDATE document_services SET active = ?, updated_at = ? WHERE slug = ?`, val, now, slug); err != nil {
		return err
	}
	if err := insertAuditTx(ctx, tx, &actor, action, nil, nil, nil, nameEn, &domain.EntityRef{Type: "service", ID: slug}, now); err != nil {
		return err
	}
	return tx.Commit()
}

func (s *Service) DeleteService(ctx context.Context, slug string, actor domain.User) error {
	now := time.Now().UTC()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	var nameEn string
	if err := tx.QueryRowContext(ctx, `SELECT name_en FROM document_services WHERE slug = ?`, slug).Scan(&nameEn); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return errResp(http.StatusNotFound, "not_found", "Service not found.")
		}
		return err
	}
	var used int
	if err := tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM application_items WHERE service_slug = ?`, slug).Scan(&used); err != nil {
		return err
	}
	if used > 0 {
		plural := ""
		if used > 1 {
			plural = "s"
		}
		return errResp(http.StatusConflict, "service_in_use", "“"+nameEn+"” is used by "+itoa(used)+" application"+plural+". Disable it instead of deleting.")
	}
	if _, err := tx.ExecContext(ctx, `DELETE FROM document_services WHERE slug = ?`, slug); err != nil {
		return err
	}
	if err := insertAuditTx(ctx, tx, &actor, "Deleted document service", nil, nil, nil, nameEn, &domain.EntityRef{Type: "service", ID: slug}, now); err != nil {
		return err
	}
	return tx.Commit()
}

func (s *Service) ListWorkflows(ctx context.Context) (map[string][]workflow.StageSpec, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT service_slug, stage_id, office_id FROM service_workflow_stages ORDER BY service_slug, position`)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	out := map[string][]workflow.StageSpec{}
	for rows.Next() {
		var slug, stageID string
		var officeID sql.NullString
		if err := rows.Scan(&slug, &stageID, &officeID); err != nil {
			return nil, err
		}
		var oid *string
		if officeID.Valid {
			v := officeID.String
			oid = &v
		}
		out[slug] = append(out[slug], workflow.StageSpec{ID: stageID, OfficeID: oid})
	}
	return out, rows.Err()
}

func (s *Service) GetWorkflow(ctx context.Context, slug string) ([]workflow.StageSpec, error) {
	svc, err := s.GetService(ctx, slug)
	if err != nil {
		return nil, err
	}
	rows, err := s.db.QueryContext(ctx, `SELECT stage_id, office_id FROM service_workflow_stages WHERE service_slug = ? ORDER BY position`, slug)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	var stages []workflow.StageSpec
	for rows.Next() {
		var stID string
		var off sql.NullString
		if err := rows.Scan(&stID, &off); err != nil {
			return nil, err
		}
		var oid *string
		if off.Valid {
			v := off.String
			oid = &v
		}
		stages = append(stages, workflow.StageSpec{ID: stID, OfficeID: oid})
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	if len(stages) == 0 {
		return workflow.DefaultWorkflowFor(svc.Category), nil
	}
	return stages, nil
}

func (s *Service) SaveWorkflow(ctx context.Context, slug string, stages []workflow.StageSpec, actor domain.User) ([]workflow.StageSpec, error) {
	if len(stages) == 0 || stages[0].ID != "submission" {
		return nil, errResp(http.StatusUnprocessableEntity, "validation_failed", "The first stage must be Student Submission.")
	}
	if len(stages) < 2 {
		return nil, errResp(http.StatusUnprocessableEntity, "validation_failed", "A workflow needs at least one stage after submission.")
	}
	seen := map[string]bool{}
	labels := make([]string, 0, len(stages))
	for _, st := range stages {
		meta, ok := workflow.StageMetaByID(st.ID)
		if !ok {
			return nil, errResp(http.StatusUnprocessableEntity, "validation_failed", "Unknown workflow stage.")
		}
		if seen[st.ID] {
			return nil, errResp(http.StatusUnprocessableEntity, "validation_failed", "A stage can only appear once.")
		}
		seen[st.ID] = true
		labels = append(labels, meta.Label)
	}

	svc, err := s.GetService(ctx, slug)
	if err != nil {
		return nil, err
	}

	now := time.Now().UTC()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback() }()

	if _, err := tx.ExecContext(ctx, `DELETE FROM service_workflow_stages WHERE service_slug = ?`, slug); err != nil {
		return nil, err
	}
	clean := make([]workflow.StageSpec, len(stages))
	for i, st := range stages {
		var oid *string
		if st.OfficeID != nil && strings.TrimSpace(*st.OfficeID) != "" {
			v := strings.TrimSpace(*st.OfficeID)
			oid = &v
		}
		clean[i] = workflow.StageSpec{ID: st.ID, OfficeID: oid}
		if _, err := tx.ExecContext(ctx, `INSERT INTO service_workflow_stages (service_slug, position, stage_id, office_id) VALUES (?, ?, ?, ?)`, slug, i, st.ID, oid); err != nil {
			return nil, err
		}
	}

	details := svc.En + ": " + strings.Join(labels, " → ")
	if err := insertAuditTx(ctx, tx, &actor, "Updated workflow", nil, nil, nil, details, &domain.EntityRef{Type: "workflow", ID: slug}, now); err != nil {
		return nil, err
	}
	if err := tx.Commit(); err != nil {
		return nil, err
	}
	return clean, nil
}

type scanner interface {
	Scan(dest ...any) error
}

func scanService(row scanner) (domain.DocumentService, error) {
	var svc domain.DocumentService
	var reqRaw string
	var fee sql.NullFloat64
	var proc, deliv, elig sql.NullString
	var activeInt int
	if err := row.Scan(&svc.Slug, &svc.Category, &svc.En, &svc.Bn, &svc.Description, &reqRaw, &fee, &proc, &deliv, &elig, &svc.MaxQuantity, &activeInt); err != nil {
		return domain.DocumentService{}, err
	}
	_ = json.Unmarshal([]byte(reqRaw), &svc.RequiredDocuments)
	if svc.RequiredDocuments == nil {
		svc.RequiredDocuments = []string{}
	}
	if fee.Valid {
		v := fee.Float64
		svc.Fee = &v
	}
	if proc.Valid {
		v := proc.String
		svc.ProcessingTime = &v
	}
	if deliv.Valid {
		v := deliv.String
		svc.DeliveryMethod = &v
	}
	if elig.Valid {
		v := elig.String
		svc.Eligibility = &v
	}
	svc.Active = activeInt == 1
	return svc, nil
}

func optTrim(p *string) *string {
	if p == nil {
		return nil
	}
	t := strings.TrimSpace(*p)
	if t == "" {
		return nil
	}
	return &t
}

func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	var b [20]byte
	i := len(b)
	for n > 0 {
		i--
		b[i] = byte('0' + n%10)
		n /= 10
	}
	return string(b[i:])
}
