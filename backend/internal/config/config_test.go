package config

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

func mapLookup(vals map[string]string) func(string) (string, bool) {
	return func(k string) (string, bool) {
		v, ok := vals[k]
		return v, ok
	}
}

func TestLoadFromLookupDefaultsAndValues(t *testing.T) {
	cfg, err := LoadFromLookup(mapLookup(map[string]string{
		"MYSQL_DSN": "pust_user:secret@tcp(127.0.0.1:3306)/pust_portal?parseTime=true",
	}))
	if err != nil {
		t.Fatalf("expected valid config, got error: %v", err)
	}
	if cfg.AppEnv != EnvDevelopment {
		t.Fatalf("expected AppEnv=development, got %q", cfg.AppEnv)
	}
	if cfg.ServerPort != 8080 || cfg.Addr() != ":8080" {
		t.Fatalf("unexpected port/addr: %d / %s", cfg.ServerPort, cfg.Addr())
	}
	if len(cfg.FrontendOrigins) != 1 || cfg.FrontendOrigins[0] != "http://localhost:5173" {
		t.Fatalf("unexpected default origins: %#v", cfg.FrontendOrigins)
	}
	if cfg.UploadDir != "./uploads" {
		t.Fatalf("unexpected UploadDir: %q", cfg.UploadDir)
	}
	if cfg.DBMaxOpenConns != 25 || cfg.DBMaxIdleConns != 10 || cfg.DBConnMaxLifetime != 30*time.Minute || cfg.DBConnMaxIdleTime != 5*time.Minute {
		t.Fatalf("unexpected pool defaults: %+v", cfg)
	}
}

func TestLoadFromLookupCustomValues(t *testing.T) {
	cfg, err := LoadFromLookup(mapLookup(map[string]string{
		"APP_ENV":               "production",
		"SERVER_PORT":           "9090",
		"MYSQL_DSN":             "user:pass@tcp(localhost:3306)/pust_portal?parseTime=true",
		"JWT_SECRET":            "0123456789abcdef0123456789abcdef",
		"FRONTEND_ORIGIN":       "https://portal.example.com, http://localhost:5173/",
		"UPLOAD_DIR":            "/var/data/uploads",
		"DB_MAX_OPEN_CONNS":     "40",
		"DB_MAX_IDLE_CONNS":     "15",
		"DB_CONN_MAX_LIFETIME":  "1h",
		"DB_CONN_MAX_IDLE_TIME": "10m",
	}))
	if err != nil {
		t.Fatalf("expected valid config, got error: %v", err)
	}
	if cfg.ServerPort != 9090 || cfg.AppEnv != EnvProduction {
		t.Fatalf("unexpected env/port: %+v", cfg)
	}
	if len(cfg.FrontendOrigins) != 2 || cfg.FrontendOrigins[0] != "https://portal.example.com" || cfg.FrontendOrigins[1] != "http://localhost:5173" {
		t.Fatalf("unexpected origins: %#v", cfg.FrontendOrigins)
	}
}

func TestLoadFromLookupValidationErrors(t *testing.T) {
	base := map[string]string{
		"MYSQL_DSN": "pust_user:secret@tcp(127.0.0.1:3306)/pust_portal?parseTime=true",
	}
	cloneWith := func(k, v string, del bool) map[string]string {
		m := make(map[string]string, len(base)+1)
		for bk, bv := range base {
			m[bk] = bv
		}
		if del {
			delete(m, k)
		} else {
			m[k] = v
		}
		return m
	}

	cases := []struct {
		name string
		vals map[string]string
	}{
		{"missing mysql dsn", cloneWith("MYSQL_DSN", "", true)},
		{"malformed mysql dsn", cloneWith("MYSQL_DSN", "not-a-valid-dsn", false)},
		{"invalid app env", cloneWith("APP_ENV", "staging", false)},
		{"non-numeric port", cloneWith("SERVER_PORT", "abc", false)},
		{"out-of-range port", cloneWith("SERVER_PORT", "70000", false)},
		{"whitespace jwt secret", cloneWith("JWT_SECRET", "   ", false)},
		{"short jwt secret in production", map[string]string{"APP_ENV": "production", "MYSQL_DSN": base["MYSQL_DSN"], "JWT_SECRET": "short"}},
		{"invalid origin", cloneWith("FRONTEND_ORIGIN", "localhost:5173", false)},
		{"empty upload dir", cloneWith("UPLOAD_DIR", "   ", false)},
		{"idle exceeds open", map[string]string{"MYSQL_DSN": base["MYSQL_DSN"], "DB_MAX_OPEN_CONNS": "5", "DB_MAX_IDLE_CONNS": "10"}},
		{"negative duration", cloneWith("DB_CONN_MAX_LIFETIME", "-1m", false)},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if _, err := LoadFromLookup(mapLookup(tc.vals)); err == nil {
				t.Fatalf("expected error for %s, got nil", tc.name)
			}
		})
	}
}

func TestLoadFromEnvFile(t *testing.T) {
	dir := t.TempDir()
	envPath := filepath.Join(dir, ".env")
	content := "APP_ENV=test\nSERVER_PORT=8181\nMYSQL_DSN=u:p@tcp(127.0.0.1:3306)/pust_portal\nFRONTEND_ORIGIN=http://localhost:5173\nUPLOAD_DIR=./tmp-uploads\n"
	if err := os.WriteFile(envPath, []byte(content), 0o600); err != nil {
		t.Fatalf("write env file: %v", err)
	}
	for _, k := range []string{"APP_ENV", "SERVER_PORT", "MYSQL_DSN", "FRONTEND_ORIGIN", "UPLOAD_DIR"} {
		t.Setenv(k, "")
		_ = os.Unsetenv(k)
	}

	cfg, err := Load(envPath)
	if err != nil {
		t.Fatalf("Load(%s) failed: %v", envPath, err)
	}
	if cfg.AppEnv != EnvTest || cfg.ServerPort != 8181 || cfg.UploadDir != "./tmp-uploads" {
		t.Fatalf("unexpected loaded config: %+v", cfg)
	}
}
