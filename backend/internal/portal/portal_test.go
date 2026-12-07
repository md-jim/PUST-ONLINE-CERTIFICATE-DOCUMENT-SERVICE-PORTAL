package portal

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"pust-portal/backend/internal/domain"
	"pust-portal/backend/internal/middleware"
)

func TestMaskHolderNameAndServiceLabels(t *testing.T) {
	if got := maskHolderName("Demo Student One"); got != "D••• S••• O•••" {
		t.Fatalf("unexpected masked name: %q", got)
	}
	if got := maskHolderName("রহিম উদ্দিন"); got != "র••• উ•••" {
		t.Fatalf("unexpected masked Bangla name: %q", got)
	}

	items := []domain.ApplicationItem{
		{ServiceName: "Academic Transcript", Quantity: 2},
		{ServiceName: "Marksheet", Quantity: 1},
		{ServiceName: "Testimonial", Quantity: 1},
	}
	if got := serviceDisplayName(items); got != "Academic Transcript ×2 +2 more" {
		t.Fatalf("unexpected serviceDisplayName: %q", got)
	}
	if got := serviceNamesJoined(items); got != "Academic Transcript, Marksheet, Testimonial" {
		t.Fatalf("unexpected serviceNamesJoined: %q", got)
	}
}

func TestRouteRBACEnforcement(t *testing.T) {
	mux := http.NewServeMux()
	svc := NewService(nil)

	// Simulate authenticated user injected via header for route-guard testing
	fakeAuth := func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			role := r.Header.Get("X-Test-Role")
			if role == "" {
				w.WriteHeader(http.StatusUnauthorized)
				return
			}
			u := domain.User{ID: "u-test", Role: role, Name: "Test"}
			next.ServeHTTP(w, r.WithContext(middleware.WithUser(r.Context(), u)))
		})
	}
	noopRL := func(next http.Handler) http.Handler { return next }

	RegisterRoutes(mux, svc, "test", fakeAuth, noopRL)

	// Student blocked from admin endpoints
	req := httptest.NewRequest(http.MethodGet, "/api/v1/admin/audit-logs", nil)
	req.Header.Set("X-Test-Role", domain.RoleStudent)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for student on admin/audit-logs, got %d", rec.Code)
	}

	// Department officer blocked from Super Admin settings
	req = httptest.NewRequest(http.MethodPut, "/api/v1/admin/settings", nil)
	req.Header.Set("X-Test-Role", domain.RoleDepartmentOfficer)
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for dept officer on admin/settings, got %d", rec.Code)
	}

	// Office officer blocked from student management
	req = httptest.NewRequest(http.MethodGet, "/api/v1/admin/students", nil)
	req.Header.Set("X-Test-Role", domain.RoleOfficeOfficer)
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for office officer on admin/students, got %d", rec.Code)
	}

	// Unauthenticated blocked from /me/applications
	req = httptest.NewRequest(http.MethodGet, "/api/v1/me/applications", nil)
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for unauthenticated /me/applications, got %d", rec.Code)
	}

	// Staff blocked from student-only /me/applications
	req = httptest.NewRequest(http.MethodGet, "/api/v1/me/applications", nil)
	req.Header.Set("X-Test-Role", domain.RoleSuperAdmin)
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for super_admin on student-only /me/applications, got %d", rec.Code)
	}
}
