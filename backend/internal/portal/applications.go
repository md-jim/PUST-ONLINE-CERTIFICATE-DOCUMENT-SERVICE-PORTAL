package portal

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"

	"pust-portal/backend/internal/domain"
	"pust-portal/backend/internal/permissions"
	"pust-portal/backend/internal/workflow"
)

var yearRe = regexp.MustCompile(`^\d{4}$`)

type queryRunner interface {
	QueryContext(ctx context.Context, query string, args ...any) (*sql.Rows, error)
	QueryRowContext(ctx context.Context, query string, args ...any) *sql.Row
}

func (s *Service) LoadApplication(ctx context.Context, id string) (domain.Application, error) {
	return loadApplication(ctx, s.db, id, false)
}

func loadApplication(ctx context.Context, q queryRunner, id string, forUpdate bool) (domain.Application, error) {
	query := `SELECT id, student_id, department_id, applicant_json, academic_json,
	                 status, resume_status, stage_index, assigned_unit_type, assigned_unit_id, assigned_unit_name,
	                 assigned_officer_id, next_office_id, student_replied, verification_json, recommendation_json,
	                 processing_json, collection_json, payment_status, payment_amount, payment_currency,
	                 payment_method, payment_transaction_id, payment_json, version, created_at, updated_at
	          FROM applications WHERE LOWER(id) = LOWER(?)`
	if forUpdate {
		query += ` FOR UPDATE`
	}

	var app domain.Application
	var deptID, appRaw, acadRaw, verifRaw string
	var resumeSt, unitType, unitID, unitName, officerID, nextOfficeID sql.NullString
	var recRaw, procRaw, collRaw, payMethod, payTxn, payRaw sql.NullString
	var payAmt sql.NullFloat64
	var repliedInt int
	var createdAt, updatedAt time.Time

	err := q.QueryRowContext(ctx, query, strings.TrimSpace(id)).Scan(
		&app.ID, &app.StudentID, &deptID, &appRaw, &acadRaw,
		&app.Status, &resumeSt, &app.Workflow.Index, &unitType, &unitID, &unitName,
		&officerID, &nextOfficeID, &repliedInt, &verifRaw, &recRaw,
		&procRaw, &collRaw, &app.Payment.Status, &payAmt, &app.Payment.Currency,
		&payMethod, &payTxn, &payRaw, &app.Version, &createdAt, &updatedAt,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return domain.Application{}, errResp(http.StatusNotFound, "not_found", "Application not found.")
	}
	if err != nil {
		return domain.Application{}, err
	}

	_ = json.Unmarshal([]byte(appRaw), &app.Applicant)
	_ = json.Unmarshal([]byte(acadRaw), &app.Academic)
	if app.Academic.DepartmentID == "" {
		app.Academic.DepartmentID = deptID
	}
	_ = json.Unmarshal([]byte(verifRaw), &app.Verification)
	if recRaw.Valid && recRaw.String != "" {
		var r domain.Recommendation
		if json.Unmarshal([]byte(recRaw.String), &r) == nil {
			app.Recommendation = &r
		}
	}
	if procRaw.Valid && procRaw.String != "" {
		var p domain.ProcessingState
		if json.Unmarshal([]byte(procRaw.String), &p) == nil {
			app.Processing = &p
		}
	}
	if collRaw.Valid && collRaw.String != "" {
		var c domain.CollectionState
		if json.Unmarshal([]byte(collRaw.String), &c) == nil {
			app.Collection = &c
		}
	}

	app.ResumeStatus = nullStrPtr(resumeSt)
	app.AssignedOfficerID = nullStrPtr(officerID)
	app.Flags.StudentReplied = repliedInt == 1
	app.CreatedAt = createdAt.UTC().Format(time.RFC3339Nano)
	app.UpdatedAt = updatedAt.UTC().Format(time.RFC3339Nano)

	if unitType.Valid {
		app.AssignedTo.Type = unitType.String
	}
	app.AssignedTo.ID = nullStrPtr(unitID)
	if unitName.Valid {
		app.AssignedTo.Name = unitName.String
	}

	if payAmt.Valid {
		v := payAmt.Float64
		app.Payment.Amount = &v
	}
	app.Payment.Method = nullStrPtr(payMethod)
	app.Payment.TransactionID = nullStrPtr(payTxn)
	app.Payment.UpdatedAt = app.UpdatedAt
	app.Payment.Note = "Payment collection is not implemented in this demonstration."
	if payRaw.Valid && payRaw.String != "" {
		var pm map[string]string
		if json.Unmarshal([]byte(payRaw.String), &pm) == nil {
			if u := pm["updatedAt"]; u != "" {
				app.Payment.UpdatedAt = u
			}
			if n := pm["note"]; n != "" {
				app.Payment.Note = n
			}
		}
	}

	if nextOfficeID.Valid && nextOfficeID.String != "" {
		var oName string
		if q.QueryRowContext(ctx, `SELECT name FROM offices WHERE id = ?`, nextOfficeID.String).Scan(&oName) == nil {
			app.NextOffice = &workflow.OfficeRef{ID: nextOfficeID.String, Name: oName}
		}
	}

	// Stages
	stRows, err := q.QueryContext(ctx, `SELECT stage_id, office_id FROM application_stages WHERE application_id = ? ORDER BY position`, app.ID)
	if err != nil {
		return domain.Application{}, err
	}
	app.Workflow.Stages = []workflow.StageSpec{}
	for stRows.Next() {
		var stID string
		var oid sql.NullString
		if err := stRows.Scan(&stID, &oid); err != nil {
			_ = stRows.Close()
			return domain.Application{}, err
		}
		app.Workflow.Stages = append(app.Workflow.Stages, workflow.StageSpec{ID: stID, OfficeID: nullStrPtr(oid)})
	}
	_ = stRows.Close()

	// Items
	itRows, err := q.QueryContext(ctx, `SELECT service_slug, service_name_en, service_name_bn, quantity, unit_fee FROM application_items WHERE application_id = ?`, app.ID)
	if err != nil {
		return domain.Application{}, err
	}
	app.Items = []domain.ApplicationItem{}
	for itRows.Next() {
		var it domain.ApplicationItem
		var fee sql.NullFloat64
		if err := itRows.Scan(&it.ServiceSlug, &it.ServiceName, &it.ServiceNameBn, &it.Quantity, &fee); err != nil {
			_ = itRows.Close()
			return domain.Application{}, err
		}
		if fee.Valid {
			v := fee.Float64
			it.UnitFee = &v
		}
		app.Items = append(app.Items, it)
	}
	_ = itRows.Close()

	// Files
	fRows, err := q.QueryContext(ctx, `SELECT id, name, size_bytes, mime_type, kind, added_at FROM application_files WHERE application_id = ? ORDER BY added_at`, app.ID)
	if err != nil {
		return domain.Application{}, err
	}
	app.Files = []domain.ApplicationFile{}
	for fRows.Next() {
		var f domain.ApplicationFile
		var at time.Time
		if err := fRows.Scan(&f.ID, &f.Name, &f.Size, &f.Type, &f.Kind, &at); err != nil {
			_ = fRows.Close()
			return domain.Application{}, err
		}
		f.AddedAt = at.UTC().Format(time.RFC3339Nano)
		app.Files = append(app.Files, f)
	}
	_ = fRows.Close()

	fileByID := map[string]domain.ApplicationFile{}
	for _, f := range app.Files {
		fileByID[f.ID] = f
	}

	// Messages
	mRows, err := q.QueryContext(ctx, `SELECT id, from_role, office_name, sender_name, body, attachment_file_ids, created_at FROM application_messages WHERE application_id = ? ORDER BY created_at`, app.ID)
	if err != nil {
		return domain.Application{}, err
	}
	app.Messages = []domain.ApplicationMessage{}
	for mRows.Next() {
		var m domain.ApplicationMessage
		var offName sql.NullString
		var attRaw string
		var at time.Time
		if err := mRows.Scan(&m.ID, &m.From, &offName, &m.SenderName, &m.Text, &attRaw, &at); err != nil {
			_ = mRows.Close()
			return domain.Application{}, err
		}
		if offName.Valid {
			m.OfficeName = offName.String
		}
		m.At = at.UTC().Format(time.RFC3339Nano)
		var attIDs []string
		_ = json.Unmarshal([]byte(attRaw), &attIDs)
		for _, fid := range attIDs {
			if f, ok := fileByID[fid]; ok {
				m.Attachments = append(m.Attachments, domain.MessageAttachment{ID: f.ID, Name: f.Name, Size: f.Size})
			}
		}
		app.Messages = append(app.Messages, m)
	}
	_ = mRows.Close()

	// History
	hRows, err := q.QueryContext(ctx,
		`SELECT id, entry_type, internal, status, prev_status, by_kind, actor_id, actor_name, actor_role, unit_id, note, remark, at
		 FROM application_history WHERE application_id = ? ORDER BY at, id`, app.ID,
	)
	if err != nil {
		return domain.Application{}, err
	}
	app.History = []domain.HistoryEntry{}
	for hRows.Next() {
		var h domain.HistoryEntry
		var intFlag int
		var prevSt, aID, aRole, uID sql.NullString
		var at time.Time
		if err := hRows.Scan(&h.ID, &h.Type, &intFlag, &h.Status, &prevSt, &h.By, &aID, &h.Actor.Name, &aRole, &uID, &h.Note, &h.Remark, &at); err != nil {
			_ = hRows.Close()
			return domain.Application{}, err
		}
		h.Internal = intFlag == 1
		h.PrevStatus = nullStrPtr(prevSt)
		h.Actor.ID = nullStrPtr(aID)
		h.Actor.Role = nullStrPtr(aRole)
		h.UnitID = nullStrPtr(uID)
		h.At = at.UTC().Format(time.RFC3339Nano)
		app.History = append(app.History, h)
	}
	_ = hRows.Close()

	return app, nil
}

func (s *Service) listApplicationIDs(ctx context.Context, where string, args ...any) ([]string, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT id FROM applications `+where+` ORDER BY created_at DESC`, args...)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	var ids []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, rows.Err()
}

func (s *Service) ListStudentApplications(ctx context.Context, studentID string) ([]domain.Application, error) {
	ids, err := s.listApplicationIDs(ctx, `WHERE student_id = ?`, studentID)
	if err != nil {
		return nil, err
	}
	out := make([]domain.Application, 0, len(ids))
	for _, id := range ids {
		app, err := s.LoadApplication(ctx, id)
		if err != nil {
			return nil, err
		}
		out = append(out, filterStudentHistory(app))
	}
	return out, nil
}

func (s *Service) GetOwnedApplication(ctx context.Context, studentID, id string) (domain.Application, error) {
	app, err := s.LoadApplication(ctx, id)
	if err != nil {
		return domain.Application{}, err
	}
	if app.StudentID != studentID {
		return domain.Application{}, errResp(http.StatusNotFound, "not_found", "Application not found.")
	}
	return filterStudentHistory(app), nil
}

func filterStudentHistory(app domain.Application) domain.Application {
	filtered := make([]domain.HistoryEntry, 0, len(app.History))
	for _, h := range app.History {
		if !h.Internal && (h.Type == "status" || h.Type == "progress") {
			filtered = append(filtered, h)
		}
	}
	app.History = filtered
	return app
}

func (s *Service) ListScopedApplications(ctx context.Context, user domain.User) ([]domain.Application, error) {
	var ids []string
	var err error
	switch user.Role {
	case domain.RoleSuperAdmin:
		ids, err = s.listApplicationIDs(ctx, "")
	case domain.RoleDepartmentOfficer:
		if user.DepartmentID == nil {
			return []domain.Application{}, nil
		}
		ids, err = s.listApplicationIDs(ctx, `WHERE department_id = ?`, *user.DepartmentID)
	case domain.RoleOfficeOfficer:
		if user.OfficeID == nil {
			return []domain.Application{}, nil
		}
		rows, qErr := s.db.QueryContext(ctx,
			`SELECT DISTINCT a.id
			 FROM applications a
			 LEFT JOIN application_history h ON h.application_id = a.id AND h.unit_id = ?
			 WHERE (a.assigned_unit_type = 'office' AND a.assigned_unit_id = ?) OR h.id IS NOT NULL
			 ORDER BY a.created_at DESC`,
			*user.OfficeID, *user.OfficeID,
		)
		if qErr != nil {
			return nil, qErr
		}
		for rows.Next() {
			var id string
			if scanErr := rows.Scan(&id); scanErr != nil {
				_ = rows.Close()
				return nil, scanErr
			}
			ids = append(ids, id)
		}
		_ = rows.Close()
	default:
		return []domain.Application{}, nil
	}
	if err != nil {
		return nil, err
	}
	out := make([]domain.Application, 0, len(ids))
	for _, id := range ids {
		app, err := s.LoadApplication(ctx, id)
		if err != nil {
			return nil, err
		}
		if permissions.CanView(user, app) {
			out = append(out, app)
		}
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].CreatedAt > out[j].CreatedAt })
	return out, nil
}

func (s *Service) GetStaffApplication(ctx context.Context, user domain.User, id string) (domain.Application, error) {
	app, err := s.LoadApplication(ctx, id)
	if err != nil {
		return domain.Application{}, err
	}
	if !permissions.CanView(user, app) {
		return domain.Application{}, errResp(http.StatusNotFound, "not_found", "Application not found.")
	}
	return app, nil
}

type SubmitItemInput struct {
	ServiceSlug string `json:"serviceSlug"`
	Quantity    int    `json:"quantity"`
}

type SubmitFileInput struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Size int64  `json:"size"`
	Type string `json:"type"`
	Kind string `json:"kind"`
}

type CreateApplicationInput struct {
	Personal    domain.ApplicantSnapshot `json:"personal"`
	Academic    domain.AcademicSnapshot  `json:"academic"`
	Items       []SubmitItemInput        `json:"items"`
	Files       []SubmitFileInput        `json:"files"`
	Declaration bool                     `json:"declaration"`
}

func (s *Service) CreateApplication(ctx context.Context, student domain.User, in CreateApplicationInput) (domain.Application, error) {
	if !in.Declaration {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "You must accept the declaration before submitting")
	}

	p := domain.ApplicantSnapshot{
		FullName:     strings.TrimSpace(in.Personal.FullName),
		Roll:         strings.TrimSpace(in.Personal.Roll),
		Registration: strings.TrimSpace(in.Personal.Registration),
		FatherName:   strings.TrimSpace(in.Personal.FatherName),
		MotherName:   strings.TrimSpace(in.Personal.MotherName),
		Mobile:       strings.TrimSpace(in.Personal.Mobile),
		Email:        strings.TrimSpace(in.Personal.Email),
	}
	if len([]rune(p.FullName)) < 2 || p.Roll == "" || p.Registration == "" || len([]rune(p.FatherName)) < 2 || len([]rune(p.MotherName)) < 2 || !strings.Contains(p.Email, "@") || p.Mobile == "" {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Personal information is incomplete.")
	}

	ac := domain.AcademicSnapshot{
		FacultyID:    strings.TrimSpace(in.Academic.FacultyID),
		DepartmentID: strings.TrimSpace(in.Academic.DepartmentID),
		Degree:       strings.TrimSpace(in.Academic.Degree),
		Session:      strings.TrimSpace(in.Academic.Session),
		ExamYear:     strings.TrimSpace(in.Academic.ExamYear),
		PassingYear:  strings.TrimSpace(in.Academic.PassingYear),
	}
	thisYear := time.Now().UTC().Year()
	exYr, err1 := strconv.Atoi(ac.ExamYear)
	paYr, err2 := strconv.Atoi(ac.PassingYear)
	if ac.FacultyID == "" || ac.DepartmentID == "" || len([]rune(ac.Degree)) < 2 || len([]rune(ac.Session)) < 2 ||
		!yearRe.MatchString(ac.ExamYear) || !yearRe.MatchString(ac.PassingYear) || err1 != nil || err2 != nil ||
		exYr < 1990 || exYr > thisYear || paYr < 1990 || paYr > thisYear || paYr < exYr {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Academic information is invalid.")
	}

	if len(in.Items) < 1 || len(in.Items) > 5 {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Select between 1 and 5 document services.")
	}

	settings, _ := s.GetSettings(ctx)
	maxFiles := settings.Files.MaxFiles
	if maxFiles < 1 {
		maxFiles = 10
	}
	if len(in.Files) < 1 || len(in.Files) > maxFiles {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", fmt.Sprintf("Attach between 1 and %d supporting documents.", maxFiles))
	}

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = tx.Rollback() }()

	// Validate department
	var deptName string
	if err := tx.QueryRowContext(ctx, `SELECT name FROM departments WHERE id = ?`, ac.DepartmentID).Scan(&deptName); err != nil {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Department is invalid.")
	}

	// Load offices map for workflow snapshot assignment
	offices := map[string]workflow.OfficeRef{}
	offRows, err := tx.QueryContext(ctx, `SELECT id, name FROM offices`)
	if err != nil {
		return domain.Application{}, err
	}
	for offRows.Next() {
		var o workflow.OfficeRef
		if err := offRows.Scan(&o.ID, &o.Name); err != nil {
			_ = offRows.Close()
			return domain.Application{}, err
		}
		offices[o.ID] = o
	}
	_ = offRows.Close()

	// Validate items & collect workflows
	seenSlug := map[string]bool{}
	items := make([]domain.ApplicationItem, 0, len(in.Items))
	stageLists := make([][]workflow.StageSpec, 0, len(in.Items))
	var firstCategory string
	totalKnown := true
	var totalAmount float64

	for idx, it := range in.Items {
		if seenSlug[it.ServiceSlug] {
			return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Duplicate service selected.")
		}
		seenSlug[it.ServiceSlug] = true

		var cat, nameEn, nameBn string
		var fee sql.NullFloat64
		var maxQty, activeInt int
		err := tx.QueryRowContext(ctx,
			`SELECT category, name_en, name_bn, fee, max_quantity, active FROM document_services WHERE slug = ?`,
			it.ServiceSlug,
		).Scan(&cat, &nameEn, &nameBn, &fee, &maxQty, &activeInt)
		if errors.Is(err, sql.ErrNoRows) || activeInt != 1 {
			return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Selected service is unavailable.")
		}
		if err != nil {
			return domain.Application{}, err
		}
		if it.Quantity < 1 || it.Quantity > maxQty {
			return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", fmt.Sprintf("Quantity for %s cannot exceed %d.", nameEn, maxQty))
		}
		if idx == 0 {
			firstCategory = cat
		}

		var unitFee *float64
		if fee.Valid {
			v := fee.Float64
			unitFee = &v
			totalAmount += v * float64(it.Quantity)
		} else {
			totalKnown = false
		}

		items = append(items, domain.ApplicationItem{
			ServiceSlug:   it.ServiceSlug,
			ServiceName:   nameEn,
			ServiceNameBn: nameBn,
			Quantity:      it.Quantity,
			UnitFee:       unitFee,
		})

		// Load service's configured stages
		wfRows, err := tx.QueryContext(ctx, `SELECT stage_id, office_id FROM service_workflow_stages WHERE service_slug = ? ORDER BY position`, it.ServiceSlug)
		if err != nil {
			return domain.Application{}, err
		}
		var stList []workflow.StageSpec
		for wfRows.Next() {
			var stID string
			var oid sql.NullString
			if err := wfRows.Scan(&stID, &oid); err != nil {
				_ = wfRows.Close()
				return domain.Application{}, err
			}
			stList = append(stList, workflow.StageSpec{ID: stID, OfficeID: nullStrPtr(oid)})
		}
		_ = wfRows.Close()
		if len(stList) == 0 {
			stList = workflow.DefaultWorkflowFor(cat)
		}
		stageLists = append(stageLists, stList)
	}

	// Validate uploaded file ownership (files must have been uploaded via POST /api/v1/files)
	seenFile := map[string]bool{}
	for _, f := range in.Files {
		if f.ID == "" || seenFile[f.ID] {
			return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Invalid supporting file selection.")
		}
		seenFile[f.ID] = true
		var ownerID string
		var attachedApp sql.NullString
		err := tx.QueryRowContext(ctx, `SELECT uploaded_by, application_id FROM application_files WHERE id = ? FOR UPDATE`, f.ID).Scan(&ownerID, &attachedApp)
		if errors.Is(err, sql.ErrNoRows) || ownerID != student.ID || attachedApp.Valid {
			return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "One or more supporting files are invalid or already attached.")
		}
		if err != nil {
			return domain.Application{}, err
		}
	}

	// Generate collision-safe APP-XXXX from application_sequences
	res, err := tx.ExecContext(ctx, `INSERT INTO application_sequences () VALUES ()`)
	if err != nil {
		return domain.Application{}, err
	}
	seqID, err := res.LastInsertId()
	if err != nil {
		return domain.Application{}, err
	}
	appID := fmt.Sprintf("APP-%04d", seqID)

	mergedStages := workflow.MergeStages(stageLists)
	nextOfficeID := workflow.OfficeRouting[firstCategory]
	var nextOfficePtr *string
	if nextOfficeID != "" {
		nextOfficePtr = &nextOfficeID
	}

	now := time.Now().UTC()
	var payAmount *float64
	if totalKnown {
		payAmount = &totalAmount
	}
	payJSON := mustJSON(map[string]any{
		"updatedAt": now.Format(time.RFC3339Nano),
		"note":      "Payment collection is not implemented in this demonstration.",
	})
	verifJSON := `{"academic":null,"clearance":null,"documents":null,"departmentApproval":null}`

	if _, err := tx.ExecContext(ctx,
		`INSERT INTO applications (
			id, student_id, department_id, applicant_json, academic_json,
			status, resume_status, stage_index, assigned_unit_type, assigned_unit_id, assigned_unit_name,
			assigned_officer_id, next_office_id, student_replied, verification_json,
			payment_status, payment_amount, payment_currency, payment_json, version, created_at, updated_at
		) VALUES (?, ?, ?, ?, ?, 'submitted', NULL, 0, 'department', ?, ?, NULL, ?, 0, ?, 'pending', ?, 'BDT', ?, 1, ?, ?)`,
		appID, student.ID, ac.DepartmentID, mustJSON(p), mustJSON(ac),
		ac.DepartmentID, deptName, nextOfficePtr, verifJSON,
		payAmount, payJSON, now, now,
	); err != nil {
		return domain.Application{}, err
	}

	for pos, st := range mergedStages {
		if _, err := tx.ExecContext(ctx, `INSERT INTO application_stages (application_id, position, stage_id, office_id) VALUES (?, ?, ?, ?)`, appID, pos, st.ID, st.OfficeID); err != nil {
			return domain.Application{}, err
		}
	}

	for _, it := range items {
		if _, err := tx.ExecContext(ctx,
			`INSERT INTO application_items (application_id, service_slug, service_name_en, service_name_bn, quantity, unit_fee) VALUES (?, ?, ?, ?, ?, ?)`,
			appID, it.ServiceSlug, it.ServiceName, it.ServiceNameBn, it.Quantity, it.UnitFee,
		); err != nil {
			return domain.Application{}, err
		}
	}

	for _, f := range in.Files {
		if _, err := tx.ExecContext(ctx, `UPDATE application_files SET application_id = ?, kind = ? WHERE id = ?`, appID, strings.TrimSpace(f.Kind), f.ID); err != nil {
			return domain.Application{}, err
		}
	}

	stuRole := domain.RoleStudent
	if _, err := tx.ExecContext(ctx,
		`INSERT INTO application_history (id, application_id, entry_type, status, prev_status, internal, by_kind, actor_id, actor_name, actor_role, unit_id, note, remark, at)
		 VALUES (?, ?, 'status', 'submitted', NULL, 0, 'student', ?, ?, ?, NULL, 'Application submitted.', '', ?)`,
		makeID("h"), appID, student.ID, p.FullName, stuRole, now,
	); err != nil {
		return domain.Application{}, err
	}

	// Student & Department staff notifications + audit + clear draft
	svcNames := serviceNamesJoined(items)
	if err := insertNotificationTx(ctx, tx, student.ID, "student", "submitted", "Application submitted",
		fmt.Sprintf("Your application %s (%s) was submitted successfully.", appID, svcNames), &appID, now); err != nil {
		return domain.Application{}, err
	}
	deptAsg := workflow.UnitAssignment{Type: "department", ID: &ac.DepartmentID, Name: deptName}
	if err := notifyStaffTx(ctx, tx, nil, deptAsg, "new_application", "New application",
		fmt.Sprintf("%s (%s) was submitted by %s.", appID, svcNames, p.FullName), appID, nil, now); err != nil {
		return domain.Application{}, err
	}
	newSt := "submitted"
	stuActor := domain.User{ID: student.ID, Name: p.FullName, Role: domain.RoleStudent}
	if err := insertAuditTx(ctx, tx, &stuActor, "Application submitted", &appID, nil, &newSt, svcNames, nil, now); err != nil {
		return domain.Application{}, err
	}
	if _, err := tx.ExecContext(ctx, `DELETE FROM application_drafts WHERE student_id = ?`, student.ID); err != nil {
		return domain.Application{}, err
	}

	if err := tx.Commit(); err != nil {
		return domain.Application{}, err
	}
	return s.GetOwnedApplication(ctx, student.ID, appID)
}

func (s *Service) GetDraft(ctx context.Context, studentID string) (*domain.Draft, error) {
	var step int
	var raw string
	var updatedAt time.Time
	err := s.db.QueryRowContext(ctx, `SELECT step, values_json, updated_at FROM application_drafts WHERE student_id = ?`, studentID).Scan(&step, &raw, &updatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	var vals map[string]any
	_ = json.Unmarshal([]byte(raw), &vals)
	return &domain.Draft{Values: vals, Step: step, UpdatedAt: updatedAt.UTC().Format(time.RFC3339Nano)}, nil
}

func (s *Service) SaveDraft(ctx context.Context, studentID string, step int, values map[string]any) (string, error) {
	if step < 0 {
		step = 0
	}
	if step > 5 {
		step = 5
	}
	now := time.Now().UTC()
	if _, err := s.db.ExecContext(ctx,
		`INSERT INTO application_drafts (student_id, step, values_json, updated_at) VALUES (?, ?, ?, ?)
		 ON DUPLICATE KEY UPDATE step = VALUES(step), values_json = VALUES(values_json), updated_at = VALUES(updated_at)`,
		studentID, step, mustJSON(values), now,
	); err != nil {
		return "", err
	}
	return now.Format(time.RFC3339Nano), nil
}

func (s *Service) DeleteDraft(ctx context.Context, studentID string) error {
	_, err := s.db.ExecContext(ctx, `DELETE FROM application_drafts WHERE student_id = ?`, studentID)
	return err
}

type PublicTrackResult struct {
	ID           string             `json:"id"`
	DocumentName string             `json:"documentName"`
	Status       string             `json:"status"`
	SubmittedAt  string             `json:"submittedAt"`
	UpdatedAt    string             `json:"updatedAt"`
	Stages       []PublicTrackStage `json:"stages"`
}

type PublicTrackStage struct {
	Status string `json:"status"`
	At     string `json:"at"`
}

func (s *Service) PublicTrack(ctx context.Context, applicationID, studentRoll string) (PublicTrackResult, error) {
	var appID string
	err := s.db.QueryRowContext(ctx,
		`SELECT a.id FROM applications a
		 JOIN users u ON u.id = a.student_id
		 WHERE LOWER(a.id) = LOWER(?) AND LOWER(u.roll) = LOWER(?)`,
		strings.TrimSpace(applicationID), strings.TrimSpace(studentRoll),
	).Scan(&appID)
	if errors.Is(err, sql.ErrNoRows) {
		return PublicTrackResult{}, errResp(http.StatusNotFound, "not_found", "No application found.")
	}
	if err != nil {
		return PublicTrackResult{}, err
	}

	app, err := s.LoadApplication(ctx, appID)
	if err != nil {
		return PublicTrackResult{}, err
	}
	stages := make([]PublicTrackStage, 0)
	for _, h := range app.History {
		if h.Type == "status" && !h.Internal {
			stages = append(stages, PublicTrackStage{Status: h.Status, At: h.At})
		}
	}
	return PublicTrackResult{
		ID:           app.ID,
		DocumentName: serviceNamesJoined(app.Items),
		Status:       app.Status,
		SubmittedAt:  app.CreatedAt,
		UpdatedAt:    app.UpdatedAt,
		Stages:       stages,
	}, nil
}

type PublicVerifyResult struct {
	ApplicationID string `json:"applicationId"`
	DocumentName  string `json:"documentName"`
	IssuedAt      string `json:"issuedAt"`
	Holder        string `json:"holder"`
	Department    string `json:"department"`
}

func (s *Service) PublicVerify(ctx context.Context, applicationID string) (PublicVerifyResult, error) {
	id := strings.ToUpper(strings.TrimSpace(applicationID))
	if id == "" {
		return PublicVerifyResult{}, errResp(http.StatusBadRequest, "validation_failed", "Application ID is required.")
	}
	app, err := s.LoadApplication(ctx, id)
	if err != nil || app.Status != "completed" {
		return PublicVerifyResult{}, errResp(http.StatusNotFound, "not_found", "No issued document found.")
	}
	var deptName string
	if err := s.db.QueryRowContext(ctx, `SELECT name FROM departments WHERE id = ?`, app.Academic.DepartmentID).Scan(&deptName); err != nil {
		deptName = "—"
	}
	issuedAt := app.UpdatedAt
	if app.Collection != nil && app.Collection.CollectedAt != nil && *app.Collection.CollectedAt != "" {
		issuedAt = *app.Collection.CollectedAt
	}
	return PublicVerifyResult{
		ApplicationID: app.ID,
		DocumentName:  serviceNamesJoined(app.Items),
		IssuedAt:      issuedAt,
		Holder:        maskHolderName(app.Applicant.FullName),
		Department:    deptName,
	}, nil
}

func maskHolderName(name string) string {
	words := strings.Fields(strings.TrimSpace(name))
	if len(words) == 0 {
		return ""
	}
	masked := make([]string, len(words))
	for i, w := range words {
		r := []rune(w)
		masked[i] = string(r[:1]) + "•••"
	}
	return strings.Join(masked, " ")
}
