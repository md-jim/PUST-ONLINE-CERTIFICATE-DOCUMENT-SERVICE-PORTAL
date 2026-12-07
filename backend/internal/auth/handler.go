package auth

import (
	"encoding/json"
	"errors"
	"net/http"

	"pust-portal/backend/internal/httputil"
)

const RefreshCookieName = "pust_refresh_token"

// Handler exposes HTTP endpoints for authentication and student registration.
type Handler struct {
	svc        *Service
	production bool
}

// NewHandler creates an auth HTTP handler.
func NewHandler(svc *Service, appEnv string) *Handler {
	return &Handler{svc: svc, production: appEnv == "production"}
}

func (h *Handler) StudentLogin(w http.ResponseWriter, r *http.Request) {
	var in StudentLoginInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		httputil.WriteError(w, http.StatusBadRequest, "invalid_json", "Invalid request payload.", nil)
		return
	}
	pair, err := h.svc.LoginStudent(r.Context(), in, r.UserAgent(), r.RemoteAddr)
	if err != nil {
		writeErr(w, err)
		return
	}
	h.setRefreshCookie(w, pair.RefreshToken)
	httputil.WriteJSON(w, http.StatusOK, pair)
}

func (h *Handler) StaffLogin(w http.ResponseWriter, r *http.Request) {
	var in StaffLoginInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		httputil.WriteError(w, http.StatusBadRequest, "invalid_json", "Invalid request payload.", nil)
		return
	}
	pair, err := h.svc.LoginStaff(r.Context(), in, r.UserAgent(), r.RemoteAddr)
	if err != nil {
		writeErr(w, err)
		return
	}
	h.setRefreshCookie(w, pair.RefreshToken)
	httputil.WriteJSON(w, http.StatusOK, pair)
}

func (h *Handler) Refresh(w http.ResponseWriter, r *http.Request) {
	var refreshPlain string
	if c, err := r.Cookie(RefreshCookieName); err == nil {
		refreshPlain = c.Value
	}
	pair, err := h.svc.Refresh(r.Context(), refreshPlain, r.UserAgent(), r.RemoteAddr)
	if err != nil {
		h.clearRefreshCookie(w)
		writeErr(w, err)
		return
	}
	h.setRefreshCookie(w, pair.RefreshToken)
	httputil.WriteJSON(w, http.StatusOK, pair)
}

func (h *Handler) Logout(w http.ResponseWriter, r *http.Request) {
	if c, err := r.Cookie(RefreshCookieName); err == nil {
		_ = h.svc.Logout(r.Context(), c.Value)
	}
	h.clearRefreshCookie(w)
	httputil.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (h *Handler) RequestPasswordReset(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Roll         string `json:"roll"`
		Registration string `json:"registration"`
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		httputil.WriteError(w, http.StatusBadRequest, "invalid_json", "Invalid request payload.", nil)
		return
	}
	if err := h.svc.RequestPasswordReset(r.Context(), in.Roll, in.Registration); err != nil {
		writeErr(w, err)
		return
	}
	httputil.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (h *Handler) ConfirmPasswordReset(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Token       string `json:"token"`
		NewPassword string `json:"newPassword"`
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		httputil.WriteError(w, http.StatusBadRequest, "invalid_json", "Invalid request payload.", nil)
		return
	}
	if err := h.svc.ConfirmPasswordReset(r.Context(), in.Token, in.NewPassword); err != nil {
		writeErr(w, err)
		return
	}
	httputil.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (h *Handler) RegisterStudent(w http.ResponseWriter, r *http.Request) {
	var in RegisterInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		httputil.WriteError(w, http.StatusBadRequest, "invalid_json", "Invalid request payload.", nil)
		return
	}
	user, err := h.svc.RegisterStudent(r.Context(), in)
	if err != nil {
		writeErr(w, err)
		return
	}
	httputil.WriteJSON(w, http.StatusCreated, map[string]any{"user": user})
}

func (h *Handler) setRefreshCookie(w http.ResponseWriter, val string) {
	http.SetCookie(w, &http.Cookie{
		Name:     RefreshCookieName,
		Value:    val,
		Path:     "/api/v1/auth",
		HttpOnly: true,
		Secure:   h.production,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   int(RefreshTokenTTL.Seconds()),
	})
}

func (h *Handler) clearRefreshCookie(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{
		Name:     RefreshCookieName,
		Value:    "",
		Path:     "/api/v1/auth",
		HttpOnly: true,
		Secure:   h.production,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   -1,
	})
}

func writeErr(w http.ResponseWriter, err error) {
	var ae *AppError
	if errors.As(err, &ae) {
		httputil.WriteError(w, ae.Status, ae.Code, ae.Message, ae.Fields)
		return
	}
	httputil.WriteError(w, http.StatusInternalServerError, "internal_error", "Something went wrong.", nil)
}
