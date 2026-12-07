package database

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"fmt"
	"io/fs"
	"path/filepath"
	"sort"
	"strings"

	"pust-portal/backend/migrations"
)

// MigrationInfo describes a parsed SQL migration file.
type MigrationInfo struct {
	Version     string
	Description string
	Filename    string
	SQL         string
	Checksum    string
}

// LoadUpMigrations reads and sorts all *.up.sql files from the embedded migrations FS.
func LoadUpMigrations() ([]MigrationInfo, error) {
	return loadMigrations("*.up.sql", ".up.sql")
}

// LoadDownMigrations reads and sorts all *.down.sql files in reverse order.
func LoadDownMigrations() ([]MigrationInfo, error) {
	list, err := loadMigrations("*.down.sql", ".down.sql")
	if err != nil {
		return nil, err
	}
	for i, j := 0, len(list)-1; i < j; i, j = i+1, j-1 {
		list[i], list[j] = list[j], list[i]
	}
	return list, nil
}

func loadMigrations(pattern, suffix string) ([]MigrationInfo, error) {
	names, err := fs.Glob(migrations.FS, pattern)
	if err != nil {
		return nil, fmt.Errorf("glob migrations: %w", err)
	}
	sort.Strings(names)
	out := make([]MigrationInfo, 0, len(names))
	for _, name := range names {
		raw, err := fs.ReadFile(migrations.FS, name)
		if err != nil {
			return nil, fmt.Errorf("read migration %s: %w", name, err)
		}
		base := strings.TrimSuffix(filepath.Base(name), suffix)
		parts := strings.SplitN(base, "_", 2)
		ver := parts[0]
		desc := base
		if len(parts) == 2 {
			desc = parts[1]
		}
		sum := sha256.Sum256(raw)
		out = append(out, MigrationInfo{
			Version:     ver,
			Description: desc,
			Filename:    name,
			SQL:         string(raw),
			Checksum:    hex.EncodeToString(sum[:]),
		})
	}
	return out, nil
}

// SplitSQLStatements strips single-line "--" comments and splits SQL text on semicolons.
func SplitSQLStatements(sqlText string) []string {
	lines := strings.Split(strings.ReplaceAll(sqlText, "\r\n", "\n"), "\n")
	cleaned := make([]string, 0, len(lines))
	for _, line := range lines {
		trimmed := strings.TrimSpace(line)
		if trimmed == "" || strings.HasPrefix(trimmed, "--") {
			continue
		}
		cleaned = append(cleaned, line)
	}
	joined := strings.Join(cleaned, "\n")
	rawStmts := strings.Split(joined, ";")
	stmts := make([]string, 0, len(rawStmts))
	for _, s := range rawStmts {
		s = strings.TrimSpace(s)
		if s != "" {
			stmts = append(stmts, s)
		}
	}
	return stmts
}

// MigrateUp executes all unapplied up migrations in order and records them in schema_migrations.
func MigrateUp(ctx context.Context, db *sql.DB) ([]string, error) {
	list, err := LoadUpMigrations()
	if err != nil {
		return nil, err
	}
	if len(list) == 0 {
		return nil, nil
	}

	// Ensure schema_migrations exists first via migration 0001.
	for _, stmt := range SplitSQLStatements(list[0].SQL) {
		if _, err := db.ExecContext(ctx, stmt); err != nil {
			return nil, fmt.Errorf("init schema_migrations (%s): %w", list[0].Filename, err)
		}
	}

	applied := map[string]string{}
	rows, err := db.QueryContext(ctx, `SELECT version, COALESCE(checksum, '') FROM schema_migrations`)
	if err != nil {
		return nil, fmt.Errorf("query schema_migrations: %w", err)
	}
	for rows.Next() {
		var ver, sum string
		if err := rows.Scan(&ver, &sum); err != nil {
			_ = rows.Close()
			return nil, err
		}
		applied[ver] = sum
	}
	if err := rows.Err(); err != nil {
		_ = rows.Close()
		return nil, err
	}
	_ = rows.Close()

	var executed []string
	for _, m := range list {
		if prevSum, ok := applied[m.Version]; ok {
			if prevSum != "" && prevSum != m.Checksum {
				return executed, fmt.Errorf("migration %s (%s) checksum mismatch", m.Version, m.Filename)
			}
			continue
		}
		for _, stmt := range SplitSQLStatements(m.SQL) {
			if _, err := db.ExecContext(ctx, stmt); err != nil {
				return executed, fmt.Errorf("execute migration %s: %w", m.Filename, err)
			}
		}
		if _, err := db.ExecContext(ctx,
			`INSERT INTO schema_migrations (version, description, checksum) VALUES (?, ?, ?)`,
			m.Version, m.Description, m.Checksum,
		); err != nil {
			return executed, fmt.Errorf("record migration %s: %w", m.Version, err)
		}
		executed = append(executed, m.Version)
	}
	return executed, nil
}

// MigrateDown rolls back the most recent `steps` applied migrations (or all if steps <= 0).
func MigrateDown(ctx context.Context, db *sql.DB, steps int) ([]string, error) {
	downs, err := LoadDownMigrations()
	if err != nil {
		return nil, err
	}
	var rolledBack []string
	for _, m := range downs {
		if steps > 0 && len(rolledBack) >= steps {
			break
		}
		// Check if schema_migrations still exists before querying it.
		var count int
		err := db.QueryRowContext(ctx, `SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'schema_migrations'`).Scan(&count)
		if err != nil {
			return rolledBack, err
		}
		if count > 0 && m.Version != "0001" {
			var exists int
			if err := db.QueryRowContext(ctx, `SELECT COUNT(*) FROM schema_migrations WHERE version = ?`, m.Version).Scan(&exists); err != nil {
				return rolledBack, err
			}
			if exists == 0 {
				continue
			}
		}
		for _, stmt := range SplitSQLStatements(m.SQL) {
			if _, err := db.ExecContext(ctx, stmt); err != nil {
				return rolledBack, fmt.Errorf("rollback %s: %w", m.Filename, err)
			}
		}
		if m.Version != "0001" && count > 0 {
			_, _ = db.ExecContext(ctx, `DELETE FROM schema_migrations WHERE version = ?`, m.Version)
		}
		rolledBack = append(rolledBack, m.Version)
	}
	return rolledBack, nil
}
