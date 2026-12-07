package database

import "testing"

func TestLoadAndSplitMigrations(t *testing.T) {
	ups, err := LoadUpMigrations()
	if err != nil {
		t.Fatalf("LoadUpMigrations: %v", err)
	}
	downs, err := LoadDownMigrations()
	if err != nil {
		t.Fatalf("LoadDownMigrations: %v", err)
	}
	if len(ups) != 5 || len(downs) != 5 {
		t.Fatalf("expected 5 up and 5 down migrations, got %d / %d", len(ups), len(downs))
	}
	if ups[0].Version != "0001" || ups[4].Version != "0005" {
		t.Fatalf("unexpected up order: %s..%s", ups[0].Version, ups[4].Version)
	}
	if downs[0].Version != "0005" || downs[4].Version != "0001" {
		t.Fatalf("unexpected down order: %s..%s", downs[0].Version, downs[4].Version)
	}

	stmts := SplitSQLStatements("-- comment\nCREATE TABLE a (id INT);\n\n-- another\nCREATE TABLE b (id INT);")
	if len(stmts) != 2 {
		t.Fatalf("expected 2 statements, got %d: %#v", len(stmts), stmts)
	}
}
