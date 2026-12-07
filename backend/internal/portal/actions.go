package portal

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/binary"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"pust-portal/backend/internal/domain"
	"pust-portal/backend/internal/permissions"
	"pust-portal/backend/internal/workflow"
)

var processingLabels = map[string]string{
	"not_started": "Not started",
	"in_progress": "In progress",
	"on_hold":     "On hold",
	"prepared":    "Prepared",
	"ready":       "Ready for hand-over",
}

func roleKeyOf(actor domain.User) string {
	switch actor.Role {
	case domain.RoleDepartmentOfficer:
		return "department"
	case domain.RoleOfficeOfficer:
		return "office"
	case domain.RoleStudent:
		return "student"
	default:
		return "admin"
	}
}

func unitIDOfActor(actor domain.User) *string {
	if actor.Role == domain.RoleStudent {
		return nil
	}
	if actor.DepartmentID != nil {
		v := *actor.DepartmentID
		return &v
	}
	if actor.OfficeID != nil {
		v := *actor.OfficeID
		return &v
	}
	return nil
}

func unitKey(asg workflow.UnitAssignment) string {
	id := ""
	if asg.ID != nil {
		id = *asg.ID
	}
	return asg.Type + ":" + id
}

type actionContext struct {
	tx         *sql.Tx
	app        domain.Application
	origUnit   string
	origOfficer *string
	dept       workflow.DeptRef
	offices    map[string]workflow.OfficeRef
	now        time.Time
}

func (s *Service) beginAppAction(ctx context.Context, actor domain.User, id, permAction string, expectedVersion *int) (*actionContext, error) {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	app, err := loadApplication(ctx, tx, id, true)
	if err != nil {
		_ = tx.Rollback()
		return nil, err
	}
	if expectedVersion != nil && *expectedVersion > 0 && app.Version != *expectedVersion {
		_ = tx.Rollback()
		return nil, errResp(http.StatusConflict, "version_conflict", "The application was updated by another user. Please refresh and try again.")
	}
	if permAction != "" && !permissions.Can(actor, app, permAction) {
		_ = tx.Rollback()
		return nil, errResp(http.StatusForbidden, "forbidden", "You do not have permission to perform this action on this application.")
	}

	var deptName string
	if tx.QueryRowContext(ctx, `SELECT name FROM departments WHERE id = ?`, app.Academic.DepartmentID).Scan(&deptName) != nil {
		deptName = "[Department]"
	}
	offices := map[string]workflow.OfficeRef{}
	rows, err := tx.QueryContext(ctx, `SELECT id, name FROM offices`)
	if err != nil {
		_ = tx.Rollback()
		return nil, err
	}
	for rows.Next() {
		var o workflow.OfficeRef
		if rows.Scan(&o.ID, &o.Name) == nil {
			offices[o.ID] = o
		}
	}
	_ = rows.Close()

	var origOfficer *string
	if app.AssignedOfficerID != nil {
		v := *app.AssignedOfficerID
		origOfficer = &v
	}

	return &actionContext{
		tx:          tx,
		app:         app,
		origUnit:    unitKey(app.AssignedTo),
		origOfficer: origOfficer,
		dept:        workflow.DeptRef{ID: app.Academic.DepartmentID, Name: deptName},
		offices:     offices,
		now:         time.Now().UTC(),
	}, nil
}

func (ac *actionContext) makeHistory(actor domain.User, entryType string, internal bool, status string, prevStatus *string, note, remark string) domain.HistoryEntry {
	var rPtr *string
	if actor.Role != "" {
		r := actor.Role
		rPtr = &r
	}
	return domain.HistoryEntry{
		ID:         makeID("h"),
		Type:       entryType,
		Internal:   internal,
		Status:     status,
		PrevStatus: prevStatus,
		At:         ac.now.Format(time.RFC3339Nano),
		By:         roleKeyOf(actor),
		Actor:      domain.ActorRef{ID: &actor.ID, Name: actor.Name, Role: rPtr},
		UnitID:     unitIDOfActor(actor),
		Note:       note,
		Remark:     remark,
	}
}

func (ac *actionContext) moveTo(actor domain.User, idx int, remark, prefix string) domain.HistoryEntry {
	prev := ac.app.Status
	stage := ac.app.Workflow.Stages[idx]
	ac.app.Workflow.Index = idx
	ac.app.Status = workflow.StageStatus(stage.ID)
	var nextOfficeID *string
	if ac.app.NextOffice != nil {
		nextOfficeID = &ac.app.NextOffice.ID
	}
	ac.app.AssignedTo = workflow.AssignmentFor(stage, &ac.dept, nextOfficeID, ac.offices)
	ac.app.AssignedOfficerID = nil
	ac.app.ResumeStatus = nil
	meta, _ := workflow.StageMetaByID(stage.ID)
	return ac.makeHistory(actor, "status", false, ac.app.Status, &prev, prefix+"Moved to: "+meta.Label, remark)
}

func (ac *actionContext) stepForward(actor domain.User, remark, prefix, collectionNote, collectedBy string) (domain.HistoryEntry, error) {
	prev := ac.app.Status
	curStage := ""
	if ac.app.Workflow.Index >= 0 && ac.app.Workflow.Index < len(ac.app.Workflow.Stages) {
		curStage = ac.app.Workflow.Stages[ac.app.Workflow.Index].ID
	}
	if ac.app.Workflow.Index+1 >= len(ac.app.Workflow.Stages) {
		by := ""
		if curStage == "collection" {
			cleanBy, err := requireText(collectedBy, "Who collected the document", 100)
			if err != nil {
				return domain.HistoryEntry{}, err
			}
			by = cleanBy
			nowStr := ac.now.Format(time.RFC3339Nano)
			var inst *string
			if ac.app.Collection != nil {
				inst = ac.app.Collection.Instructions
			}
			ac.app.Collection = &domain.CollectionState{
				Status:       "collected",
				Instructions: inst,
				CollectedBy:  &by,
				CollectedAt:  &nowStr,
			}
		}
		ac.app.Status = "completed"
		ac.app.ResumeStatus = nil
		note := prefix + "Application completed."
		if by != "" {
			note += " Collected by " + by + "."
		}
		return ac.makeHistory(actor, "status", false, "completed", &prev, note, remark), nil
	}

	e := ac.moveTo(actor, ac.app.Workflow.Index+1, remark, prefix)
	nextCur := ac.app.Workflow.Stages[ac.app.Workflow.Index].ID
	if nextCur == "collection" {
		nowStr := ac.now.Format(time.RFC3339Nano)
		var inst *string
		if t := strings.TrimSpace(collectionNote); t != "" {
			inst = &t
		} else if ac.app.Collection != nil {
			inst = ac.app.Collection.Instructions
		}
		ac.app.Collection = &domain.CollectionState{Status: "ready", Instructions: inst, ReadyAt: &nowStr}
		note := ""
		if ac.app.Processing != nil {
			note = ac.app.Processing.Note
		}
		ac.app.Processing = &domain.ProcessingState{Status: "ready", Note: note, UpdatedAt: nowStr, By: actor.Name}
	}
	return e, nil
}

func (ac *actionContext) notifyStatusIfChanged(ctx context.Context, prev string) error {
	if ac.app.Status == prev {
		return nil
	}
	label := workflow.StatusLabelMap[ac.app.Status]
	if label == "" {
		label = ac.app.Status
	}
	appID := ac.app.ID
	switch ac.app.Status {
	case "approved":
		return insertNotificationTx(ctx, ac.tx, ac.app.StudentID, "student", "approved", "Application approved",
			fmt.Sprintf("Your application %s has been approved.", appID), &appID, ac.now)
	case "ready_for_collection":
		inst := "[to be confirmed]"
		if ac.app.Collection != nil && ac.app.Collection.Instructions != nil && *ac.app.Collection.Instructions != "" {
			inst = *ac.app.Collection.Instructions
		}
		return insertNotificationTx(ctx, ac.tx, ac.app.StudentID, "student", "ready_for_collection", "Document ready for collection",
			fmt.Sprintf("Your document for %s is ready. Collection arrangements: %s.", appID, inst), &appID, ac.now)
	case "rejected":
		return insertNotificationTx(ctx, ac.tx, ac.app.StudentID, "student", "rejected", "Application rejected",
			fmt.Sprintf("Your application %s was not approved. See the application for details.", appID), &appID, ac.now)
	case "correction_requested":
		return nil
	default:
		return insertNotificationTx(ctx, ac.tx, ac.app.StudentID, "student", "status_update", "Application update",
			fmt.Sprintf("Your application %s is now: %s.", appID, label), &appID, ac.now)
	}
}

func (ac *actionContext) commitNoReload(ctx context.Context, actor domain.User, entries []domain.HistoryEntry, auditAction string, prevSt, newSt *string, details string) (bool, error) {
	if actor.Role != domain.RoleStudent {
		ac.app.Flags.StudentReplied = false
	}
	repliedInt := 0
	if ac.app.Flags.StudentReplied {
		repliedInt = 1
	}

	var recJSON, procJSON, collJSON any
	if ac.app.Recommendation != nil {
		recJSON = mustJSON(ac.app.Recommendation)
	}
	if ac.app.Processing != nil {
		procJSON = mustJSON(ac.app.Processing)
	}
	if ac.app.Collection != nil {
		collJSON = mustJSON(ac.app.Collection)
	}
	payJSON := mustJSON(map[string]any{
		"updatedAt": ac.app.Payment.UpdatedAt,
		"note":      ac.app.Payment.Note,
	})

	if _, err := ac.tx.ExecContext(ctx,
		`UPDATE applications SET
			status = ?, resume_status = ?, stage_index = ?,
			assigned_unit_type = ?, assigned_unit_id = ?, assigned_unit_name = ?,
			assigned_officer_id = ?, student_replied = ?, verification_json = ?,
			recommendation_json = ?, processing_json = ?, collection_json = ?,
			payment_status = ?, payment_method = ?, payment_transaction_id = ?, payment_json = ?,
			version = version + 1, updated_at = ?
		 WHERE id = ?`,
		ac.app.Status, ac.app.ResumeStatus, ac.app.Workflow.Index,
		ac.app.AssignedTo.Type, ac.app.AssignedTo.ID, ac.app.AssignedTo.Name,
		ac.app.AssignedOfficerID, repliedInt, mustJSON(ac.app.Verification),
		recJSON, procJSON, collJSON,
		ac.app.Payment.Status, ac.app.Payment.Method, ac.app.Payment.TransactionID, payJSON,
		ac.now, ac.app.ID,
	); err != nil {
		return false, err
	}

	for _, e := range entries {
		intFlag := 0
		if e.Internal {
			intFlag = 1
		}
		if _, err := ac.tx.ExecContext(ctx,
			`INSERT INTO application_history (id, application_id, entry_type, status, prev_status, internal, by_kind, actor_id, actor_name, actor_role, unit_id, note, remark, at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			e.ID, ac.app.ID, e.Type, e.Status, e.PrevStatus, intFlag, e.By, e.Actor.ID, e.Actor.Name, e.Actor.Role, e.UnitID, e.Note, e.Remark, ac.now,
		); err != nil {
			return false, err
		}
	}

	appID := ac.app.ID
	if err := insertAuditTx(ctx, ac.tx, &actor, auditAction, &appID, prevSt, newSt, details, nil, ac.now); err != nil {
		return false, err
	}

	if actor.Role != domain.RoleStudent {
		what := serviceDisplayName(ac.app.Items)
		newUnit := unitKey(ac.app.AssignedTo)
		if newUnit != ac.origUnit {
			unitName := ac.app.AssignedTo.Name
			if unitName == "" {
				unitName = "your unit"
			}
			if err := notifyStaffTx(ctx, ac.tx, ac.app.AssignedOfficerID, ac.app.AssignedTo, "new_task", "Application received",
				fmt.Sprintf("%s (%s) is now with %s.", ac.app.ID, what, unitName), ac.app.ID, &actor.ID, ac.now); err != nil {
				return false, err
			}
		} else if ac.app.AssignedOfficerID != nil && *ac.app.AssignedOfficerID != "" &&
			(ac.origOfficer == nil || *ac.origOfficer != *ac.app.AssignedOfficerID) {
			if err := notifyStaffTx(ctx, ac.tx, ac.app.AssignedOfficerID, ac.app.AssignedTo, "assigned", "Application assigned to you",
				fmt.Sprintf("%s (%s) was assigned to you by %s.", ac.app.ID, what, actor.Name), ac.app.ID, &actor.ID, ac.now); err != nil {
				return false, err
			}
		}
	}

	if err := ac.tx.Commit(); err != nil {
		return false, err
	}
	return true, nil
}


func advanceLabel(app domain.Application) string {
	cur := ""
	if app.Workflow.Index >= 0 && app.Workflow.Index < len(app.Workflow.Stages) {
		cur = app.Workflow.Stages[app.Workflow.Index].ID
	}
	if app.Workflow.Index+1 >= len(app.Workflow.Stages) {
		if cur == "collection" {
			return "Mark as collected (complete application)"
		}
		return "Complete application"
	}
	nextID := app.Workflow.Stages[app.Workflow.Index+1].ID
	switch {
	case cur == "submission":
		return "Accept & start review"
	case cur == "department_verification":
		return "Forward to next stage"
	case nextID == "final_approval":
		return "Forward to final authority"
	case nextID == "document_preparation":
		return "Send to document preparation"
	case nextID == "collection":
		return "Mark document prepared (ready for collection)"
	default:
		meta, _ := workflow.StageMetaByID(nextID)
		return "Forward to: " + meta.Label
	}
}

func (s *Service) Advance(ctx context.Context, actor domain.User, id, note, collectionNote, collectedBy string, ver *int) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, actor, id, "advance", ver)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	cur := ""
	if ac.app.Workflow.Index < len(ac.app.Workflow.Stages) {
		cur = ac.app.Workflow.Stages[ac.app.Workflow.Index].ID
	}
	if actor.Role != domain.RoleSuperAdmin {
		if cur == "clearance" && (ac.app.Verification.Clearance == nil || !ac.app.Verification.Clearance.OK) {
			return domain.Application{}, errResp(http.StatusUnprocessableEntity, "gate_blocked", "Record a successful clearance verification before forwarding.")
		}
		if cur == "office_processing" && (ac.app.Verification.Documents == nil || !ac.app.Verification.Documents.OK) {
			return domain.Application{}, errResp(http.StatusUnprocessableEntity, "gate_blocked", "Verify the supporting documents before forwarding.")
		}
	}
	prev := ac.app.Status
	label := advanceLabel(ac.app)
	e, err := ac.stepForward(actor, note, "", collectionNote, collectedBy)
	if err != nil {
		return domain.Application{}, err
	}
	if err := ac.notifyStatusIfChanged(ctx, prev); err != nil {
		return domain.Application{}, err
	}
	if _, err := ac.commitNoReload(ctx, actor, []domain.HistoryEntry{e}, label, &prev, &ac.app.Status, note); err != nil {
		return domain.Application{}, err
	}
	return s.LoadApplication(ctx, ac.app.ID)
}

func (s *Service) DeptApprove(ctx context.Context, actor domain.User, id, note string, ver *int) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, actor, id, "deptApprove", ver)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	if actor.Role != domain.RoleSuperAdmin && (ac.app.Verification.Academic == nil || !ac.app.Verification.Academic.OK) {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "gate_blocked", "Verify the academic information before approving.")
	}
	prev := ac.app.Status
	ac.app.Verification.DepartmentApproval = &domain.VerificationCheck{OK: true, By: actor.Name, At: ac.now.Format(time.RFC3339Nano), Note: note}
	remark := "Department approval"
	if strings.TrimSpace(note) != "" {
		remark += " — " + note
	}
	e, err := ac.stepForward(actor, remark, "Approved by the department. ", "", "")
	if err != nil {
		return domain.Application{}, err
	}
	if err := ac.notifyStatusIfChanged(ctx, prev); err != nil {
		return domain.Application{}, err
	}
	if _, err := ac.commitNoReload(ctx, actor, []domain.HistoryEntry{e}, "Approved at department level", &prev, &ac.app.Status, note); err != nil {
		return domain.Application{}, err
	}
	return s.LoadApplication(ctx, ac.app.ID)
}

func (s *Service) Recommend(ctx context.Context, actor domain.User, id, decision, note string, ver *int) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, actor, id, "recommend", ver)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	if decision != "approve" && decision != "reject" {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Choose a recommendation.")
	}
	why := strings.TrimSpace(note)
	if decision == "reject" {
		why, err = requireText(note, "A reason for recommending rejection", 1000)
		if err != nil {
			return domain.Application{}, err
		}
	} else if actor.Role != domain.RoleSuperAdmin && (ac.app.Verification.Academic == nil || !ac.app.Verification.Academic.OK) {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "gate_blocked", "Verify the academic information before recommending approval.")
	}

	prev := ac.app.Status
	ac.app.Recommendation = &domain.Recommendation{
		Decision: decision, Note: why, By: actor.Name, Unit: unitNameOfUserTx(ctx, ac.tx, actor), At: ac.now.Format(time.RFC3339Nano),
	}
	remark := "Recommended " + map[string]string{"approve": "approval", "reject": "rejection"}[decision]
	if why != "" {
		remark += " — " + why
	}

	var e domain.HistoryEntry
	if decision == "reject" {
		idx := -1
		for i, st := range ac.app.Workflow.Stages {
			if st.ID == "final_approval" {
				idx = i
				break
			}
		}
		if idx < 0 {
			return domain.Application{}, errResp(http.StatusUnprocessableEntity, "no_final_approval", "This workflow has no final-approval stage. Request a correction instead, or ask a Super Admin to reject.")
		}
		e = ac.moveTo(actor, idx, remark, "Referred for a decision. ")
	} else {
		e, err = ac.stepForward(actor, remark, "Recommended for approval. ", "", "")
		if err != nil {
			return domain.Application{}, err
		}
	}
	if err := ac.notifyStatusIfChanged(ctx, prev); err != nil {
		return domain.Application{}, err
	}
	act := "Recommended approval"
	if decision == "reject" {
		act = "Recommended rejection"
	}
	if _, err := ac.commitNoReload(ctx, actor, []domain.HistoryEntry{e}, act, &prev, &ac.app.Status, why); err != nil {
		return domain.Application{}, err
	}
	return s.LoadApplication(ctx, ac.app.ID)
}

func (s *Service) PostProgress(ctx context.Context, actor domain.User, id, note string, ver *int) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, actor, id, "progress", ver)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	n, err := requireText(note, "A progress note", 300)
	if err != nil {
		return domain.Application{}, err
	}
	e := ac.makeHistory(actor, "progress", false, ac.app.Status, nil, "Progress update: "+n, "")
	appID := ac.app.ID
	if err := insertNotificationTx(ctx, ac.tx, ac.app.StudentID, "student", "status_update", "Progress update",
		fmt.Sprintf("Application %s: %s", appID, n), &appID, ac.now); err != nil {
		return domain.Application{}, err
	}
	if _, err := ac.commitNoReload(ctx, actor, []domain.HistoryEntry{e}, "Posted progress update", nil, nil, n); err != nil {
		return domain.Application{}, err
	}
	return s.LoadApplication(ctx, ac.app.ID)
}

func (s *Service) VerifyAcademic(ctx context.Context, actor domain.User, id, note string, ver *int) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, actor, id, "verifyAcademic", ver)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	clean := strings.TrimSpace(note)
	ac.app.Verification.Academic = &domain.VerificationCheck{OK: true, By: actor.Name, At: ac.now.Format(time.RFC3339Nano), Note: clean}
	remark := "Academic information verified"
	if clean != "" {
		remark += " — " + clean
	}
	e := ac.makeHistory(actor, "verification", true, ac.app.Status, nil, "", remark)
	if _, err := ac.commitNoReload(ctx, actor, []domain.HistoryEntry{e}, "Verified academic information", nil, nil, clean); err != nil {
		return domain.Application{}, err
	}
	return s.LoadApplication(ctx, ac.app.ID)
}

func (s *Service) VerifyClearance(ctx context.Context, actor domain.User, id, result, note string, ver *int) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, actor, id, "clearance", ver)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	if result != "verified" && result != "issue" {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Choose a clearance result.")
	}
	clean := strings.TrimSpace(note)
	if result == "issue" {
		clean, err = requireText(note, "A note describing the clearance issue", 1000)
		if err != nil {
			return domain.Application{}, err
		}
	}
	ok := result == "verified"
	ac.app.Verification.Clearance = &domain.VerificationCheck{OK: ok, By: actor.Name, At: ac.now.Format(time.RFC3339Nano), Note: clean}
	remark := "Clearance " + map[bool]string{true: "verified", false: "issue recorded"}[ok]
	if clean != "" {
		remark += " — " + clean
	}
	act := "Recorded clearance issue"
	if ok {
		act = "Verified clearance"
	}
	e := ac.makeHistory(actor, "verification", true, ac.app.Status, nil, "", remark)
	if _, err := ac.commitNoReload(ctx, actor, []domain.HistoryEntry{e}, act, nil, nil, clean); err != nil {
		return domain.Application{}, err
	}
	return s.LoadApplication(ctx, ac.app.ID)
}

func (s *Service) VerifyDocuments(ctx context.Context, actor domain.User, id, result, note string, ver *int) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, actor, id, "verifyDocuments", ver)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	if result != "verified" && result != "issue" {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Choose a verification result.")
	}
	clean := strings.TrimSpace(note)
	if result == "issue" {
		clean, err = requireText(note, "A note describing the document issue", 1000)
		if err != nil {
			return domain.Application{}, err
		}
	}
	ok := result == "verified"
	ac.app.Verification.Documents = &domain.VerificationCheck{OK: ok, By: actor.Name, At: ac.now.Format(time.RFC3339Nano), Note: clean}
	remark := "Supporting documents " + map[bool]string{true: "verified", false: "issue recorded"}[ok]
	if clean != "" {
		remark += " — " + clean
	}
	act := "Recorded document issue"
	if ok {
		act = "Verified supporting documents"
	}
	e := ac.makeHistory(actor, "verification", true, ac.app.Status, nil, "", remark)
	if _, err := ac.commitNoReload(ctx, actor, []domain.HistoryEntry{e}, act, nil, nil, clean); err != nil {
		return domain.Application{}, err
	}
	return s.LoadApplication(ctx, ac.app.ID)
}

func (s *Service) SetProcessing(ctx context.Context, actor domain.User, id, status, note string, ver *int) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, actor, id, "processing", ver)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	label, ok := processingLabels[status]
	if !ok {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Choose a processing status.")
	}
	clean := strings.TrimSpace(note)
	ac.app.Processing = &domain.ProcessingState{Status: status, Note: clean, UpdatedAt: ac.now.Format(time.RFC3339Nano), By: actor.Name}
	histNote := "Document processing: " + label
	if clean != "" {
		histNote += " — " + clean
	}
	e := ac.makeHistory(actor, "progress", false, ac.app.Status, nil, histNote, "")
	appID := ac.app.ID
	if err := insertNotificationTx(ctx, ac.tx, ac.app.StudentID, "student", "status_update", "Document processing update",
		fmt.Sprintf("Application %s: document processing is now “%s”.", appID, label), &appID, ac.now); err != nil {
		return domain.Application{}, err
	}
	if _, err := ac.commitNoReload(ctx, actor, []domain.HistoryEntry{e}, "Updated document processing status", nil, nil, label); err != nil {
		return domain.Application{}, err
	}
	return s.LoadApplication(ctx, ac.app.ID)
}

func (s *Service) SetCollection(ctx context.Context, actor domain.User, id, instructions string, ver *int) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, actor, id, "collectionInfo", ver)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	t, err := requireText(instructions, "Collection details", 1000)
	if err != nil {
		return domain.Application{}, err
	}
	ready := ac.app.Status == "ready_for_collection"
	nowStr := ac.now.Format(time.RFC3339Nano)
	if ac.app.Collection == nil {
		ac.app.Collection = &domain.CollectionState{Status: "pending"}
	}
	ac.app.Collection.Instructions = &t
	ac.app.Collection.UpdatedAt = &nowStr
	verb := "recorded"
	if ready {
		verb = "updated"
	}
	e := ac.makeHistory(actor, "progress", false, ac.app.Status, nil, fmt.Sprintf("Collection details %s: %s", verb, t), "")
	if ready {
		appID := ac.app.ID
		if err := insertNotificationTx(ctx, ac.tx, ac.app.StudentID, "student", "ready_for_collection", "Collection details updated",
			fmt.Sprintf("Application %s: collection arrangements are now: %s", appID, t), &appID, ac.now); err != nil {
			return domain.Application{}, err
		}
	}
	if _, err := ac.commitNoReload(ctx, actor, []domain.HistoryEntry{e}, "Recorded collection details", nil, nil, t); err != nil {
		return domain.Application{}, err
	}
	return s.LoadApplication(ctx, ac.app.ID)
}

func (s *Service) Approve(ctx context.Context, actor domain.User, id, note string, ver *int) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, actor, id, "approve", ver)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	prev := ac.app.Status
	idx := -1
	for i, st := range ac.app.Workflow.Stages {
		if st.ID == "document_preparation" {
			idx = i
			break
		}
	}
	if idx < 0 {
		for i, st := range ac.app.Workflow.Stages {
			if st.ID == "collection" {
				idx = i
				break
			}
		}
	}
	var e domain.HistoryEntry
	if idx >= 0 {
		e = ac.moveTo(actor, idx, note, "")
	} else {
		ac.app.Status = "approved"
		e = ac.makeHistory(actor, "status", false, "approved", &prev, "Application approved.", note)
	}
	e.Note = "Application approved."
	if err := ac.notifyStatusIfChanged(ctx, prev); err != nil {
		return domain.Application{}, err
	}
	if _, err := ac.commitNoReload(ctx, actor, []domain.HistoryEntry{e}, "Approved application", &prev, &ac.app.Status, note); err != nil {
		return domain.Application{}, err
	}
	return s.LoadApplication(ctx, ac.app.ID)
}

func (s *Service) Reject(ctx context.Context, actor domain.User, id, reason string, ver *int) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, actor, id, "reject", ver)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	why, err := requireText(reason, "A reason", 1000)
	if err != nil {
		return domain.Application{}, err
	}
	prev := ac.app.Status
	ac.app.Status = "rejected"
	ac.app.ResumeStatus = nil
	e := ac.makeHistory(actor, "status", false, "rejected", &prev, "Rejected: "+why, "")
	if err := ac.notifyStatusIfChanged(ctx, prev); err != nil {
		return domain.Application{}, err
	}
	newSt := "rejected"
	if _, err := ac.commitNoReload(ctx, actor, []domain.HistoryEntry{e}, "Rejected application", &prev, &newSt, why); err != nil {
		return domain.Application{}, err
	}
	return s.LoadApplication(ctx, ac.app.ID)
}

func (s *Service) RequestCorrection(ctx context.Context, actor domain.User, id, message string, ver *int) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, actor, id, "correction", ver)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	msg, err := requireText(message, "A message to the student", 1000)
	if err != nil {
		return domain.Application{}, err
	}
	prev := ac.app.Status
	ac.app.ResumeStatus = &prev
	ac.app.Status = "correction_requested"

	officeName := unitNameOfUserTx(ctx, ac.tx, actor)
	if _, err := ac.tx.ExecContext(ctx,
		`INSERT INTO application_messages (id, application_id, from_role, sender_id, sender_name, office_name, body, attachment_file_ids, created_at)
		 VALUES (?, ?, 'office', ?, ?, ?, ?, '[]', ?)`,
		makeID("m"), ac.app.ID, actor.ID, actor.Name, officeName, msg, ac.now,
	); err != nil {
		return domain.Application{}, err
	}

	e := ac.makeHistory(actor, "status", false, "correction_requested", &prev, "Correction requested: "+msg, "")
	appID := ac.app.ID
	if err := insertNotificationTx(ctx, ac.tx, ac.app.StudentID, "student", "correction_required", "Correction required",
		fmt.Sprintf("Application %s: %s", appID, msg), &appID, ac.now); err != nil {
		return domain.Application{}, err
	}
	newSt := "correction_requested"
	if _, err := ac.commitNoReload(ctx, actor, []domain.HistoryEntry{e}, "Requested correction", &prev, &newSt, msg); err != nil {
		return domain.Application{}, err
	}
	return s.LoadApplication(ctx, ac.app.ID)
}

func (s *Service) UpdateStatus(ctx context.Context, actor domain.User, id, status, note string, ver *int) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, actor, id, "updateStatus", ver)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	if _, ok := workflow.StatusLabelMap[status]; !ok || status == "draft" {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Choose a valid status.")
	}
	if status == ac.app.Status {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "The application already has this status.")
	}
	prev := ac.app.Status
	if status == "correction_requested" {
		ac.app.ResumeStatus = &prev
	}
	ac.app.Status = status
	if status != "correction_requested" {
		for i, st := range ac.app.Workflow.Stages {
			if workflow.StageStatus(st.ID) == status {
				ac.app.Workflow.Index = i
				var nextOfficeID *string
				if ac.app.NextOffice != nil {
					nextOfficeID = &ac.app.NextOffice.ID
				}
				ac.app.AssignedTo = workflow.AssignmentFor(st, &ac.dept, nextOfficeID, ac.offices)
				ac.app.AssignedOfficerID = nil
				break
			}
		}
	}
	e := ac.makeHistory(actor, "status", false, status, &prev, "Status updated by administration.", note)
	if err := ac.notifyStatusIfChanged(ctx, prev); err != nil {
		return domain.Application{}, err
	}
	if _, err := ac.commitNoReload(ctx, actor, []domain.HistoryEntry{e}, "Updated status (manual)", &prev, &status, note); err != nil {
		return domain.Application{}, err
	}
	return s.LoadApplication(ctx, ac.app.ID)
}

func (s *Service) Assign(ctx context.Context, actor domain.User, id, officerID string, ver *int) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, actor, id, "assign", ver)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	officerID = strings.TrimSpace(officerID)
	label := "Unassigned"
	if officerID != "" {
		unitID := ""
		if ac.app.AssignedTo.ID != nil {
			unitID = *ac.app.AssignedTo.ID
		}
		eligible, err := s.EligibleOfficers(ctx, ac.app.AssignedTo.Type, unitID)
		if err != nil {
			return domain.Application{}, err
		}
		var found *domain.User
		for i := range eligible {
			if eligible[i].ID == officerID {
				found = &eligible[i]
				break
			}
		}
		if found == nil {
			return domain.Application{}, errResp(http.StatusUnprocessableEntity, "ineligible_officer", "That officer cannot take this application.")
		}
		label = found.Name
		ac.app.AssignedOfficerID = &officerID
	} else {
		ac.app.AssignedOfficerID = nil
	}

	remark := "Assignment removed"
	act := "Unassigned application"
	if officerID != "" {
		remark = "Assigned to " + label
		act = "Assigned application"
	}
	e := ac.makeHistory(actor, "assignment", true, ac.app.Status, nil, "", remark)
	if _, err := ac.commitNoReload(ctx, actor, []domain.HistoryEntry{e}, act, nil, nil, label); err != nil {
		return domain.Application{}, err
	}
	return s.LoadApplication(ctx, ac.app.ID)
}

func (s *Service) Forward(ctx context.Context, actor domain.User, id, target, note string, ver *int) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, actor, id, "forward", ver)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	parts := strings.SplitN(strings.TrimSpace(target), ":", 2)
	if len(parts) != 2 {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Choose a department or office to forward to.")
	}
	uType, tid := parts[0], parts[1]
	var unitName string
	switch uType {
	case "office":
		o, ok := ac.offices[tid]
		if !ok {
			return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Choose a department or office to forward to.")
		}
		unitName = o.Name
	case "department":
		if err := ac.tx.QueryRowContext(ctx, `SELECT name FROM departments WHERE id = ?`, tid).Scan(&unitName); err != nil {
			return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Choose a department or office to forward to.")
		}
	default:
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Choose a department or office to forward to.")
	}

	if ac.app.AssignedTo.Type == uType && ac.app.AssignedTo.ID != nil && *ac.app.AssignedTo.ID == tid {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "The application is already with this unit.")
	}

	prev := ac.app.Status
	if uType == "office" && (prev == "submitted" || prev == "department_review") {
		ac.app.Status = "office_review"
	} else if uType == "department" && prev == "office_review" {
		ac.app.Status = "department_review"
	}
	ac.app.AssignedTo = workflow.UnitAssignment{Type: uType, ID: &tid, Name: unitName}
	ac.app.AssignedOfficerID = nil

	changed := ac.app.Status != prev
	eType := "forward"
	histNote := ""
	if changed {
		eType = "status"
		histNote = "Forwarded to " + unitName
	}
	remark := "Forwarded to " + unitName
	details := "To " + unitName
	if strings.TrimSpace(note) != "" {
		remark += " — " + strings.TrimSpace(note)
		details += ": " + strings.TrimSpace(note)
	}
	e := ac.makeHistory(actor, eType, false, ac.app.Status, &prev, histNote, remark)
	if err := ac.notifyStatusIfChanged(ctx, prev); err != nil {
		return domain.Application{}, err
	}
	if _, err := ac.commitNoReload(ctx, actor, []domain.HistoryEntry{e}, "Forwarded application", &prev, &ac.app.Status, details); err != nil {
		return domain.Application{}, err
	}
	return s.LoadApplication(ctx, ac.app.ID)
}

func (s *Service) AddRemark(ctx context.Context, actor domain.User, id, text string, ver *int) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, actor, id, "remark", ver)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	r, err := requireText(text, "A remark", 1000)
	if err != nil {
		return domain.Application{}, err
	}
	e := ac.makeHistory(actor, "remark", true, ac.app.Status, nil, "", r)
	if _, err := ac.commitNoReload(ctx, actor, []domain.HistoryEntry{e}, "Added office remark", nil, nil, r); err != nil {
		return domain.Application{}, err
	}
	return s.LoadApplication(ctx, ac.app.ID)
}

func (s *Service) MessageStudent(ctx context.Context, actor domain.User, id, text string, ver *int) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, actor, id, "message", ver)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	m, err := requireText(text, "A message", 1000)
	if err != nil {
		return domain.Application{}, err
	}
	officeName := unitNameOfUserTx(ctx, ac.tx, actor)
	if _, err := ac.tx.ExecContext(ctx,
		`INSERT INTO application_messages (id, application_id, from_role, sender_id, sender_name, office_name, body, attachment_file_ids, created_at)
		 VALUES (?, ?, 'office', ?, ?, ?, ?, '[]', ?)`,
		makeID("m"), ac.app.ID, actor.ID, actor.Name, officeName, m, ac.now,
	); err != nil {
		return domain.Application{}, err
	}
	appID := ac.app.ID
	if err := insertNotificationTx(ctx, ac.tx, ac.app.StudentID, "student", "status_update", "New message from the university",
		fmt.Sprintf("Application %s: %s", appID, m), &appID, ac.now); err != nil {
		return domain.Application{}, err
	}
	if _, err := ac.commitNoReload(ctx, actor, nil, "Sent message to student", nil, nil, m); err != nil {
		return domain.Application{}, err
	}
	return s.LoadApplication(ctx, ac.app.ID)
}

func (s *Service) AckReply(ctx context.Context, actor domain.User, id string, ver *int) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, actor, id, "ackReply", ver)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	ac.app.Flags.StudentReplied = false
	if _, err := ac.commitNoReload(ctx, actor, nil, "Marked student reply as read", nil, nil, ""); err != nil {
		return domain.Application{}, err
	}
	return s.LoadApplication(ctx, ac.app.ID)
}

func (s *Service) SetPayment(ctx context.Context, actor domain.User, id, status, method, transactionID string, ver *int) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, actor, id, "payment", ver)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	if !map[string]bool{"pending": true, "paid": true, "failed": true, "refunded": true}[status] {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Choose a payment status.")
	}
	prev := ac.app.Payment.Status
	cleanMethod := strings.TrimSpace(method)
	cleanTxn := strings.TrimSpace(transactionID)
	if status == prev && cleanMethod == "" && cleanTxn == "" {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "The payment already has this status.")
	}

	if cleanMethod != "" {
		ac.app.Payment.Method = &cleanMethod
	} else if status == "pending" && ac.app.Payment.Method == nil {
		ac.app.Payment.Method = nil
	} else if ac.app.Payment.Method == nil && status != "pending" {
		m := "Demo payment (placeholder)"
		ac.app.Payment.Method = &m
	}

	if cleanTxn != "" {
		ac.app.Payment.TransactionID = &cleanTxn
	} else if ac.app.Payment.TransactionID == nil && status == "paid" {
		var rnd [2]byte
		_, _ = rand.Read(rnd[:])
		n := 100 + int(binary.BigEndian.Uint16(rnd[:])%900)
		suffix := ac.app.ID
		if len(suffix) > 4 {
			suffix = suffix[len(suffix)-4:]
		}
		txn := fmt.Sprintf("DEMO-TXN-%s-%d", suffix, n)
		ac.app.Payment.TransactionID = &txn
	} else if status != "paid" && cleanTxn == "" {
		ac.app.Payment.TransactionID = nil
	}

	ac.app.Payment.Status = status
	ac.app.Payment.UpdatedAt = ac.now.Format(time.RFC3339Nano)

	e := ac.makeHistory(actor, "payment", true, ac.app.Status, nil, "", fmt.Sprintf("Payment status: %s → %s", prev, status))
	if status != prev {
		appID := ac.app.ID
		if err := insertNotificationTx(ctx, ac.tx, ac.app.StudentID, "student", "payment_update", "Payment update",
			fmt.Sprintf("The payment status for %s is now: %s.", appID, status), &appID, ac.now); err != nil {
			return domain.Application{}, err
		}
	}
	if _, err := ac.commitNoReload(ctx, actor, []domain.HistoryEntry{e}, "Updated payment status", nil, nil, fmt.Sprintf("%s → %s", prev, status)); err != nil {
		return domain.Application{}, err
	}
	return s.LoadApplication(ctx, ac.app.ID)
}

func (s *Service) StudentReply(ctx context.Context, student domain.User, id, text string, files []SubmitFileInput) (domain.Application, error) {
	ac, err := s.beginAppAction(ctx, student, id, "", nil)
	if err != nil {
		return domain.Application{}, err
	}
	defer func() { _ = ac.tx.Rollback() }()

	if ac.app.StudentID != student.ID {
		return domain.Application{}, errResp(http.StatusForbidden, "forbidden", "This application does not belong to your account.")
	}
	if ac.app.Status == "rejected" || ac.app.Status == "completed" {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "application_closed", "This application is closed.")
	}
	msg, err := requireText(text, "Your reply", 1000)
	if err != nil {
		return domain.Application{}, err
	}

	settings, _ := s.GetSettings(ctx)
	maxFiles := settings.Files.MaxFiles
	if maxFiles < 1 {
		maxFiles = 10
	}
	if len(ac.app.Files)+len(files) > maxFiles {
		return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", fmt.Sprintf("An application can hold at most %d files.", maxFiles))
	}

	attIDs := make([]string, 0, len(files))
	for _, f := range files {
		var ownerID string
		var attached sql.NullString
		err := ac.tx.QueryRowContext(ctx, `SELECT uploaded_by, application_id FROM application_files WHERE id = ? FOR UPDATE`, f.ID).Scan(&ownerID, &attached)
		if errors.Is(err, sql.ErrNoRows) || ownerID != student.ID || attached.Valid {
			return domain.Application{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "One or more attached files are invalid.")
		}
		if err != nil {
			return domain.Application{}, err
		}
		if _, err := ac.tx.ExecContext(ctx, `UPDATE application_files SET application_id = ?, kind = ? WHERE id = ?`, ac.app.ID, strings.TrimSpace(f.Kind), f.ID); err != nil {
			return domain.Application{}, err
		}
		attIDs = append(attIDs, f.ID)
	}

	if _, err := ac.tx.ExecContext(ctx,
		`INSERT INTO application_messages (id, application_id, from_role, sender_id, sender_name, office_name, body, attachment_file_ids, created_at)
		 VALUES (?, ?, 'student', ?, ?, NULL, ?, ?, ?)`,
		makeID("m"), ac.app.ID, student.ID, student.Name, msg, mustJSON(attIDs), ac.now,
	); err != nil {
		return domain.Application{}, err
	}

	ac.app.Flags.StudentReplied = true
	prev := ac.app.Status
	var entries []domain.HistoryEntry
	if prev == "correction_requested" {
		resume := "department_review"
		if ac.app.ResumeStatus != nil && *ac.app.ResumeStatus != "" {
			resume = *ac.app.ResumeStatus
		}
		ac.app.Status = resume
		ac.app.ResumeStatus = nil

		attText := ""
		if len(attIDs) > 0 {
			plural := ""
			if len(attIDs) > 1 {
				plural = "s"
			}
			attText = fmt.Sprintf(" and attached %d file%s", len(attIDs), plural)
		}
		note := fmt.Sprintf("You replied to the office%s. The application is back in review.", attText)
		entries = append(entries, ac.makeHistory(student, "status", false, ac.app.Status, &prev, note, ""))
	}

	details := msg
	if len(attIDs) > 0 {
		plural := ""
		if len(attIDs) > 1 {
			plural = "s"
		}
		details += fmt.Sprintf(" (+%d file%s)", len(attIDs), plural)
	}

	nTitle := "Student message received"
	if prev == "correction_requested" {
		nTitle = "Correction reply received"
	}
	snippet := msg
	if len([]rune(snippet)) > 140 {
		snippet = string([]rune(snippet)[:140]) + "…"
	}
	if err := notifyStaffTx(ctx, ac.tx, ac.app.AssignedOfficerID, ac.app.AssignedTo, "student_reply", nTitle,
		fmt.Sprintf("%s (%s): %s", ac.app.ID, serviceDisplayName(ac.app.Items), snippet), ac.app.ID, nil, ac.now); err != nil {
		return domain.Application{}, err
	}

	if _, err := ac.commitNoReload(ctx, student, entries, "Student replied to office", &prev, &ac.app.Status, details); err != nil {
		return domain.Application{}, err
	}
	return s.GetOwnedApplication(ctx, student.ID, ac.app.ID)
}
