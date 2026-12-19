package main

import (
	"context"
	"log"
	"time"

	"dharti-agri-rentals/backend/internal/config"
	"dharti-agri-rentals/backend/internal/db"
	"dharti-agri-rentals/backend/internal/seed"
)

func main() {
	cfg := config.Load()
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
	if err := seed.SeedDemo(ctx, pool); err != nil {
		log.Fatalf("seed db: %v", err)
	}
	log.Println("Demo seed completed (idempotent).")
}
