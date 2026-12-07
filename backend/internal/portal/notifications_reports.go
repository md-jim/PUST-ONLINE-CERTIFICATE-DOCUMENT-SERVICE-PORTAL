package portal

import (
	"context"
	"database/sql"
	"time"

	"pust-portal/backend/internal/domain"
	"pust-portal/backend/internal/permissions"
	"pust-portal/backend/internal/workflow"
)

func (s *Service) ListNotifications(ctx context.Context, recipientID, kind string) ([]domain.Notification, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT id, recipient_id, recipient_kind, type, title, message, application_id, read_at, created_at
		 FROM notifications WHERE recipient_id = ? AND recipient_kind = ?
		 ORDER BY created_at DESC`,
		recipientID, kind,
	)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()

	out := []domain.Notification{}
	for rows.Next() {
		var n domain.Notification
		var recID, recKind string
		var appID sql.NullString
		var readAt sql.NullTime
		var createdAt time.Time
		if err := rows.Scan(&n.ID, &recID, &recKind, &n.Type, &n.Title, &n.Message, &appID, &readAt, &createdAt); err != nil {
			return nil, err
		}
		if recKind == "student" {
			n.StudentID = &recID
		} else {
			n.StaffID = &recID
		}
		n.ApplicationID = nullStrPtr(appID)
		n.Read = readAt.Valid
		n.CreatedAt = createdAt.UTC().Format(time.RFC3339Nano)
		out = append(out, n)
	}
	return out, rows.Err()
}

func (s *Service) MarkNotificationRead(ctx context.Context, recipientID, kind, id string) error {
	_, err := s.db.ExecContext(ctx,
		`UPDATE notifications SET read_at = COALESCE(read_at, ?) WHERE id = ? AND recipient_id = ? AND recipient_kind = ?`,
		time.Now().UTC(), id, recipientID, kind,
	)
	return err
}

func (s *Service) MarkAllNotificationsRead(ctx context.Context, recipientID, kind string) error {
	_, err := s.db.ExecContext(ctx,
		`UPDATE notifications SET read_at = COALESCE(read_at, ?) WHERE recipient_id = ? AND recipient_kind = ? AND read_at IS NULL`,
		time.Now().UTC(), recipientID, kind,
	)
	return err
}

type AdminStats struct {
	Total       int `json:"total"`
	New         int `json:"new"`
	Pending     int `json:"pending"`
	UnderReview int `json:"underReview"`
	Correction  int `json:"correction"`
	Approved    int `json:"approved"`
	Completed   int `json:"completed"`
	Rejected    int `json:"rejected"`
}

type ChartRow struct {
	Key   string `json:"key,omitempty"`
	Label string `json:"label"`
	Value int    `json:"value"`
}

type PendingTask struct {
	N    int    `json:"n"`
	Text string `json:"text"`
	To   string `json:"to"`
}

type ReportsSummary struct {
	Stats              AdminStats        `json:"stats"`
	StatusDistribution []ChartRow        `json:"statusDistribution"`
	ByDepartment       []ChartRow        `json:"byDepartment"`
	ByDocumentType     []ChartRow        `json:"byDocumentType"`
	ByMonth            []ChartRow        `json:"byMonth"`
	CompletedVsPending []ChartRow        `json:"completedVsPending"`
	PendingTasks       []PendingTask     `json:"pendingTasks"`
	RecentActivities   []domain.AuditLog `json:"recentActivities"`
}

func (s *Service) ReportsSummary(ctx context.Context, user domain.User) (ReportsSummary, error) {
	apps, err := s.ListScopedApplications(ctx, user)
	if err != nil {
		return ReportsSummary{}, err
	}
	depts, err := s.ListDepartments(ctx)
	if err != nil {
		return ReportsSummary{}, err
	}

	isReview := func(st string) bool {
		return st == "department_review" || st == "office_review" || st == "final_approval"
	}

	var stats AdminStats
	stats.Total = len(apps)
	statusCounts := map[string]int{}
	deptCounts := map[string]int{}
	docCounts := map[string]int{}

	for _, a := range apps {
		statusCounts[a.Status]++
		deptCounts[a.Academic.DepartmentID]++
		for _, it := range a.Items {
			docCounts[it.ServiceName]++
		}
		switch {
		case a.Status == "submitted":
			stats.New++
		case isReview(a.Status) && (a.AssignedOfficerID == nil || *a.AssignedOfficerID == ""):
			stats.Pending++
		case isReview(a.Status) && a.AssignedOfficerID != nil && *a.AssignedOfficerID != "":
			stats.UnderReview++
		case a.Status == "correction_requested":
			stats.Correction++
		case a.Status == "approved" || a.Status == "ready_for_collection":
			stats.Approved++
		case a.Status == "completed":
			stats.Completed++
		case a.Status == "rejected":
			stats.Rejected++
		}
	}

	var dist []ChartRow
	for _, st := range []string{"submitted", "department_review", "office_review", "final_approval", "correction_requested", "approved", "rejected", "ready_for_collection", "completed"} {
		if c := statusCounts[st]; c > 0 {
			dist = append(dist, ChartRow{Key: st, Label: workflow.StatusLabelMap[st], Value: c})
		}
	}

	var byDept []ChartRow
	for _, d := range depts {
		if c := deptCounts[d.ID]; c > 0 {
			byDept = append(byDept, ChartRow{Label: d.Name, Value: c})
		}
	}

	var byDoc []ChartRow
	for label, val := range docCounts {
		byDoc = append(byDoc, ChartRow{Label: label, Value: val})
	}

	now := time.Now().UTC()
	byMonth := make([]ChartRow, 0, 6)
	for i := 5; i >= 0; i-- {
		m := time.Date(now.Year(), now.Month()-time.Month(i), 1, 0, 0, 0, 0, time.UTC)
		key := m.Format("2006-01")
		c := 0
		for _, a := range apps {
			if len(a.CreatedAt) >= 7 && a.CreatedAt[:7] == key {
				c++
			}
		}
		byMonth = append(byMonth, ChartRow{Key: key, Label: m.Format("Jan 06"), Value: c})
	}

	openCnt := 0
	for _, a := range apps {
		if a.Status != "completed" && a.Status != "rejected" {
			openCnt++
		}
	}
	cvp := []ChartRow{
		{Label: "Completed", Value: stats.Completed},
		{Label: "Pending (open)", Value: openCnt},
		{Label: "Rejected", Value: stats.Rejected},
	}

	tasks := []PendingTask{}
	addTask := func(n int, text, to string) {
		if n > 0 {
			tasks = append(tasks, PendingTask{N: n, Text: text, To: to})
		}
	}
	cnt := func(fn func(domain.Application) bool) int {
		n := 0
		for _, a := range apps {
			if fn(a) {
				n++
			}
		}
		return n
	}
	addTask(cnt(func(a domain.Application) bool { return a.Status == "submitted" && permissions.Can(user, a, "advance") }), "new applications waiting to be accepted", "/admin/applications/new")
	addTask(cnt(func(a domain.Application) bool { return a.Flags.StudentReplied }), "applications with a new student reply", "/admin/applications")
	addTask(cnt(func(a domain.Application) bool { return isReview(a.Status) && a.AssignedOfficerID == nil && permissions.Can(user, a, "assign") }), "applications in the queue with no officer assigned", "/admin/applications/pending")
	if user.Role == domain.RoleSuperAdmin {
		addTask(cnt(func(a domain.Application) bool { return a.Status == "final_approval" }), "applications awaiting final approval", "/admin/applications")
	}
	if user.Role != domain.RoleDepartmentOfficer {
		addTask(cnt(func(a domain.Application) bool { return a.Payment.Status == "pending" && permissions.Can(user, a, "payment") }), "payments still pending", "/admin/payments")
	}
	if user.Role == domain.RoleDepartmentOfficer {
		addTask(cnt(func(a domain.Application) bool { return permissions.Can(user, a, "deptApprove") }), "applications awaiting your department decision", "/admin/applications")
	}
	if user.Role == domain.RoleOfficeOfficer {
		addTask(cnt(func(a domain.Application) bool { return permissions.Can(user, a, "verifyDocuments") && (a.Verification.Documents == nil || !a.Verification.Documents.OK) }), "applications needing supporting-document verification", "/admin/applications")
		addTask(cnt(func(a domain.Application) bool { return a.Status == "ready_for_collection" && permissions.Can(user, a, "advance") }), "documents ready for collection hand-over", "/admin/applications")
	}
	addTask(cnt(func(a domain.Application) bool { return a.Status == "correction_requested" }), "applications waiting for a student correction", "/admin/applications")

	allLogs, err := s.ListAuditLogs(ctx, 100)
	if err != nil {
		return ReportsSummary{}, err
	}
	visibleIDs := map[string]bool{}
	for _, a := range apps {
		visibleIDs[a.ID] = true
	}
	recent := []domain.AuditLog{}
	for _, l := range allLogs {
		if user.Role == domain.RoleSuperAdmin || (l.ApplicationID != nil && visibleIDs[*l.ApplicationID]) {
			recent = append(recent, l)
			if len(recent) >= 6 {
				break
			}
		}
	}

	return ReportsSummary{
		Stats:              stats,
		StatusDistribution: dist,
		ByDepartment:       byDept,
		ByDocumentType:     byDoc,
		ByMonth:            byMonth,
		CompletedVsPending: cvp,
		PendingTasks:       tasks,
		RecentActivities:   recent,
	}, nil
}
