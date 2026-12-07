package database

import (
	"context"
	"fmt"
	"net"
	"testing"
	"time"
)

func TestOpenValidationErrors(t *testing.T) {
	if _, err := Open("", DefaultPoolConfig()); err == nil {
		t.Fatal("expected error for empty DSN")
	}
	if _, err := Open("bad-dsn", DefaultPoolConfig()); err == nil {
		t.Fatal("expected error for invalid DSN")
	}
	badPool := DefaultPoolConfig()
	badPool.MaxOpenConns = 0
	if _, err := Open("u:p@tcp(127.0.0.1:3306)/pust_portal", badPool); err == nil {
		t.Fatal("expected error for MaxOpenConns=0")
	}
	badPool = DefaultPoolConfig()
	badPool.MaxIdleConns = badPool.MaxOpenConns + 1
	if _, err := Open("u:p@tcp(127.0.0.1:3306)/pust_portal", badPool); err == nil {
		t.Fatal("expected error for MaxIdleConns > MaxOpenConns")
	}
}

func TestPingErrorWhenMySQLUnreachableAndGracefulClose(t *testing.T) {
	// Bind and immediately close an ephemeral TCP port so no server is listening on it.
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("listen ephemeral port: %v", err)
	}
	addr := ln.Addr().String()
	_ = ln.Close()

	dsn := fmt.Sprintf("user:pass@tcp(%s)/pust_portal?timeout=200ms", addr)
	pool := PoolConfig{
		MaxOpenConns:    5,
		MaxIdleConns:    2,
		ConnMaxLifetime: 5 * time.Minute,
		ConnMaxIdleTime: time.Minute,
	}

	db, err := Open(dsn, pool)
	if err != nil {
		t.Fatalf("Open failed unexpectedly: %v", err)
	}
	if db.SQL() == nil {
		t.Fatal("expected non-nil *sql.DB")
	}
	if got := db.SQL().Stats().MaxOpenConnections; got != 5 {
		t.Fatalf("expected MaxOpenConnections=5, got %d", got)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 500*time.Millisecond)
	defer cancel()
	if err := db.Ping(ctx); err == nil {
		t.Fatal("expected Ping error when MySQL port is unreachable")
	}

	if err := db.Close(); err != nil {
		t.Fatalf("Close failed: %v", err)
	}
	if err := db.Ping(context.Background()); err == nil {
		t.Fatal("expected Ping error after Close")
	}
}

func TestNilDBSafety(t *testing.T) {
	var db *DB
	if err := db.Close(); err != nil {
		t.Fatalf("nil DB Close should return nil, got %v", err)
	}
	if err := db.Ping(context.Background()); err == nil {
		t.Fatal("nil DB Ping should return error")
	}
}
