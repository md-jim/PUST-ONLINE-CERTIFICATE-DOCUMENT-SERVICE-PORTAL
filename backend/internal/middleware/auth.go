package middleware

import (
	"context"
	"net/http"
	"strings"

	"pust-portal/backend/internal/auth"
	"pust-portal/backend/internal/domain"
	"pust-portal/backend/internal/httputil"
)

type ctxKey string

const userCtxKey ctxKey = "auth_user"

// UserLoader fetches the latest active user record from storage by ID.
type UserLoader func(ctx context.Context, userID string) (domain.User, error)

// UserFromContext retrieves the authenticated user attached by RequireAuth.
func UserFromContext(ctx context.Context) (domain.User, bool) {
	u, ok := ctx.Value(userCtxKey).(domain.User)
	return u, ok
}

// WithUser returns a copy of ctx with u attached (useful in tests).
func WithUser(ctx context.Context, u domain.User) context.Context {
	return context.WithValue(ctx, userCtxKey, u)
}

// RequireAuth validates the Bearer JWT and ensures the user is active in MySQL.
func RequireAuth(jwtSecret string, loadUser UserLoader) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			raw := strings.TrimSpace(r.Header.Get("Authorization"))
			token := ""
			if len(raw) > 7 && strings.EqualFold(raw[:7], "Bearer ") {
				token = strings.TrimSpace(raw[7:])
			}
			if token == "" {
				httputil.WriteError(w, http.StatusUnauthorized, "unauthorized", "Authentication required.", nil)
				return
			}
			claims, err := auth.ParseAccessToken(jwtSecret, token)
			if err != nil {
				httputil.WriteError(w, http.StatusUnauthorized, "invalid_token", "Invalid or expired session.", nil)
				return
			}
			u, err := loadUser(r.Context(), claims.Subject)
			if err != nil {
				httputil.WriteError(w, http.StatusUnauthorized, "session_invalid", "Session is no longer active.", nil)
				return
			}
			next.ServeHTTP(w, r.WithContext(WithUser(r.Context(), u)))
		})
	}
}

// RequireRoles restricts access to users whose role is in allowedRoles.
func RequireRoles(allowedRoles ...string) func(http.Handler) http.Handler {
	allowed := make(map[string]struct{}, len(allowedRoles))
	for _, r := range allowedRoles {
		allowed[r] = struct{}{}
	}
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			u, ok := UserFromContext(r.Context())
			if !ok {
				httputil.WriteError(w, http.StatusUnauthorized, "unauthorized", "Authentication required.", nil)
				return
			}
			if _, ok := allowed[u.Role]; !ok {
				httputil.WriteError(w, http.StatusForbidden, "forbidden", "You do not have permission to perform this action.", nil)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}
