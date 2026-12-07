package main

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"

	"pust-portal/backend/internal/config"
)

type stubPinger struct {
	err error
}

func (s stubPinger) Ping(context.Context) error {
	return s.err
}

func testConfig() config.Config {
	return config.Config{
		AppEnv:          config.EnvTest,
		ServerPort:      8080,
		FrontendOrigins: []string{"http://localhost:5173"},
	}
}

func TestHealthEndpointOK(t *testing.T) {
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	h := newHandler(testConfig(), stubPinger{err: nil}, logger)

	req := httptest.NewRequest(http.MethodGet, "/api/v1/health", nil)
	req.Header.Set("Origin", "http://localhost:5173")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected status 200, got %d", rec.Code)
	}
	if ct := rec.Header().Get("Content-Type"); ct != "application/json; charset=utf-8" {
		t.Fatalf("unexpected Content-Type: %q", ct)
	}
	if rec.Header().Get("Access-Control-Allow-Origin") != "http://localhost:5173" {
		t.Fatalf("missing CORS header on health response")
	}

	var body healthResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("unmarshal health response: %v", err)
	}
	if body.Status != "ok" || !body.Backend.Available || !body.Database.Connected || body.Database.Status != "up" || body.Database.Driver != "mysql" {
		t.Fatalf("unexpected health body: %+v", body)
	}
}

func TestHealthEndpointDatabaseUnavailable(t *testing.T) {
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	h := newHandler(testConfig(), stubPinger{err: errors.New("connection refused")}, logger)

	req := httptest.NewRequest(http.MethodGet, "/api/v1/health", nil)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("expected status 503, got %d", rec.Code)
	}

	var body healthResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("unmarshal health response: %v", err)
	}
	if body.Status != "degraded" || !body.Backend.Available || body.Database.Connected || body.Database.Status != "down" {
		t.Fatalf("unexpected degraded health body: %+v", body)
	}
	if body.Database.Error == "" {
		t.Fatal("expected non-empty database error note in degraded response")
	}
}
