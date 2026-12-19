package service

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"dharti-agri-rentals/backend/internal/domain"
	"github.com/jackc/pgx/v5/pgxpool"
)

func CheckoutTool(ctx context.Context, pool *pgxpool.Pool, toolID, farmerID string, dueAt time.Time, conditionOut, photoOutURL string, rentalPaidUpfront bool, userID, userName string) (string, error) {
	now := time.Now().UTC()
	if !dueAt.After(now.Add(-1 * time.Hour)) {
		dueAt = now.Add(24 * time.Hour)
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		return "", err
	}
	defer tx.Rollback(ctx)

	var status, tag string
	var dailyRate, deposit int64
	err = tx.QueryRow(ctx, `SELECT status, tag, daily_rate_paise, deposit_paise FROM tools WHERE id=$1 FOR UPDATE`, toolID).Scan(&status, &tag, &dailyRate, &deposit)
	if err != nil {
		return "", fmt.Errorf("NOT_FOUND: tool not found")
	}
	if status != "AVAILABLE" {
		return "", fmt.Errorf("CONFLICT: tool %s is currently %s", tag, status)
	}

	lateFeeRate := GetConfigInt64(ctx, pool, "tool_late_fee_rate_paise", dailyRate)
	baseDays := int((dueAt.Sub(now).Hours() + 23.999) / 24.0)
	if baseDays < 1 {
		baseDays = 1
	}
	baseRental := int64(baseDays) * dailyRate
	unpaidRental := baseRental
	if rentalPaidUpfront {
		unpaidRental = 0
	}
	if conditionOut == "" {
		conditionOut = "GOOD"
	}

	var rentalID string
	err = tx.QueryRow(ctx, `
		INSERT INTO tool_rentals (
			tool_id, farmer_id, out_at, due_at,
			daily_rate_paise, late_fee_rate_paise, deposit_paise,
			condition_out, photo_out_url, base_days, base_rental_paise, unpaid_rental_paise,
			status, handled_by
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'ISSUED', $13)
		RETURNING id
	`, toolID, farmerID, now, dueAt.UTC(), dailyRate, lateFeeRate, deposit, conditionOut, nullableUUID(photoOutURL), baseDays, baseRental, unpaidRental, nullableUUID(userID)).Scan(&rentalID)
	if err != nil {
		return "", err
	}

	_, err = tx.Exec(ctx, `UPDATE tools SET status='ISSUED' WHERE id=$1`, toolID)
	if err != nil {
		return "", err
	}

	_ = WriteAuditTx(ctx, tx, "tool_rental", rentalID, "TOOL_CHECKED_OUT", nil, map[string]any{
		"tool_tag": tag, "farmer_id": farmerID, "deposit_paise": deposit, "due_at": dueAt.UTC(), "rental_paid_upfront": rentalPaidUpfront,
	}, userID, userName, "Tool issued with deposit")

	if err := tx.Commit(ctx); err != nil {
		return "", err
	}
	return rentalID, nil
}

// CheckinTool implements FR-F-3..FR-F-5 and BR-T-1..BR-T-4 (T11).
func CheckinTool(ctx context.Context, pool *pgxpool.Pool, rentalID string, inAt *time.Time, conditionIn, photoInURL string, damageCostPaise int64, damageNote, userID, userName string) (*domain.ToolSettlement, error) {
	tx, err := pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var (
		toolID, toolTag, farmerID, farmerName string
		outAt, dueAt                          time.Time
		dailyRate, lateRate, deposit, unpaid  int64
		status                                string
	)
	err = tx.QueryRow(ctx, `
		SELECT tr.tool_id, t.tag, tr.farmer_id, f.name,
		       tr.out_at, tr.due_at,
		       tr.daily_rate_paise, tr.late_fee_rate_paise, tr.deposit_paise, tr.unpaid_rental_paise, tr.status
		FROM tool_rentals tr
		JOIN tools t ON t.id = tr.tool_id
		JOIN farmers f ON f.id = tr.farmer_id
		WHERE tr.id = $1 FOR UPDATE
	`, rentalID).Scan(&toolID, &toolTag, &farmerID, &farmerName, &outAt, &dueAt, &dailyRate, &lateRate, &deposit, &unpaid, &status)
	if err != nil {
		return nil, fmt.Errorf("NOT_FOUND: tool rental not found")
	}
	if status == "SETTLED" {
		return nil, fmt.Errorf("INVALID_STATE: tool rental already settled")
	}

	returnTime := time.Now().UTC()
	if inAt != nil && !inAt.IsZero() {
		returnTime = inAt.UTC()
	}

	st := domain.ComputeToolSettlement(
		outAt, dueAt, returnTime,
		dailyRate, lateRate, deposit,
		unpaid, damageCostPaise, damageNote,
		rentalID, toolTag, farmerName,
	)

	_, err = tx.Exec(ctx, `
		UPDATE tool_rentals
		SET in_at=$1, condition_in=$2, photo_in_url=$3,
		    late_days=$4, late_fee_paise=$5, damage_cost_paise=$6, damage_note=$7,
		    settlement_amount_paise=$8, status='SETTLED', updated_at=now()
		WHERE id=$9
	`, returnTime, conditionIn, nullableUUID(photoInURL), st.LateDays, st.LateFeePaise, damageCostPaise, damageNote, st.SettlementAmountPaise, rentalID)
	if err != nil {
		return nil, err
	}

	newToolStatus := "AVAILABLE"
	if damageCostPaise > 0 || conditionIn == "DAMAGED" || conditionIn == "CRACKED" {
		newToolStatus = "IN_REPAIR"
	}
	_, _ = tx.Exec(ctx, `UPDATE tools SET status=$1, condition=$2 WHERE id=$3`, newToolStatus, conditionIn, toolID)

	// If charges exceed deposit (negative settlement), add the remainder to farmer dues via TOOL_SETTLEMENT bill (BR-T-3)
	if st.AmountDueFromFarmer > 0 {
		billNo, err := NextBillNumber(ctx, tx, "TL")
		if err != nil {
			return nil, err
		}
		linesJSON, _ := json.Marshal(st.Lines)
		var billID string
		err = tx.QueryRow(ctx, `
			INSERT INTO bills (
				bill_number, farmer_id, tool_rental_id, kind, lines,
				subtotal_paise, tax_rate_percent, tax_paise, total_paise,
				tax_note, rate_source, status, due_date, issued_at, issued_by, reason
			) VALUES ($1, $2, $3, 'TOOL_SETTLEMENT', $4::jsonb, $5, 0, 0, $5, $6, 'STANDARD', 'ISSUED', CURRENT_DATE + 7, $7, $8, 'Tool return dues exceeding deposit')
			RETURNING id
		`, billNo, farmerID, rentalID, string(linesJSON), st.AmountDueFromFarmer, domain.NoGSTNote, returnTime, nullableUUID(userID)).Scan(&billID)
		if err != nil {
			return nil, err
		}
		_, _ = tx.Exec(ctx, `
			INSERT INTO ledger_entries (farmer_id, bill_id, entry_kind, debit_paise, credit_paise, description, occurred_at)
			VALUES ($1, $2, 'BILL', $3, 0, $4, $5)
		`, farmerID, billID, st.AmountDueFromFarmer, fmt.Sprintf("Tool %s extra dues (late/damage exceeded deposit)", toolTag), returnTime)
	}

	_ = WriteAuditTx(ctx, tx, "tool_rental", rentalID, "TOOL_SETTLED", nil, st, userID, userName, damageNote)

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return &st, nil
}
