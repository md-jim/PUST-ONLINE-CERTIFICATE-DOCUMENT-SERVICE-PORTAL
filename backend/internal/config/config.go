package config

import (
	"errors"
	"fmt"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/go-sql-driver/mysql"
	"github.com/joho/godotenv"
)

const (
	EnvDevelopment = "development"
	EnvTest        = "test"
	EnvProduction  = "production"
)

// Config holds environment-backed settings for the backend server.
type Config struct {
	AppEnv            string
	ServerPort        int
	MySQLDSN          string
	JWTSecret         string
	FrontendOrigins   []string
	UploadDir         string
	DBMaxOpenConns    int
	DBMaxIdleConns    int
	DBConnMaxLifetime time.Duration
	DBConnMaxIdleTime time.Duration
}

// Addr returns the TCP listen address (e.g. ":8080").
func (c Config) Addr() string {
	return fmt.Sprintf(":%d", c.ServerPort)
}

// Load optionally loads a .env file (or explicit envFiles) and reads configuration from the environment.
func Load(envFiles ...string) (Config, error) {
	if len(envFiles) > 0 {
		if err := godotenv.Load(envFiles...); err != nil {
			return Config{}, fmt.Errorf("load env files: %w", err)
		}
	} else if _, err := os.Stat(".env"); err == nil {
		if err := godotenv.Load(".env"); err != nil {
			return Config{}, fmt.Errorf("load .env: %w", err)
		}
	} else if !errors.Is(err, os.ErrNotExist) {
		return Config{}, fmt.Errorf("stat .env: %w", err)
	}

	return LoadFromLookup(os.LookupEnv)
}

// LoadFromLookup parses and validates configuration using the provided lookup function.
func LoadFromLookup(lookup func(string) (string, bool)) (Config, error) {
	get := func(key, fallback string) string {
		if v, ok := lookup(key); ok {
			return strings.TrimSpace(v)
		}
		return fallback
	}

	appEnv := strings.ToLower(get("APP_ENV", EnvDevelopment))
	if appEnv != EnvDevelopment && appEnv != EnvTest && appEnv != EnvProduction {
		return Config{}, fmt.Errorf("invalid APP_ENV %q: must be one of development, test, production", appEnv)
	}

	portStr := get("SERVER_PORT", "8080")
	port, err := strconv.Atoi(portStr)
	if err != nil || port < 1 || port > 65535 {
		return Config{}, fmt.Errorf("invalid SERVER_PORT %q: must be an integer between 1 and 65535", portStr)
	}

	dsn := get("MYSQL_DSN", "")
	if dsn == "" {
		return Config{}, errors.New("MYSQL_DSN is required")
	}
	parsedDSN, err := mysql.ParseDSN(dsn)
	if err != nil {
		return Config{}, fmt.Errorf("invalid MYSQL_DSN: %w", err)
	}
	if parsedDSN.Net == "" && parsedDSN.Addr == "" {
		return Config{}, errors.New("invalid MYSQL_DSN: missing network or address")
	}

	jwtSecret := ""
	if rawSecret, ok := lookup("JWT_SECRET"); ok {
		jwtSecret = strings.TrimSpace(rawSecret)
		if rawSecret != "" && jwtSecret == "" {
			return Config{}, errors.New("JWT_SECRET cannot be whitespace")
		}
	}
	if appEnv == EnvProduction && len(jwtSecret) < 32 {
		return Config{}, errors.New("JWT_SECRET must be at least 32 characters in production")
	}

	originRaw := get("FRONTEND_ORIGIN", "http://localhost:5173")
	origins, err := parseOrigins(originRaw)
	if err != nil {
		return Config{}, fmt.Errorf("invalid FRONTEND_ORIGIN: %w", err)
	}

	uploadDir := get("UPLOAD_DIR", "./uploads")
	if uploadDir == "" {
		return Config{}, errors.New("UPLOAD_DIR cannot be empty")
	}

	maxOpen, err := parseIntMin(get("DB_MAX_OPEN_CONNS", "25"), "DB_MAX_OPEN_CONNS", 1)
	if err != nil {
		return Config{}, err
	}
	maxIdle, err := parseIntMin(get("DB_MAX_IDLE_CONNS", "10"), "DB_MAX_IDLE_CONNS", 0)
	if err != nil {
		return Config{}, err
	}
	if maxIdle > maxOpen {
		return Config{}, fmt.Errorf("DB_MAX_IDLE_CONNS (%d) cannot exceed DB_MAX_OPEN_CONNS (%d)", maxIdle, maxOpen)
	}

	maxLifetime, err := parseDurationNonNeg(get("DB_CONN_MAX_LIFETIME", "30m"), "DB_CONN_MAX_LIFETIME")
	if err != nil {
		return Config{}, err
	}
	maxIdleTime, err := parseDurationNonNeg(get("DB_CONN_MAX_IDLE_TIME", "5m"), "DB_CONN_MAX_IDLE_TIME")
	if err != nil {
		return Config{}, err
	}

	return Config{
		AppEnv:            appEnv,
		ServerPort:        port,
		MySQLDSN:          dsn,
		JWTSecret:         jwtSecret,
		FrontendOrigins:   origins,
		UploadDir:         uploadDir,
		DBMaxOpenConns:    maxOpen,
		DBMaxIdleConns:    maxIdle,
		DBConnMaxLifetime: maxLifetime,
		DBConnMaxIdleTime: maxIdleTime,
	}, nil
}

func parseOrigins(raw string) ([]string, error) {
	parts := strings.Split(raw, ",")
	origins := make([]string, 0, len(parts))
	for _, p := range parts {
		o := strings.TrimSpace(p)
		if o == "" {
			continue
		}
		u, err := url.Parse(o)
		if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" || (u.Path != "" && u.Path != "/") || u.RawQuery != "" || u.Fragment != "" {
			return nil, fmt.Errorf("invalid origin %q", o)
		}
		origins = append(origins, u.Scheme+"://"+u.Host)
	}
	if len(origins) == 0 {
		return nil, errors.New("at least one origin is required")
	}
	return origins, nil
}

func parseIntMin(raw, name string, min int) (int, error) {
	n, err := strconv.Atoi(raw)
	if err != nil || n < min {
		return 0, fmt.Errorf("invalid %s %q: must be an integer >= %d", name, raw, min)
	}
	return n, nil
}

func parseDurationNonNeg(raw, name string) (time.Duration, error) {
	d, err := time.ParseDuration(raw)
	if err != nil || d < 0 {
		return 0, fmt.Errorf("invalid %s %q: must be a non-negative duration", name, raw)
	}
	return d, nil
}
