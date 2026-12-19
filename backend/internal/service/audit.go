package service

import (
	"context"
	"encoding/json"
	"fmt"
	"strconv"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

func WriteAudit(ctx context.Context, pool *pgxpool.Pool, entity, entityID, action string, oldVal, newVal any, userID, userName, reason string) error {
	var oldJSON, newJSON []byte
	if oldVal != nil {
		oldJSON, _ = json.Marshal(oldVal)
	}
	if newVal != nil {
		newJSON, _ = json.Marshal(newVal)
	}
	var uid *string
	if userID != "" {
		uid = &userID
	}
	_, err := pool.Exec(ctx, `
		INSERT INTO audit_log (entity, entity_id, action, old_value, new_value, by_user, by_user_name, reason)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`, entity, entityID, action, nullableBytes(oldJSON), nullableBytes(newJSON), uid, userName, reason)
	return err
}

func WriteAuditTx(ctx context.Context, tx pgx.Tx, entity, entityID, action string, oldVal, newVal any, userID, userName, reason string) error {
	var oldJSON, newJSON []byte
	if oldVal != nil {
		oldJSON, _ = json.Marshal(oldVal)
	}
	if newVal != nil {
		newJSON, _ = json.Marshal(newVal)
	}
	var uid *string
	if userID != "" {
		uid = &userID
	}
	_, err := tx.Exec(ctx, `
		INSERT INTO audit_log (entity, entity_id, action, old_value, new_value, by_user, by_user_name, reason)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`, entity, entityID, action, nullableBytes(oldJSON), nullableBytes(newJSON), uid, userName, reason)
	return err
}

func nullableBytes(b []byte) any {
	if len(b) == 0 {
		return nil
	}
	return string(b)
}

func GetConfigFloat(ctx context.Context, pool *pgxpool.Pool, key string, fallback float64) float64 {
	var raw []byte
	err := pool.QueryRow(ctx, `SELECT value FROM app_config WHERE key=$1`, key).Scan(&raw)
	if err != nil {
		return fallback
	}
	var f float64
	if err := json.Unmarshal(raw, &f); err == nil {
		return f
	}
	var s string
	if err := json.Unmarshal(raw, &s); err == nil {
		if parsed, err2 := strconv.ParseFloat(s, 64); err2 == nil {
			return parsed
		}
	}
	return fallback
}

func GetConfigInt64(ctx context.Context, pool *pgxpool.Pool, key string, fallback int64) int64 {
	return int64(GetConfigFloat(ctx, pool, key, float64(fallback)))
}

func GetConfigBighaFactor(ctx context.Context, pool *pgxpool.Pool, district string) float64 {
	var raw []byte
	if err := pool.QueryRow(ctx, `SELECT value FROM app_config WHERE key='bigha_factors'`).Scan(&raw); err != nil {
		return 0.625
	}
	var m map[string]float64
	if err := json.Unmarshal(raw, &m); err != nil {
		return 0.625
	}
	if v, ok := m[district]; ok && v > 0 {
		return v
	}
	if v, ok := m["default"]; ok && v > 0 {
		return v
	}
	return 0.625
}

func NextBillNumber(ctx context.Context, tx pgx.Tx, prefix string) (string, error) {
	var seqName string
	switch prefix {
	case "CN":
		seqName = "bill_seq_cn"
	case "TL":
		seqName = "bill_seq_tl"
	default:
		seqName = "bill_seq_dar"
	}
	var seq int64
	if err := tx.QueryRow(ctx, fmt.Sprintf("SELECT nextval('%s')", seqName)).Scan(&seq); err != nil {
		return "", err
	}
	return fmt.Sprintf("%s-%05d", prefix, seq), nil
}
