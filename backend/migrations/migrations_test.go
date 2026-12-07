package migrations_test

import (
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"testing"
)

func TestMigrationFilesStructureAndMySQLRules(t *testing.T) {
	upFiles, err := filepath.Glob("*.up.sql")
	if err != nil {
		t.Fatalf("glob up migrations: %v", err)
	}
	downFiles, err := filepath.Glob("*.down.sql")
	if err != nil {
		t.Fatalf("glob down migrations: %v", err)
	}
	sort.Strings(upFiles)
	sort.Strings(downFiles)

	if len(upFiles) != 5 {
		t.Fatalf("expected 5 up migrations, got %d: %v", len(upFiles), upFiles)
	}
	if len(upFiles) != len(downFiles) {
		t.Fatalf("up/down mismatch: %d up vs %d down", len(upFiles), len(downFiles))
	}

	versionPrefix := regexp.MustCompile(`^(\d{4})_([a-z0-9_]+)\.up\.sql$`)
	postgresOnly := []string{"JSONB", "BIGSERIAL", "CREATE SEQUENCE", "CREATE TYPE", "TEXT[]", "TIMESTAMPTZ"}
	createdTables := map[string]bool{}
	createTableRe := regexp.MustCompile(`(?i)CREATE TABLE(?:\s+IF NOT EXISTS)?\s+([a-z0-9_]+)`)
	fkRefRe := regexp.MustCompile(`(?i)REFERENCES\s+([a-z0-9_]+)\s*\(`)

	for i, up := range upFiles {
		m := versionPrefix.FindStringSubmatch(up)
		if m == nil {
			t.Fatalf("invalid up migration filename %q", up)
		}
		expectedDown := strings.TrimSuffix(up, ".up.sql") + ".down.sql"
		if downFiles[i] != expectedDown {
			t.Fatalf("expected matching down file %q, got %q", expectedDown, downFiles[i])
		}

		rawUp, err := os.ReadFile(up)
		if err != nil {
			t.Fatalf("read %s: %v", up, err)
		}
		sqlText := string(rawUp)
		upper := strings.ToUpper(sqlText)

		for _, forbidden := range postgresOnly {
			if strings.Contains(upper, forbidden) {
				t.Fatalf("%s contains non-MySQL syntax %q", up, forbidden)
			}
		}

		createMatches := createTableRe.FindAllStringSubmatch(sqlText, -1)
		if len(createMatches) == 0 {
			t.Fatalf("%s has no CREATE TABLE statement", up)
		}
		for _, cm := range createMatches {
			createdTables[cm[1]] = true
		}

		engineCount := strings.Count(sqlText, "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci")
		if engineCount != len(createMatches) {
			t.Fatalf("%s: expected %d InnoDB utf8mb4_unicode_ci clauses, got %d", up, len(createMatches), engineCount)
		}

		for _, rm := range fkRefRe.FindAllStringSubmatch(sqlText, -1) {
			target := rm[1]
			if !createdTables[target] {
				t.Fatalf("%s references table %q before it is created", up, target)
			}
		}

		rawDown, err := os.ReadFile(expectedDown)
		if err != nil {
			t.Fatalf("read %s: %v", expectedDown, err)
		}
		if !strings.Contains(strings.ToUpper(string(rawDown)), "DROP TABLE IF EXISTS") {
			t.Fatalf("%s should drop tables cleanly with DROP TABLE IF EXISTS", expectedDown)
		}
	}
}
