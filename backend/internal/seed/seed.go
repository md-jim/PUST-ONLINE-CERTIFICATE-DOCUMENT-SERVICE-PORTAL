package seed

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"time"

	"golang.org/x/crypto/bcrypt"

	"pust-portal/backend/internal/workflow"
)

type seedService struct {
	Slug        string
	Category    string
	En          string
	Bn          string
	Description string
	Required    []string
}

type seedAppSpec struct {
	ID       string
	StuID    string
	Items    [][2]any // [slug, qty]
	Created  string
	Status   string
	Officer  *string
	Payment  string
	Remark   string
	Message  string
}

// Run seeds development demo fixtures idempotently. If reset is true, existing seeded tables are cleared first.
func Run(ctx context.Context, db *sql.DB, reset bool) (bool, error) {
	if !reset {
		var count int
		if err := db.QueryRowContext(ctx, `SELECT COUNT(*) FROM users`).Scan(&count); err != nil {
			return false, fmt.Errorf("check existing users: %w", err)
		}
		if count > 0 {
			return false, nil
		}
	}

	passHashBytes, err := bcrypt.GenerateFromPassword([]byte("demo1234"), bcrypt.DefaultCost)
	if err != nil {
		return false, fmt.Errorf("hash demo password: %w", err)
	}
	passHash := string(passHashBytes)

	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return false, fmt.Errorf("begin seed tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	if reset {
		tables := []string{
			"audit_logs", "settings", "contact_messages", "notices", "notifications",
			"application_drafts", "application_history", "application_messages",
			"application_files", "application_items", "application_stages",
			"applications", "application_sequences",
			"service_workflow_stages", "document_services",
			"password_reset_tokens", "refresh_tokens", "users",
			"offices", "departments", "faculties",
		}
		for _, tbl := range tables {
			if _, err := tx.ExecContext(ctx, "DELETE FROM "+tbl); err != nil {
				return false, fmt.Errorf("reset table %s: %w", tbl, err)
			}
		}
	}

	// 1. Faculties, Departments, Offices (src/mockData/departments.js)
	if _, err := tx.ExecContext(ctx, `INSERT INTO faculties (id, name) VALUES ('fac-1', 'Faculty 1 [placeholder]')`); err != nil {
		return false, fmt.Errorf("seed faculties: %w", err)
	}
	depts := []workflow.DeptRef{
		{ID: "dept-1", Name: "Department 1 [placeholder]"},
		{ID: "dept-2", Name: "Department 2 [placeholder]"},
		{ID: "dept-3", Name: "Department 3 [placeholder]"},
	}
	deptNames := map[string]string{}
	for _, d := range depts {
		deptNames[d.ID] = d.Name
		if _, err := tx.ExecContext(ctx, `INSERT INTO departments (id, faculty_id, name) VALUES (?, 'fac-1', ?)`, d.ID, d.Name); err != nil {
			return false, fmt.Errorf("seed department %s: %w", d.ID, err)
		}
	}
	offices := map[string]workflow.OfficeRef{
		"office-registrar": {ID: "office-registrar", Name: "Registrar Office [placeholder]"},
		"office-exam":      {ID: "office-exam", Name: "Controller of Examinations Office [placeholder]"},
		"office-accounts":  {ID: "office-accounts", Name: "Accounts Office [placeholder]"},
	}
	for _, o := range offices {
		if _, err := tx.ExecContext(ctx, `INSERT INTO offices (id, faculty_id, name) VALUES (?, NULL, ?)`, o.ID, o.Name); err != nil {
			return false, fmt.Errorf("seed office %s: %w", o.ID, err)
		}
	}

	// 2. Users (5 students + 6 staff from src/mockData/students.js & users.js)
	type seedStudent struct {
		ID, Name, Roll, Reg, DeptID, Father, Mother, Email, Mobile string
	}
	students := []seedStudent{
		{"u-student-1", "Demo Student One", "DEMO-0001", "REG-DEMO-0001", "dept-1", "Demo Father One", "Demo Mother One", "student1@demo.test", "01700000001"},
		{"u-student-2", "Demo Student Two", "DEMO-0002", "REG-DEMO-0002", "dept-2", "", "", "student2@demo.test", "01700000002"},
		{"u-student-3", "Demo Student Three", "DEMO-0003", "REG-DEMO-0003", "dept-2", "Demo Father Three", "Demo Mother Three", "student3@demo.test", "01700000003"},
		{"u-student-4", "Demo Student Four", "DEMO-0004", "REG-DEMO-0004", "dept-3", "Demo Father Four", "Demo Mother Four", "student4@demo.test", "01700000004"},
		{"u-student-5", "Demo Student Five", "DEMO-0005", "REG-DEMO-0005", "dept-1", "Demo Father Five", "Demo Mother Five", "student5@demo.test", "01700000005"},
	}
	stuByID := map[string]seedStudent{}
	for _, s := range students {
		stuByID[s.ID] = s
		var father, mother any
		if s.Father != "" {
			father = s.Father
		}
		if s.Mother != "" {
			mother = s.Mother
		}
		if _, err := tx.ExecContext(ctx,
			`INSERT INTO users (id, role, name, email, mobile, password_hash, roll, registration, department_id, degree, session, father_name, mother_name, active)
			 VALUES (?, 'student', ?, ?, ?, ?, ?, ?, ?, 'Bachelor programme [placeholder]', '[Session placeholder]', ?, ?, 1)`,
			s.ID, s.Name, s.Email, s.Mobile, passHash, s.Roll, s.Reg, s.DeptID, father, mother,
		); err != nil {
			return false, fmt.Errorf("seed student %s: %w", s.ID, err)
		}
	}

	staff := []struct{ ID, Name, Email, Role, DeptID, OfficeID string }{
		{"u-super-1", "Demo Super Admin", "super@demo.test", "super_admin", "", ""},
		{"u-dept-1", "Demo Department Officer (Dept 1)", "dept@demo.test", "department_officer", "dept-1", ""},
		{"u-dept-2", "Demo Department Officer (Dept 2)", "dept2@demo.test", "department_officer", "dept-2", ""},
		{"u-office-1", "Demo Office Officer (Registrar)", "office@demo.test", "office_officer", "", "office-registrar"},
		{"u-office-2", "Demo Office Officer (Examinations)", "exam@demo.test", "office_officer", "", "office-exam"},
		{"u-office-3", "Demo Office Officer (Accounts)", "accounts@demo.test", "office_officer", "", "office-accounts"},
	}
	for _, st := range staff {
		var deptID, officeID any
		if st.DeptID != "" {
			deptID = st.DeptID
		}
		if st.OfficeID != "" {
			officeID = st.OfficeID
		}
		if _, err := tx.ExecContext(ctx,
			`INSERT INTO users (id, role, name, email, password_hash, department_id, office_id, active)
			 VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
			st.ID, st.Role, st.Name, st.Email, passHash, deptID, officeID,
		); err != nil {
			return false, fmt.Errorf("seed staff %s: %w", st.ID, err)
		}
	}

	// 3. 20 Document Services & Default Workflows (src/mockData/services.js)
	services := []seedService{
		{"original-certificate", "academic", "Original Certificate", "মূল সনদ", "Apply for the original certificate awarded by the university on completion of a programme.", nil},
		{"provisional-certificate", "academic", "Provisional Certificate", "প্রভিশনাল সনদ", "Request a provisional certificate confirming completion of programme requirements.", nil},
		{"academic-transcript", "academic", "Academic Transcript", "একাডেমিক ট্রান্সক্রিপ্ট", "Request an official record of your courses and results.", nil},
		{"marksheet", "academic", "Marksheet", "নম্বরপত্র", "Request an official marksheet for a completed examination.", nil},
		{"duplicate-certificate", "academic", "Duplicate Certificate", "ডুপ্লিকেট সনদ", "Apply for a duplicate of a certificate that has been lost, damaged or destroyed.", []string{"A statement explaining the reason for the duplicate request"}},
		{"duplicate-marksheet", "academic", "Duplicate Marksheet", "ডুপ্লিকেট নম্বরপত্র", "Apply for a duplicate of a marksheet that has been lost, damaged or destroyed.", []string{"A statement explaining the reason for the duplicate request"}},
		{"testimonial", "student", "Testimonial", "প্রশংসাপত্র", "Request a testimonial issued by the university for a current or former student.", nil},
		{"character-certificate", "student", "Character Certificate", "চারিত্রিক সনদ", "Request a character certificate issued by the university.", nil},
		{"studentship-certificate", "student", "Studentship Certificate", "শিক্ষার্থী সনদ", "Request a certificate confirming that you are a student of the university.", nil},
		{"medium-of-instruction-certificate", "student", "Medium of Instruction Certificate", "শিক্ষার মাধ্যম সনদ", "Request a certificate stating the medium of instruction of your programme.", nil},
		{"appeared-certificate", "student", "Appeared Certificate", "পরীক্ষায় অংশগ্রহণের সনদ", "Request a certificate confirming that you appeared in an examination.", nil},
		{"enrollment-certificate", "student", "Enrollment Certificate", "নথিভুক্তি সনদ", "Request a certificate confirming your enrollment in a programme.", nil},
		{"migration-certificate", "special", "Migration Certificate", "মাইগ্রেশন সনদ", "Apply for a migration certificate for transfer to another institution.", nil},
		{"certificate-verification", "special", "Certificate Verification", "সনদ যাচাইকরণ", "Request verification of a certificate or document issued by the university.", []string{"Details of the document to be verified"}},
		{"certificate-attestation", "special", "Certificate Attestation", "সনদ সত্যায়ন", "Request attestation of a university-issued certificate.", []string{"A copy of the document to be attested"}},
		{"document-correction", "special", "Document Correction", "ডকুমেন্ট সংশোধন", "Request correction of information on a university-issued document.", []string{"Details of the incorrect information", "Evidence supporting the correction"}},
		{"recommendation-letter", "special", "Recommendation Letter", "সুপারিশপত্র", "Request a recommendation letter from the university.", []string{"Purpose and recipient of the letter"}},
		{"return-of-original-documents", "management", "Return of Deposited Original Documents", "জমাকৃত মূল কাগজপত্র ফেরত", "Request the return of original documents deposited with the university.", []string{"Details of the documents deposited"}},
		{"security-deposit-refund", "management", "Security Deposit Refund", "জামানত ফেরত", "Apply for a refund of a security deposit paid to the university.", []string{"Details of the deposit paid"}},
		{"departmental-clearance", "management", "Departmental Clearance", "বিভাগীয় ক্লিয়ারেন্স", "Request clearance from your department as part of completing your programme.", nil},
	}
	svcBySlug := map[string]seedService{}
	for _, svc := range services {
		svcBySlug[svc.Slug] = svc
		reqDocs := svc.Required
		if reqDocs == nil {
			reqDocs = []string{}
		}
		reqJSON, _ := json.Marshal(reqDocs)
		maxQty := 1
		if svc.Category == "academic" || svc.Category == "student" {
			maxQty = 5
		}
		if _, err := tx.ExecContext(ctx,
			`INSERT INTO document_services (slug, category, name_en, name_bn, description, required_documents, fee, max_quantity, active)
			 VALUES (?, ?, ?, ?, ?, ?, NULL, ?, 1)`,
			svc.Slug, svc.Category, svc.En, svc.Bn, svc.Description, string(reqJSON), maxQty,
		); err != nil {
			return false, fmt.Errorf("seed service %s: %w", svc.Slug, err)
		}
		for pos, st := range workflow.DefaultWorkflowFor(svc.Category) {
			if _, err := tx.ExecContext(ctx,
				`INSERT INTO service_workflow_stages (service_slug, position, stage_id, office_id) VALUES (?, ?, ?, ?)`,
				svc.Slug, pos, st.ID, st.OfficeID,
			); err != nil {
				return false, fmt.Errorf("seed workflow %s[%d]: %w", svc.Slug, pos, err)
			}
		}
	}

	// 4. 15 Seed Applications (APP-0001..APP-0015 from src/mockData/applications.js)
	ptrStr := func(s string) *string { return &s }
	appSpecs := []seedAppSpec{
		{"APP-0001", "u-student-1", [][2]any{{"academic-transcript", 2}}, "2026-11-10T09:00:00Z", "department_review", ptrStr("u-dept-1"), "pending", "", ""},
		{"APP-0002", "u-student-1", [][2]any{{"studentship-certificate", 1}}, "2026-10-20T09:00:00Z", "ready_for_collection", nil, "paid", "", ""},
		{"APP-0003", "u-student-1", [][2]any{{"testimonial", 1}}, "2026-11-26T09:00:00Z", "submitted", nil, "pending", "", ""},
		{"APP-0004", "u-student-1", [][2]any{{"character-certificate", 1}}, "2026-11-15T09:00:00Z", "correction_requested", nil, "failed", "", ""},
		{"APP-0005", "u-student-1", [][2]any{{"marksheet", 1}, {"academic-transcript", 1}}, "2026-11-01T09:00:00Z", "approved", nil, "paid", "", ""},
		{"APP-0006", "u-student-3", [][2]any{{"provisional-certificate", 1}}, "2026-11-18T09:00:00Z", "office_review", nil, "paid", "Academic records checked against the register. [Demo remark]", ""},
		{"APP-0007", "u-student-3", [][2]any{{"migration-certificate", 1}}, "2026-11-05T09:00:00Z", "final_approval", nil, "paid", "", ""},
		{"APP-0008", "u-student-4", [][2]any{{"original-certificate", 1}}, "2026-09-10T09:00:00Z", "completed", nil, "paid", "", ""},
		{"APP-0009", "u-student-4", [][2]any{{"duplicate-marksheet", 1}}, "2026-10-02T09:00:00Z", "rejected", nil, "refunded", "", ""},
		{"APP-0010", "u-student-5", [][2]any{{"enrollment-certificate", 1}}, "2026-11-27T09:00:00Z", "submitted", nil, "pending", "", ""},
		{"APP-0011", "u-student-5", [][2]any{{"security-deposit-refund", 1}}, "2026-11-08T09:00:00Z", "office_review", nil, "paid", "", ""},
		{"APP-0012", "u-student-3", [][2]any{{"recommendation-letter", 1}}, "2026-08-14T09:00:00Z", "completed", nil, "paid", "", ""},
		{"APP-0013", "u-student-4", [][2]any{{"certificate-verification", 1}}, "2026-11-21T09:00:00Z", "department_review", nil, "pending", "", ""},
		{"APP-0014", "u-student-1", [][2]any{{"medium-of-instruction-certificate", 1}}, "2026-08-25T09:00:00Z", "completed", nil, "paid", "", ""},
		{"APP-0015", "u-student-5", [][2]any{{"departmental-clearance", 1}}, "2026-10-28T09:00:00Z", "approved", nil, "paid", "", ""},
	}

	deptOfficers := map[string]string{
		"dept-1": "Demo Department Officer (Dept 1)",
		"dept-2": "Demo Department Officer (Dept 2)",
	}

	for seqNum := 1; seqNum <= len(appSpecs); seqNum++ {
		if _, err := tx.ExecContext(ctx, `INSERT INTO application_sequences () VALUES ()`); err != nil {
			return false, fmt.Errorf("seed application_sequences %d: %w", seqNum, err)
		}
	}

	for _, sp := range appSpecs {
		stu := stuByID[sp.StuID]
		dept := workflow.DeptRef{ID: stu.DeptID, Name: deptNames[stu.DeptID]}

		stageLists := make([][]workflow.StageSpec, 0, len(sp.Items))
		for _, it := range sp.Items {
			svc := svcBySlug[it[0].(string)]
			stageLists = append(stageLists, workflow.DefaultWorkflowFor(svc.Category))
		}
		stages := workflow.MergeStages(stageLists)

		firstSvc := svcBySlug[sp.Items[0][0].(string)]
		nextOfficeID := workflow.OfficeRouting[firstSvc.Category]
		var nextOfficePtr *string
		if nextOfficeID != "" {
			nextOfficePtr = &nextOfficeID
		}

		status := sp.Status
		idx := 0
		switch status {
		case "completed":
			idx = len(stages) - 1
		case "rejected", "correction_requested":
			idx = 1
			for i, s := range stages {
				if s.ID == "department_verification" {
					idx = i
					break
				}
			}
		default:
			for i, s := range stages {
				if workflow.StageStatus(s.ID) == status {
					idx = i
					break
				}
			}
		}
		if status == "approved" {
			hasPrep := false
			for _, s := range stages {
				if workflow.StageStatus(s.ID) == "approved" {
					hasPrep = true
					break
				}
			}
			if !hasPrep {
				idx = len(stages) - 1
				status = "ready_for_collection"
			}
		}

		t0, _ := time.Parse(time.RFC3339, sp.Created)
		stepTime := func(stepOffset float64) time.Time {
			return t0.Add(time.Duration(stepOffset * 48 * float64(time.Hour))).UTC()
		}

		type histRec struct {
			id, entryType, st string
			prev              *string
			internal          int
			by                string
			actorName         string
			unitID            *string
			note, remark      string
			at                time.Time
		}

		hist := []histRec{
			{id: fmt.Sprintf("h-%s-0-submitted", sp.ID), entryType: "status", st: "submitted", by: "student", actorName: stu.Name, note: "Application submitted.", at: stepTime(0)},
		}
		for i := 1; i <= idx; i++ {
			meta, _ := workflow.StageMetaByID(stages[i].ID)
			asg := workflow.AssignmentFor(stages[i], &dept, nextOfficePtr, offices)
			by := meta.Handler
			if by == "authority" {
				by = "admin"
			}
			hist = append(hist, histRec{
				id:        fmt.Sprintf("h-%s-%d-%s", sp.ID, i, meta.Status),
				entryType: "status",
				st:        meta.Status,
				by:        by,
				actorName: "Demo officer (seed data)",
				unitID:    asg.ID,
				note:      "Moved to: " + meta.Label,
				at:        stepTime(float64(i)),
			})
		}

		last := float64(idx)
		if status == "completed" {
			last++
			hist = append(hist, histRec{
				id: fmt.Sprintf("h-%s-%d-completed", sp.ID, int(last)), entryType: "status", st: "completed",
				by: "office", actorName: "Demo officer (seed data)", unitID: nextOfficePtr, note: "Application completed.", at: stepTime(last),
			})
		}
		if status == "rejected" {
			last++
			hist = append(hist, histRec{
				id: fmt.Sprintf("h-%s-%d-rejected", sp.ID, int(last)), entryType: "status", st: "rejected",
				by: "admin", actorName: "Demo officer (seed data)", note: "Rejected: [reason placeholder]", at: stepTime(last),
			})
		}
		var resumeStatus *string
		if status == "correction_requested" {
			last++
			prev := "department_review"
			resumeStatus = &prev
			hist = append(hist, histRec{
				id: fmt.Sprintf("h-%s-%d-correction_requested", sp.ID, int(last)), entryType: "status", st: "correction_requested",
				prev: &prev, by: "department", actorName: "Demo officer (seed data)", unitID: &dept.ID, note: "Correction requested.", at: stepTime(last),
			})
		}
		if sp.Remark != "" {
			hist = append(hist, histRec{
				id: fmt.Sprintf("h-%s-r", sp.ID), entryType: "remark", st: status, internal: 1,
				by: "department", actorName: "Demo officer (seed data)", unitID: &dept.ID, remark: sp.Remark, at: stepTime(last + 0.5),
			})
		}

		updatedAt := hist[len(hist)-1].at

		var procJSON, collJSON any
		if status == "ready_for_collection" {
			bProc, _ := json.Marshal(map[string]any{"status": "ready", "note": "", "updatedAt": updatedAt.Format(time.RFC3339Nano), "by": "Demo officer (seed data)"})
			bColl, _ := json.Marshal(map[string]any{"status": "ready", "instructions": "[Collection instructions — placeholder]", "readyAt": updatedAt.Format(time.RFC3339Nano)})
			procJSON = string(bProc)
			collJSON = string(bColl)
		} else if status == "completed" {
			bColl, _ := json.Marshal(map[string]any{"status": "collected", "instructions": nil, "collectedBy": "[Demo — collected in person]", "collectedAt": updatedAt.Format(time.RFC3339Nano)})
			collJSON = string(bColl)
		}

		var assignedUnit workflow.UnitAssignment
		if (status == "completed" || status == "rejected") && nextOfficePtr != nil {
			o := offices[*nextOfficePtr]
			id := o.ID
			assignedUnit = workflow.UnitAssignment{Type: "office", ID: &id, Name: o.Name}
		} else {
			handlerIdx := idx
			if handlerIdx >= len(stages) {
				handlerIdx = len(stages) - 1
			}
			assignedUnit = workflow.AssignmentFor(stages[handlerIdx], &dept, nextOfficePtr, offices)
		}

		appJSON, _ := json.Marshal(map[string]any{
			"fullName": stu.Name, "roll": stu.Roll, "registration": stu.Reg,
			"fatherName": stu.Father, "motherName": stu.Mother, "mobile": stu.Mobile, "email": stu.Email,
		})
		acadJSON, _ := json.Marshal(map[string]any{
			"facultyId": "fac-1", "departmentId": stu.DeptID, "degree": "Bachelor programme [placeholder]",
			"session": "[Session placeholder]", "examYear": "2024", "passingYear": "2024",
		})
		verifJSON := `{"academic":null,"clearance":null,"documents":null,"departmentApproval":null}`

		var payMethod, payTxn any
		if sp.Payment != "pending" {
			payMethod = "Demo payment (placeholder)"
			payTxn = "DEMO-TXN-" + sp.ID[len(sp.ID)-4:]
		}
		payJSON, _ := json.Marshal(map[string]any{
			"updatedAt": updatedAt.Format(time.RFC3339Nano),
			"note":      "Payment collection is not implemented in this demonstration.",
		})

		if _, err := tx.ExecContext(ctx,
			`INSERT INTO applications (
				id, student_id, department_id, applicant_json, academic_json,
				status, resume_status, stage_index, assigned_unit_type, assigned_unit_id, assigned_unit_name,
				assigned_officer_id, next_office_id, student_replied, verification_json,
				processing_json, collection_json, payment_status, payment_amount, payment_currency,
				payment_method, payment_transaction_id, payment_json, version, created_at, updated_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, NULL, 'BDT', ?, ?, ?, 1, ?, ?)`,
			sp.ID, stu.ID, stu.DeptID, string(appJSON), string(acadJSON),
			status, resumeStatus, idx, assignedUnit.Type, assignedUnit.ID, assignedUnit.Name,
			sp.Officer, nextOfficePtr, verifJSON,
			procJSON, collJSON, sp.Payment, payMethod, payTxn, string(payJSON), t0, updatedAt,
		); err != nil {
			return false, fmt.Errorf("seed application %s: %w", sp.ID, err)
		}

		for pos, st := range stages {
			if _, err := tx.ExecContext(ctx,
				`INSERT INTO application_stages (application_id, position, stage_id, office_id) VALUES (?, ?, ?, ?)`,
				sp.ID, pos, st.ID, st.OfficeID,
			); err != nil {
				return false, fmt.Errorf("seed application_stages %s[%d]: %w", sp.ID, pos, err)
			}
		}

		for _, it := range sp.Items {
			svc := svcBySlug[it[0].(string)]
			qty := it[1].(int)
			if _, err := tx.ExecContext(ctx,
				`INSERT INTO application_items (application_id, service_slug, service_name_en, service_name_bn, quantity, unit_fee)
				 VALUES (?, ?, ?, ?, ?, NULL)`,
				sp.ID, svc.Slug, svc.En, svc.Bn, qty,
			); err != nil {
				return false, fmt.Errorf("seed application_items %s/%s: %w", sp.ID, svc.Slug, err)
			}
		}

		fileID := fmt.Sprintf("file-%s-1", sp.ID)
		if _, err := tx.ExecContext(ctx,
			`INSERT INTO application_files (id, application_id, name, size_bytes, mime_type, kind, storage_key, uploaded_by, added_at)
			 VALUES (?, ?, 'student-id-card.jpg', 184320, 'image/jpeg', 'id', ?, ?, ?)`,
			fileID, sp.ID, "seed/"+fileID+"-student-id-card.jpg", stu.ID, t0,
		); err != nil {
			return false, fmt.Errorf("seed application_files %s: %w", sp.ID, err)
		}

		if status == "correction_requested" {
			sender := deptOfficers[dept.ID]
			if sender == "" {
				sender = "Department officer"
			}
			msg := sp.Message
			if msg == "" {
				msg = "Please re-upload a clearer copy of your identity document. [Placeholder message]"
			}
			if _, err := tx.ExecContext(ctx,
				`INSERT INTO application_messages (id, application_id, from_role, sender_id, sender_name, office_name, body, attachment_file_ids, created_at)
				 VALUES (?, ?, 'office', NULL, ?, ?, ?, '[]', ?)`,
				"m-"+sp.ID, sp.ID, sender, dept.Name, msg, updatedAt,
			); err != nil {
				return false, fmt.Errorf("seed application_messages %s: %w", sp.ID, err)
			}
		}

		for _, hr := range hist {
			if _, err := tx.ExecContext(ctx,
				`INSERT INTO application_history (id, application_id, entry_type, status, prev_status, internal, by_kind, actor_id, actor_name, actor_role, unit_id, note, remark, at)
				 VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, NULL, ?, ?, ?, ?)`,
				hr.id, sp.ID, hr.entryType, hr.st, hr.prev, hr.internal, hr.by, hr.actorName, hr.unitID, hr.note, hr.remark, hr.at,
			); err != nil {
				return false, fmt.Errorf("seed application_history %s: %w", hr.id, err)
			}

			actionText := "Status changed to " + hr.st
			var newSt any = hr.st
			if hr.entryType == "remark" {
				actionText = "Added office remark"
				newSt = nil
			} else if hr.st == "submitted" {
				actionText = "Application submitted"
			}
			details := hr.remark
			if details == "" {
				details = hr.note
			}
			if _, err := tx.ExecContext(ctx,
				`INSERT INTO audit_logs (at, actor_id, actor_name, actor_role, action, application_id, prev_status, new_status, details, entity_type, entity_id)
				 VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, 'application', ?)`,
				hr.at, hr.actorName, hr.by, actionText, sp.ID, hr.prev, newSt, details, sp.ID,
			); err != nil {
				return false, fmt.Errorf("seed audit_logs %s: %w", hr.id, err)
			}
		}
	}

	// 5. Notifications (src/mockData/notifications.js)
	notifs := []struct {
		ID, StuID, Type, Title, Msg, AppID, At string
		Read                                   bool
	}{
		{"nt-1", "u-student-1", "submitted", "Application submitted", "Your Testimonial application was submitted successfully.", "APP-0003", "2026-11-26T09:05:00Z", false},
		{"nt-2", "u-student-1", "correction_required", "Correction required", "The office has asked for a correction on your Character Certificate application.", "APP-0004", "2026-11-22T10:00:00Z", false},
		{"nt-3", "u-student-1", "approved", "Application approved", "Your Marksheet application has been approved.", "APP-0005", "2026-11-20T11:00:00Z", true},
		{"nt-4", "u-student-1", "payment_update", "Payment update", "The payment status for your Marksheet application was updated. Amount details: [to be confirmed].", "APP-0005", "2026-11-13T08:30:00Z", true},
		{"nt-5", "u-student-1", "ready_for_collection", "Document ready for collection", "Your Studentship Certificate is ready. Collection arrangements: [to be confirmed].", "APP-0002", "2026-11-05T09:10:00Z", true},
	}
	for _, n := range notifs {
		createdAt, _ := time.Parse(time.RFC3339, n.At)
		var readAt any
		if n.Read {
			readAt = createdAt
		}
		if _, err := tx.ExecContext(ctx,
			`INSERT INTO notifications (id, recipient_id, recipient_kind, type, title, message, application_id, read_at, created_at)
			 VALUES (?, ?, 'student', ?, ?, ?, ?, ?, ?)`,
			n.ID, n.StuID, n.Type, n.Title, n.Msg, n.AppID, readAt, createdAt,
		); err != nil {
			return false, fmt.Errorf("seed notification %s: %w", n.ID, err)
		}
	}

	// 6. Notices (src/mockData/notices.js)
	notices := []struct {
		ID, Title, Date, Cat, Summary string
		AttName                       *string
		Published                     int
	}{
		{"n-1", "Sample notice: Online document service portal demonstration", "2026-11-24", "General", "Placeholder text. Official announcements will be published here by the university.", ptrStr("sample-notice-1.pdf"), 1},
		{"n-2", "Sample notice: New document services added", "2026-11-18", "Service Update", "Placeholder text describing newly available document services.", nil, 1},
		{"n-3", "Sample notice: How to submit an application online", "2026-11-10", "Guidelines", "Placeholder text pointing students to the Application Guidelines page.", ptrStr("sample-guidelines.pdf"), 1},
		{"n-4", "Sample notice: Scheduled portal maintenance", "2026-11-03", "Maintenance", "Placeholder text for a maintenance window. Dates and times to be confirmed.", nil, 1},
		{"n-5", "Sample notice: Updated list of supporting documents", "2026-10-27", "Guidelines", "Placeholder text for requirement updates. Final lists to be confirmed by issuing offices.", ptrStr("sample-requirements.pdf"), 1},
		{"n-6", "Sample notice (draft): Upcoming service changes", "2026-12-01", "Service Update", "Unpublished draft — visible only in the Admin Panel until published.", nil, 0},
	}
	for _, no := range notices {
		if _, err := tx.ExecContext(ctx,
			`INSERT INTO notices (id, title, category, summary, publish_date, attachment_name, published, created_by)
			 VALUES (?, ?, ?, ?, ?, ?, ?, 'u-super-1')`,
			no.ID, no.Title, no.Cat, no.Summary, no.Date, no.AttName, no.Published,
		); err != nil {
			return false, fmt.Errorf("seed notice %s: %w", no.ID, err)
		}
	}

	// 7. Default settings (src/services/settingsService.js & src/constants/config.js)
	contactSetting := `{"officeName":"[Responsible office — to be provided]","address":"[Official address — to be provided]","phone":"[Official phone — to be provided]","email":"[Official email — to be provided]","hours":"[Office hours — to be confirmed]"}`
	filesSetting := `{"maxSizeMB":2,"maxFiles":10}`
	if _, err := tx.ExecContext(ctx,
		`INSERT INTO settings (setting_key, value_json, updated_by) VALUES ('contact', ?, 'u-super-1'), ('files', ?, 'u-super-1')`,
		contactSetting, filesSetting,
	); err != nil {
		return false, fmt.Errorf("seed settings: %w", err)
	}

	if err := tx.Commit(); err != nil {
		return false, fmt.Errorf("commit seed tx: %w", err)
	}
	return true, nil
}
