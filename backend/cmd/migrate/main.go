package main

import (
	"context"
	"flag"
	"fmt"
	"log/slog"
	"os"
	"time"

	"pust-portal/backend/internal/config"
	"pust-portal/backend/internal/database"
)

func main() {
	logger := slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
	direction := flag.String("dir", "up", "migration direction: up | down")
	steps := flag.Int("steps", 1, "number of down migrations to roll back (0 = all)")
	flag.Parse()

	cfg, err := config.Load()
	if err != nil {
		logger.Error("config load failed", "error", err)
		os.Exit(1)
	}

	db, err := database.Open(cfg.MySQLDSN, database.PoolConfig{
		MaxOpenConns:    cfg.DBMaxOpenConns,
		MaxIdleConns:    cfg.DBMaxIdleConns,
		ConnMaxLifetime: cfg.DBConnMaxLifetime,
		ConnMaxIdleTime: cfg.DBConnMaxIdleTime,
	})
	if err != nil {
		logger.Error("database open failed", "error", err)
		os.Exit(1)
	}
	defer func() { _ = db.Close() }()

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	if err := db.Ping(ctx); err != nil {
		logger.Error("mysql connection failed", "error", err)
		os.Exit(1)
	}

	switch *direction {
	case "up":
		applied, err := database.MigrateUp(ctx, db.SQL())
		if err != nil {
			logger.Error("migrate up failed", "error", err)
			os.Exit(1)
		}
		logger.Info("migrations complete", "applied", applied)
	case "down":
		if cfg.AppEnv == config.EnvProduction {
			logger.Error("refusing down migration in production")
			os.Exit(1)
		}
		rolled, err := database.MigrateDown(ctx, db.SQL(), *steps)
		if err != nil {
			logger.Error("migrate down failed", "error", err)
			os.Exit(1)
		}
		logger.Info("rollback complete", "rolled_back", rolled)
	default:
		fmt.Fprintf(os.Stderr, "unknown -dir %q: use up or down\n", *direction)
		os.Exit(2)
	}
}
