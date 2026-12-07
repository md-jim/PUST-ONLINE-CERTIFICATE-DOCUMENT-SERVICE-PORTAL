package main

import (
	"context"
	"database/sql"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"pust-portal/backend/internal/auth"
	"pust-portal/backend/internal/config"
	"pust-portal/backend/internal/database"
	"pust-portal/backend/internal/files"
	"pust-portal/backend/internal/httputil"
	"pust-portal/backend/internal/middleware"
	"pust-portal/backend/internal/portal"
)

type backendHealth struct {
	Available bool `json:"available"`
}

type databaseHealth struct {
	Driver    string `json:"driver"`
	Status    string `json:"status"`
	Connected bool   `json:"connected"`
	Error     string `json:"error,omitempty"`
}

type healthResponse struct {
	Status      string         `json:"status"`
	Service     string         `json:"service"`
	Environment string         `json:"environment"`
	Backend     backendHealth  `json:"backend"`
	Database    databaseHealth `json:"database"`
	Timestamp   string         `json:"timestamp"`
}

// newHandler constructs the complete HTTP router for tests and production.
func newHandler(cfg config.Config, pinger database.Pinger, logger *slog.Logger) http.Handler {
	var sqlDB *sql.DB
	if db, ok := pinger.(*database.DB); ok && db != nil {
		sqlDB = db.SQL()
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/v1/health", healthHandler(cfg, pinger, logger))

	if sqlDB != nil {
		jwtSecret := auth.EffectiveSecret(cfg.JWTSecret, cfg.AppEnv)
		authSvc := auth.NewService(sqlDB, jwtSecret)
		authH := auth.NewHandler(authSvc, cfg.AppEnv)
		portalSvc := portal.NewService(sqlDB)

		fileSvc, err := files.NewService(sqlDB, cfg.UploadDir)
		if err != nil {
			logger.Error("failed to initialize file storage dir", "error", err)
		}

		requireAuth := middleware.RequireAuth(jwtSecret, authSvc.LoadActiveUser)
		authRL := middleware.RateLimit(20, time.Minute)
		publicRL := middleware.RateLimit(60, time.Minute)

		// Auth & Registration
		mux.Handle("POST /api/v1/auth/student/login", authRL(http.HandlerFunc(authH.StudentLogin)))
		mux.Handle("POST /api/v1/auth/staff/login", authRL(http.HandlerFunc(authH.StaffLogin)))
		mux.HandleFunc("POST /api/v1/auth/refresh", authH.Refresh)
		mux.HandleFunc("POST /api/v1/auth/logout", authH.Logout)
		mux.Handle("POST /api/v1/auth/password-reset", authRL(http.HandlerFunc(authH.RequestPasswordReset)))
		mux.Handle("POST /api/v1/auth/password-reset/confirm", authRL(http.HandlerFunc(authH.ConfirmPasswordReset)))
		mux.Handle("POST /api/v1/students/register", authRL(http.HandlerFunc(authH.RegisterStudent)))
		mux.Handle("GET /api/v1/auth/me", requireAuth(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			u, _ := middleware.UserFromContext(r.Context())
			httputil.WriteJSON(w, http.StatusOK, map[string]any{"user": u})
		})))

		// Files
		if fileSvc != nil {
			mux.Handle("POST /api/v1/files", requireAuth(http.HandlerFunc(fileSvc.Upload)))
			mux.Handle("GET /api/v1/files/{id}", requireAuth(http.HandlerFunc(fileSvc.Download)))
		}

		// Portal public, student, staff, and super-admin routes
		portal.RegisterRoutes(mux, portalSvc, cfg.AppEnv, requireAuth, publicRL)
	}

	return middleware.Chain(
		mux,
		middleware.Recover(logger),
		middleware.SecurityHeaders(),
		middleware.CORS(cfg.FrontendOrigins),
		middleware.RequestLogger(logger),
	)
}

func healthHandler(cfg config.Config, pinger database.Pinger, logger *slog.Logger) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()

		resp := healthResponse{
			Status:      "ok",
			Service:     "pust-portal-backend",
			Environment: cfg.AppEnv,
			Backend:     backendHealth{Available: true},
			Database: databaseHealth{
				Driver:    "mysql",
				Status:    "up",
				Connected: true,
			},
			Timestamp: time.Now().UTC().Format(time.RFC3339),
		}

		if pinger == nil {
			resp.Status = "degraded"
			resp.Database.Status = "down"
			resp.Database.Connected = false
			resp.Database.Error = "database not configured"
			httputil.WriteJSON(w, http.StatusServiceUnavailable, resp)
			return
		}

		if err := pinger.Ping(ctx); err != nil {
			logger.Warn("health check database ping failed", "error", err)
			resp.Status = "degraded"
			resp.Database.Status = "down"
			resp.Database.Connected = false
			resp.Database.Error = "database unavailable"
			httputil.WriteJSON(w, http.StatusServiceUnavailable, resp)
			return
		}

		httputil.WriteJSON(w, http.StatusOK, resp)
	}
}

func newHTTPServer(cfg config.Config, handler http.Handler) *http.Server {
	return &http.Server{
		Addr:              cfg.Addr(),
		Handler:           handler,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}
}

func run(ctx context.Context, logger *slog.Logger) error {
	cfg, err := config.Load()
	if err != nil {
		return err
	}

	db, err := database.Open(cfg.MySQLDSN, database.PoolConfig{
		MaxOpenConns:    cfg.DBMaxOpenConns,
		MaxIdleConns:    cfg.DBMaxIdleConns,
		ConnMaxLifetime: cfg.DBConnMaxLifetime,
		ConnMaxIdleTime: cfg.DBConnMaxIdleTime,
	})
	if err != nil {
		return err
	}
	defer func() {
		if closeErr := db.Close(); closeErr != nil {
			logger.Error("failed to close mysql connection pool", "error", closeErr)
		} else {
			logger.Info("mysql connection pool closed")
		}
	}()

	pingCtx, pingCancel := context.WithTimeout(ctx, 3*time.Second)
	if err := db.Ping(pingCtx); err != nil {
		logger.Warn("initial mysql ping failed; server starting in degraded state", "error", err)
	} else {
		logger.Info("mysql connection verified")
	}
	pingCancel()

	srv := newHTTPServer(cfg, newHandler(cfg, db, logger))

	errCh := make(chan error, 1)
	go func() {
		logger.Info("starting http server", "addr", cfg.Addr(), "env", cfg.AppEnv)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			errCh <- err
		}
		close(errCh)
	}()

	select {
	case err := <-errCh:
		return err
	case <-ctx.Done():
		logger.Info("shutdown signal received")
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		if err := srv.Shutdown(shutdownCtx); err != nil {
			return err
		}
		logger.Info("http server stopped gracefully")
		return nil
	}
}

func main() {
	logger := slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	if err := run(ctx, logger); err != nil {
		logger.Error("server exited with error", "error", err)
		os.Exit(1)
	}
}
