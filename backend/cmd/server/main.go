package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"dharti-agri-rentals/backend/internal/config"
	"dharti-agri-rentals/backend/internal/db"
	"dharti-agri-rentals/backend/internal/httpapi"
	"dharti-agri-rentals/backend/internal/seed"
)

func main() {
	cfg := config.Load()
	// C17: Fail closed in production mode if default JWT secret is still set
	if strings.EqualFold(os.Getenv("PROD_MODE"), "true") && cfg.JWTSecret == "dharti-dev-secret-change-in-production-2026" {
		log.Fatalf("refusing to start with PROD_MODE=true and default JWT_SECRET")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	pool, err := db.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("connect db: %v", err)
	}
	defer pool.Close()

	if err := db.Migrate(ctx, pool); err != nil {
		log.Fatalf("migrate db: %v", err)
	}
	if cfg.AutoSeed {
		if err := seed.SeedDemo(ctx, pool); err != nil {
			log.Fatalf("seed db: %v", err)
		}
	}

	srv := httpapi.NewServer(pool, cfg)
	addr := ":" + cfg.Port
	log.Printf("Dharti Agri Rentals API listening on %s", addr)
	if err := http.ListenAndServe(addr, srv); err != nil {
		log.Fatalf("server failed: %v", err)
	}
}
