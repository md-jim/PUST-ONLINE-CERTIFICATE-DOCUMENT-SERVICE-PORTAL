package database

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"time"

	"github.com/go-sql-driver/mysql"
)

// Pinger abstracts database liveness verification for health checks and tests.
type Pinger interface {
	Ping(ctx context.Context) error
}

// PoolConfig configures MySQL connection pooling.
type PoolConfig struct {
	MaxOpenConns    int
	MaxIdleConns    int
	ConnMaxLifetime time.Duration
	ConnMaxIdleTime time.Duration
}

// DefaultPoolConfig returns conservative defaults for MySQL 8+ connection pooling.
func DefaultPoolConfig() PoolConfig {
	return PoolConfig{
		MaxOpenConns:    25,
		MaxIdleConns:    10,
		ConnMaxLifetime: 30 * time.Minute,
		ConnMaxIdleTime: 5 * time.Minute,
	}
}

// DB wraps a MySQL *sql.DB connection pool.
type DB struct {
	sqlDB *sql.DB
}

// Open validates the MySQL DSN and initializes a pooled *sql.DB handle.
// It does not guarantee the server is currently reachable; call Ping to verify connectivity.
func Open(dsn string, pool PoolConfig) (*DB, error) {
	if dsn == "" {
		return nil, errors.New("mysql dsn is required")
	}
	parsed, err := mysql.ParseDSN(dsn)
	if err != nil {
		return nil, fmt.Errorf("invalid mysql dsn: %w", err)
	}
	if parsed.Net == "" && parsed.Addr == "" {
		return nil, errors.New("invalid mysql dsn: missing network or address")
	}
	if pool.MaxOpenConns < 1 {
		return nil, fmt.Errorf("invalid MaxOpenConns %d: must be >= 1", pool.MaxOpenConns)
	}
	if pool.MaxIdleConns < 0 || pool.MaxIdleConns > pool.MaxOpenConns {
		return nil, fmt.Errorf("invalid MaxIdleConns %d: must be between 0 and MaxOpenConns (%d)", pool.MaxIdleConns, pool.MaxOpenConns)
	}

	sqlDB, err := sql.Open("mysql", dsn)
	if err != nil {
		return nil, fmt.Errorf("open mysql pool: %w", err)
	}

	sqlDB.SetMaxOpenConns(pool.MaxOpenConns)
	sqlDB.SetMaxIdleConns(pool.MaxIdleConns)
	sqlDB.SetConnMaxLifetime(pool.ConnMaxLifetime)
	sqlDB.SetConnMaxIdleTime(pool.ConnMaxIdleTime)

	return &DB{sqlDB: sqlDB}, nil
}

// Ping verifies live MySQL connectivity within the provided context (or a 3s fallback timeout).
func (db *DB) Ping(ctx context.Context) error {
	if db == nil || db.sqlDB == nil {
		return errors.New("database pool is not initialized")
	}
	if _, hasDeadline := ctx.Deadline(); !hasDeadline {
		var cancel context.CancelFunc
		ctx, cancel = context.WithTimeout(ctx, 3*time.Second)
		defer cancel()
	}
	if err := db.sqlDB.PingContext(ctx); err != nil {
		return fmt.Errorf("mysql ping failed: %w", err)
	}
	return nil
}

// Close gracefully closes the underlying MySQL connection pool.
func (db *DB) Close() error {
	if db == nil || db.sqlDB == nil {
		return nil
	}
	return db.sqlDB.Close()
}

// SQL returns the underlying *sql.DB handle for repositories in future phases.
func (db *DB) SQL() *sql.DB {
	if db == nil {
		return nil
	}
	return db.sqlDB
}
