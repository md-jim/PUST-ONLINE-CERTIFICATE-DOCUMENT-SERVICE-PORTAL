package main

import (
	"context"
	"flag"
	"log/slog"
	"os"
	"time"

	"pust-portal/backend/internal/config"
	"pust-portal/backend/internal/database"
	"pust-portal/backend/internal/seed"
)

func main() {
	logger := slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
	reset := flag.Bool("reset", false, "wipe existing data and re-seed demo fixtures (disabled in production)")
	flag.Parse()

	cfg, err := config.Load()
	if err != nil {
		logger.Error("config load failed", "error", err)
		os.Exit(1)
	}
	if *reset && cfg.AppEnv == config.EnvProduction {
		logger.Error("refusing -reset seed in production")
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

	seeded, err := seed.Run(ctx, db.SQL(), *reset)
	if err != nil {
		logger.Error("seed failed", "error", err)
		os.Exit(1)
	}
	if seeded {
		logger.Info("development fixtures seeded successfully")
	} else {
		logger.Info("database already populated; skipping seed (use -reset to re-seed in dev)")
	}
}
