package portal

import (
	"encoding/json"
	"net/http"

	"pust-portal/backend/internal/domain"
	"pust-portal/backend/internal/httputil"
	"pust-portal/backend/internal/middleware"
	"pust-portal/backend/internal/seed"
	"pust-portal/backend/internal/workflow"
)

// RegisterRoutes mounts all public, student, staff, and super-admin routes onto mux.
func RegisterRoutes(
	mux *http.ServeMux,
	svc *Service,
	appEnv string,
	requireAuth func(http.Handler) http.Handler,
	publicRL func(http.Handler) http.Handler,
) {
	superOnly := func(h http.HandlerFunc) http.Handler {
		return requireAuth(middleware.RequireRoles(domain.RoleSuperAdmin)(h))
	}
	staffOnly := func(h http.HandlerFunc) http.Handler {
		return requireAuth(middleware.RequireRoles(domain.RoleSuperAdmin, domain.RoleDepartmentOfficer, domain.RoleOfficeOfficer)(h))
	}
	studentOnly := func(h http.HandlerFunc) http.Handler {
		return requireAuth(middleware.RequireRoles(domain.RoleStudent)(h))
	}
	studentOrDept := func(h http.HandlerFunc) http.Handler {
		return requireAuth(middleware.RequireRoles(domain.RoleSuperAdmin, domain.RoleDepartmentOfficer)(h))
	}

	// ---- Public ----
	mux.HandleFunc("GET /api/v1/faculties", func(w http.ResponseWriter, r *http.Request) {
		list, err := svc.ListFaculties(r.Context())
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"items": list})
	})
	mux.HandleFunc("GET /api/v1/departments", func(w http.ResponseWriter, r *http.Request) {
		list, err := svc.ListDepartments(r.Context())
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"items": list})
	})
	mux.HandleFunc("GET /api/v1/offices", func(w http.ResponseWriter, r *http.Request) {
		list, err := svc.ListOffices(r.Context())
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"items": list})
	})
	mux.HandleFunc("GET /api/v1/services", func(w http.ResponseWriter, r *http.Request) {
		list, err := svc.ListServices(r.Context(), true)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"items": list})
	})
	mux.HandleFunc("GET /api/v1/services/{slug}", func(w http.ResponseWriter, r *http.Request) {
		item, err := svc.GetService(r.Context(), r.PathValue("slug"))
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, item)
	})
	mux.HandleFunc("GET /api/v1/notices", func(w http.ResponseWriter, r *http.Request) {
		list, err := svc.ListNotices(r.Context(), true)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"items": list})
	})
	mux.HandleFunc("GET /api/v1/settings/public", func(w http.ResponseWriter, r *http.Request) {
		st, err := svc.GetSettings(r.Context())
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, st)
	})
	mux.Handle("POST /api/v1/contact-messages", publicRL(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var in ContactMessageInput
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		id, err := svc.SubmitContactMessage(r.Context(), in)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusCreated, map[string]string{"id": id})
	})))
	mux.Handle("GET /api/v1/public/track", publicRL(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		res, err := svc.PublicTrack(r.Context(), r.URL.Query().Get("applicationId"), r.URL.Query().Get("studentId"))
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, res)
	})))
	mux.Handle("GET /api/v1/public/verify/{id}", publicRL(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		res, err := svc.PublicVerify(r.Context(), r.PathValue("id"))
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, res)
	})))

	// ---- Student ----
	mux.Handle("GET /api/v1/me/profile", studentOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		prof, err := svc.GetStudentProfile(r.Context(), u.ID, u)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, prof)
	}))
	mux.Handle("PATCH /api/v1/me/profile", studentOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Email  string `json:"email"`
			Mobile string `json:"mobile"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		updated, err := svc.UpdateStudentContact(r.Context(), u.ID, in.Email, in.Mobile)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"user": updated})
	}))
	mux.Handle("GET /api/v1/me/draft", studentOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		d, err := svc.GetDraft(r.Context(), u.ID)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"draft": d})
	}))
	mux.Handle("PUT /api/v1/me/draft", studentOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Values map[string]any `json:"values"`
			Step   int            `json:"step"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		updatedAt, err := svc.SaveDraft(r.Context(), u.ID, in.Step, in.Values)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]string{"updatedAt": updatedAt})
	}))
	mux.Handle("DELETE /api/v1/me/draft", studentOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		if err := svc.DeleteDraft(r.Context(), u.ID); err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
	}))
	mux.Handle("GET /api/v1/me/applications", studentOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		items, err := svc.ListStudentApplications(r.Context(), u.ID)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"items": items})
	}))
	mux.Handle("POST /api/v1/applications", studentOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in CreateApplicationInput
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.CreateApplication(r.Context(), u, in)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusCreated, app)
	}))
	mux.Handle("GET /api/v1/me/applications/{id}", studentOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		app, err := svc.GetOwnedApplication(r.Context(), u.ID, r.PathValue("id"))
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("POST /api/v1/me/applications/{id}/replies", studentOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Text  string            `json:"text"`
			Files []SubmitFileInput `json:"files"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.StudentReply(r.Context(), u, r.PathValue("id"), in.Text, in.Files)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("GET /api/v1/me/notifications", studentOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		items, err := svc.ListNotifications(r.Context(), u.ID, "student")
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"items": items})
	}))
	mux.Handle("POST /api/v1/me/notifications/{id}/read", studentOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		if err := svc.MarkNotificationRead(r.Context(), u.ID, "student", r.PathValue("id")); err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
	}))
	mux.Handle("POST /api/v1/me/notifications/read-all", studentOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		if err := svc.MarkAllNotificationsRead(r.Context(), u.ID, "student"); err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
	}))

	// ---- Staff Applications & Workflow Actions ----
	mux.Handle("GET /api/v1/admin/applications", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		items, err := svc.ListScopedApplications(r.Context(), u)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"items": items})
	}))
	mux.Handle("GET /api/v1/admin/applications/{id}", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		app, err := svc.GetStaffApplication(r.Context(), u, r.PathValue("id"))
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("POST /api/v1/admin/applications/{id}/advance", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Note           string `json:"note"`
			CollectionNote string `json:"collectionNote"`
			CollectedBy    string `json:"collectedBy"`
			Version        *int   `json:"version"`
		}
		if err := decodeOptionalJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.Advance(r.Context(), u, r.PathValue("id"), in.Note, in.CollectionNote, in.CollectedBy, in.Version)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("POST /api/v1/admin/applications/{id}/department-approve", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Note    string `json:"note"`
			Version *int   `json:"version"`
		}
		if err := decodeOptionalJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.DeptApprove(r.Context(), u, r.PathValue("id"), in.Note, in.Version)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("POST /api/v1/admin/applications/{id}/recommend", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Decision string `json:"decision"`
			Note     string `json:"note"`
			Version  *int   `json:"version"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.Recommend(r.Context(), u, r.PathValue("id"), in.Decision, in.Note, in.Version)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("POST /api/v1/admin/applications/{id}/verify-academic", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Note    string `json:"note"`
			Version *int   `json:"version"`
		}
		if err := decodeOptionalJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.VerifyAcademic(r.Context(), u, r.PathValue("id"), in.Note, in.Version)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("POST /api/v1/admin/applications/{id}/verify-clearance", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Result  string `json:"result"`
			Note    string `json:"note"`
			Version *int   `json:"version"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.VerifyClearance(r.Context(), u, r.PathValue("id"), in.Result, in.Note, in.Version)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("POST /api/v1/admin/applications/{id}/verify-documents", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Result  string `json:"result"`
			Note    string `json:"note"`
			Version *int   `json:"version"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.VerifyDocuments(r.Context(), u, r.PathValue("id"), in.Result, in.Note, in.Version)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("POST /api/v1/admin/applications/{id}/approve", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Note    string `json:"note"`
			Version *int   `json:"version"`
		}
		if err := decodeOptionalJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.Approve(r.Context(), u, r.PathValue("id"), in.Note, in.Version)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("POST /api/v1/admin/applications/{id}/reject", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Reason  string `json:"reason"`
			Version *int   `json:"version"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.Reject(r.Context(), u, r.PathValue("id"), in.Reason, in.Version)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("POST /api/v1/admin/applications/{id}/request-correction", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Message string `json:"message"`
			Version *int   `json:"version"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.RequestCorrection(r.Context(), u, r.PathValue("id"), in.Message, in.Version)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("POST /api/v1/admin/applications/{id}/ack-reply", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Version *int `json:"version"`
		}
		_ = decodeOptionalJSON(r, &in)
		app, err := svc.AckReply(r.Context(), u, r.PathValue("id"), in.Version)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("POST /api/v1/admin/applications/{id}/assign", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			OfficerID string `json:"officerId"`
			Version   *int   `json:"version"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.Assign(r.Context(), u, r.PathValue("id"), in.OfficerID, in.Version)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("POST /api/v1/admin/applications/{id}/forward", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Target  string `json:"target"`
			Note    string `json:"note"`
			Version *int   `json:"version"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.Forward(r.Context(), u, r.PathValue("id"), in.Target, in.Note, in.Version)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("POST /api/v1/admin/applications/{id}/messages", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Text    string `json:"text"`
			Version *int   `json:"version"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.MessageStudent(r.Context(), u, r.PathValue("id"), in.Text, in.Version)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("POST /api/v1/admin/applications/{id}/remarks", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Text    string `json:"text"`
			Version *int   `json:"version"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.AddRemark(r.Context(), u, r.PathValue("id"), in.Text, in.Version)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("POST /api/v1/admin/applications/{id}/progress", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Note    string `json:"note"`
			Version *int   `json:"version"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.PostProgress(r.Context(), u, r.PathValue("id"), in.Note, in.Version)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("POST /api/v1/admin/applications/{id}/processing", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Status  string `json:"status"`
			Note    string `json:"note"`
			Version *int   `json:"version"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.SetProcessing(r.Context(), u, r.PathValue("id"), in.Status, in.Note, in.Version)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("PUT /api/v1/admin/applications/{id}/collection", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Instructions string `json:"instructions"`
			Version      *int   `json:"version"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.SetCollection(r.Context(), u, r.PathValue("id"), in.Instructions, in.Version)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("PUT /api/v1/admin/applications/{id}/payment", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Status        string `json:"status"`
			Method        string `json:"method"`
			TransactionID string `json:"transactionId"`
			Version       *int   `json:"version"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.SetPayment(r.Context(), u, r.PathValue("id"), in.Status, in.Method, in.TransactionID, in.Version)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))
	mux.Handle("POST /api/v1/admin/applications/{id}/status", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Status  string `json:"status"`
			Note    string `json:"note"`
			Version *int   `json:"version"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		app, err := svc.UpdateStatus(r.Context(), u, r.PathValue("id"), in.Status, in.Note, in.Version)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, app)
	}))

	// ---- Staff Notifications & Reports ----
	mux.Handle("GET /api/v1/admin/notifications", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		items, err := svc.ListNotifications(r.Context(), u.ID, "staff")
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"items": items})
	}))
	mux.Handle("POST /api/v1/admin/notifications/{id}/read", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		if err := svc.MarkNotificationRead(r.Context(), u.ID, "staff", r.PathValue("id")); err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
	}))
	mux.Handle("POST /api/v1/admin/notifications/read-all", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		if err := svc.MarkAllNotificationsRead(r.Context(), u.ID, "staff"); err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
	}))
	mux.Handle("GET /api/v1/admin/officers/eligible", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		uType := r.URL.Query().Get("unitType")
		uID := r.URL.Query().Get("unitId")
		items, err := svc.EligibleOfficers(r.Context(), uType, uID)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"items": items})
	}))
	mux.Handle("GET /api/v1/admin/officers", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		items, err := svc.ListOfficers(r.Context())
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"items": items})
	}))
	mux.Handle("GET /api/v1/admin/reports/summary", staffOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		rep, err := svc.ReportsSummary(r.Context(), u)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, rep)
	}))

	// ---- Students (Super Admin + Dept Officer read) ----
	mux.Handle("GET /api/v1/admin/students", studentOrDept(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		items, err := svc.ListStudents(r.Context(), u)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"items": items})
	}))
	mux.Handle("GET /api/v1/admin/students/{id}", studentOrDept(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		prof, err := svc.GetStudentProfile(r.Context(), r.PathValue("id"), u)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, prof)
	}))
	mux.Handle("POST /api/v1/admin/students", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in SaveStudentInput
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		in.ID = ""
		res, err := svc.SaveStudent(r.Context(), in, u)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusCreated, res)
	}))
	mux.Handle("PUT /api/v1/admin/students/{id}", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in SaveStudentInput
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		in.ID = r.PathValue("id")
		res, err := svc.SaveStudent(r.Context(), in, u)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, res)
	}))
	mux.Handle("POST /api/v1/admin/students/{id}/activate", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		if err := svc.SetStudentActive(r.Context(), r.PathValue("id"), true, u); err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
	}))
	mux.Handle("POST /api/v1/admin/students/{id}/deactivate", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		if err := svc.SetStudentActive(r.Context(), r.PathValue("id"), false, u); err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
	}))

	// ---- Super Admin Management ----
	mux.Handle("POST /api/v1/admin/departments", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Name      string `json:"name"`
			FacultyID string `json:"facultyId"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		res, err := svc.SaveDepartment(r.Context(), "", in.Name, in.FacultyID, u)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusCreated, res)
	}))
	mux.Handle("PUT /api/v1/admin/departments/{id}", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Name      string `json:"name"`
			FacultyID string `json:"facultyId"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		res, err := svc.SaveDepartment(r.Context(), r.PathValue("id"), in.Name, in.FacultyID, u)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, res)
	}))
	mux.Handle("POST /api/v1/admin/offices", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Name string `json:"name"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		res, err := svc.SaveOffice(r.Context(), "", in.Name, u)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusCreated, res)
	}))
	mux.Handle("PUT /api/v1/admin/offices/{id}", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Name string `json:"name"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		res, err := svc.SaveOffice(r.Context(), r.PathValue("id"), in.Name, u)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, res)
	}))
	mux.Handle("POST /api/v1/admin/officers", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in SaveOfficerInput
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		in.ID = ""
		res, err := svc.SaveOfficer(r.Context(), in, u)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusCreated, res)
	}))
	mux.Handle("PUT /api/v1/admin/officers/{id}", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in SaveOfficerInput
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		in.ID = r.PathValue("id")
		res, err := svc.SaveOfficer(r.Context(), in, u)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, res)
	}))
	mux.Handle("POST /api/v1/admin/officers/{id}/activate", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		if err := svc.SetOfficerActive(r.Context(), r.PathValue("id"), true, u); err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
	}))
	mux.Handle("POST /api/v1/admin/officers/{id}/deactivate", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		if err := svc.SetOfficerActive(r.Context(), r.PathValue("id"), false, u); err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
	}))
	mux.Handle("GET /api/v1/admin/services", superOnly(func(w http.ResponseWriter, r *http.Request) {
		items, err := svc.ListServices(r.Context(), false)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"items": items})
	}))
	mux.Handle("POST /api/v1/admin/services", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in SaveServiceInput
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		in.Slug = ""
		res, err := svc.SaveService(r.Context(), in, u)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusCreated, res)
	}))
	mux.Handle("PUT /api/v1/admin/services/{slug}", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in SaveServiceInput
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		in.Slug = r.PathValue("slug")
		res, err := svc.SaveService(r.Context(), in, u)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, res)
	}))
	mux.Handle("DELETE /api/v1/admin/services/{slug}", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		if err := svc.DeleteService(r.Context(), r.PathValue("slug"), u); err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
	}))
	mux.Handle("POST /api/v1/admin/services/{slug}/activate", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		if err := svc.SetServiceActive(r.Context(), r.PathValue("slug"), true, u); err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
	}))
	mux.Handle("POST /api/v1/admin/services/{slug}/deactivate", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		if err := svc.SetServiceActive(r.Context(), r.PathValue("slug"), false, u); err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
	}))
	mux.Handle("GET /api/v1/admin/workflows", superOnly(func(w http.ResponseWriter, r *http.Request) {
		wfs, err := svc.ListWorkflows(r.Context())
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"workflows": wfs})
	}))
	mux.Handle("GET /api/v1/admin/workflows/{slug}", superOnly(func(w http.ResponseWriter, r *http.Request) {
		stages, err := svc.GetWorkflow(r.Context(), r.PathValue("slug"))
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"stages": stages})
	}))
	mux.Handle("PUT /api/v1/admin/workflows/{slug}", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in struct {
			Stages []workflow.StageSpec `json:"stages"`
		}
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		stages, err := svc.SaveWorkflow(r.Context(), r.PathValue("slug"), in.Stages, u)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"stages": stages})
	}))
	mux.Handle("GET /api/v1/admin/notices", superOnly(func(w http.ResponseWriter, r *http.Request) {
		items, err := svc.ListNotices(r.Context(), false)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"items": items})
	}))
	mux.Handle("POST /api/v1/admin/notices", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in SaveNoticeInput
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		in.ID = ""
		res, err := svc.SaveNotice(r.Context(), in, u)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusCreated, res)
	}))
	mux.Handle("PUT /api/v1/admin/notices/{id}", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in SaveNoticeInput
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		in.ID = r.PathValue("id")
		res, err := svc.SaveNotice(r.Context(), in, u)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, res)
	}))
	mux.Handle("DELETE /api/v1/admin/notices/{id}", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		if err := svc.DeleteNotice(r.Context(), r.PathValue("id"), u); err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
	}))
	mux.Handle("POST /api/v1/admin/notices/{id}/publish", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		if err := svc.SetNoticePublished(r.Context(), r.PathValue("id"), true, u); err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
	}))
	mux.Handle("POST /api/v1/admin/notices/{id}/unpublish", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		if err := svc.SetNoticePublished(r.Context(), r.PathValue("id"), false, u); err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
	}))
	mux.Handle("GET /api/v1/admin/settings", superOnly(func(w http.ResponseWriter, r *http.Request) {
		st, err := svc.GetSettings(r.Context())
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, st)
	}))
	mux.Handle("PUT /api/v1/admin/settings", superOnly(func(w http.ResponseWriter, r *http.Request) {
		u, _ := middleware.UserFromContext(r.Context())
		var in domain.PortalSettings
		if err := decodeJSON(r, &in); err != nil {
			writeErr(w, err)
			return
		}
		res, err := svc.SaveSettings(r.Context(), in, u)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, res)
	}))
	mux.Handle("GET /api/v1/admin/audit-logs", superOnly(func(w http.ResponseWriter, r *http.Request) {
		items, err := svc.ListAuditLogs(r.Context(), 500)
		if err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]any{"items": items})
	}))
	mux.Handle("POST /api/v1/admin/reset-demo", superOnly(func(w http.ResponseWriter, r *http.Request) {
		if appEnv == "production" {
			httputil.WriteError(w, http.StatusForbidden, "forbidden", "Demo reset is disabled in production.", nil)
			return
		}
		if _, err := seed.Run(r.Context(), svc.db, true); err != nil {
			writeErr(w, err)
			return
		}
		httputil.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
	}))
}

func decodeJSON(r *http.Request, dst any) error {
	if err := json.NewDecoder(r.Body).Decode(dst); err != nil {
		return errResp(http.StatusBadRequest, "invalid_json", "Invalid request payload.")
	}
	return nil
}

func decodeOptionalJSON(r *http.Request, dst any) error {
	if r.Body == nil || r.ContentLength == 0 {
		return nil
	}
	err := json.NewDecoder(r.Body).Decode(dst)
	if err != nil && err.Error() != "EOF" {
		return errResp(http.StatusBadRequest, "invalid_json", "Invalid request payload.")
	}
	return nil
}
