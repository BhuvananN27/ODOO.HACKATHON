package service

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"dharti-agri-rentals/backend/internal/domain"
	"github.com/jackc/pgx/v5/pgxpool"
)

type BillRecord struct {
	ID             string            `json:"id"`
	BillNumber     string            `json:"bill_number"`
	FarmerID       string            `json:"farmer_id"`
	FarmerName     string            `json:"farmer_name"`
	VillageName    string            `json:"village_name"`
	JobID          *string           `json:"job_id,omitempty"`
	ToolRentalID   *string           `json:"tool_rental_id,omitempty"`
	Kind           string            `json:"kind"`
	RelatedBillID  *string           `json:"related_bill_id,omitempty"`
	Lines          []domain.BillLine `json:"lines"`
	SubtotalPaise  int64             `json:"subtotal_paise"`
	TaxRatePercent float64           `json:"tax_rate_percent"`
	TaxPaise       int64             `json:"tax_paise"`
	TotalPaise     int64             `json:"total_paise"`
	PaidPaise      int64             `json:"paid_paise"`
	BalancePaise   int64             `json:"balance_paise"`
	TaxNote        string            `json:"tax_note"`
	RateSource     string            `json:"rate_source"`
	Evidence       map[string]any    `json:"evidence"`
	Status         string            `json:"status"`
	DueDate        string            `json:"due_date"`
	IssuedAt       time.Time         `json:"issued_at"`
	Reason         string            `json:"reason,omitempty"`
}

// GenerateBillForJob enforces BR-B-1, BR-B-2, BR-B-3, BR-M-3, BR-M-4.
func GenerateBillForJob(ctx context.Context, pool *pgxpool.Pool, jobID, userID, userName string) (*BillRecord, error) {
	tx, err := pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	// Return existing bill if already generated (idempotent)
	var existingID string
	if err := tx.QueryRow(ctx, `SELECT id FROM bills WHERE job_id=$1`, jobID).Scan(&existingID); err == nil {
		_ = tx.Rollback(ctx)
		return GetBillByID(ctx, pool, existingID)
	}

	var (
		farmerID, farmerName, farmerPhone, farmerLang, villageName, fieldLabel string
		productID, productName, billingUnit, jobStatus                         string
		baseRatePaise                                                          int64
		groupID                                                                *string
		machineCode, operatorName                                              string
		actualEnd                                                              *time.Time
		startMeter, endMeter                                                   float64
		areaRecorded, farmerClaimed, resolvedArea, resolvedHours               *float64
		photoURL, confirmation, resolutionNote                                 string
	)
	err = tx.QueryRow(ctx, `
		SELECT
			br.farmer_id, f.name, f.phone, f.language, v.name, fl.label,
			p.id, p.name, p.billing_unit, p.base_rate_paise, br.group_id,
			j.status, COALESCE(m.code, ''), COALESCE(op.name, ''), j.actual_end,
			COALESCE((SELECT value::float8 FROM meter_readings mr WHERE mr.job_id=j.id AND mr.kind='START'), 0),
			COALESCE((SELECT value::float8 FROM meter_readings mr WHERE mr.job_id=j.id AND mr.kind='END'), 0),
			jm.area_acres_recorded::float8, jm.farmer_claimed_acres::float8,
			jm.resolved_area_acres::float8, jm.resolved_hours::float8,
			COALESCE(jm.photo_url, ''), COALESCE(jm.farmer_confirmation, 'PENDING'), COALESCE(jm.resolution_note, '')
		FROM jobs j
		JOIN booking_requests br ON br.id = j.request_id
		JOIN farmers f ON f.id = br.farmer_id
		JOIN villages v ON v.id = f.village_id
		JOIN fields fl ON fl.id = br.field_id
		JOIN products p ON p.id = br.product_id
		LEFT JOIN machines m ON m.id = j.machine_id
		LEFT JOIN operators op ON op.id = j.operator_id
		LEFT JOIN job_measurements jm ON jm.job_id = j.id
		WHERE j.id = $1
	`, jobID).Scan(
		&farmerID, &farmerName, &farmerPhone, &farmerLang, &villageName, &fieldLabel,
		&productID, &productName, &billingUnit, &baseRatePaise, &groupID,
		&jobStatus, &machineCode, &operatorName, &actualEnd,
		&startMeter, &endMeter,
		&areaRecorded, &farmerClaimed, &resolvedArea, &resolvedHours,
		&photoURL, &confirmation, &resolutionNote,
	)
	if err != nil {
		return nil, fmt.Errorf("NOT_FOUND: job not found")
	}

	// BR-B-1: only CONFIRMED or RESOLVED jobs can be billed
	if jobStatus != "CONFIRMED" && jobStatus != "RESOLVED" {
		return nil, fmt.Errorf("INVALID_STATE: bill can only be generated for CONFIRMED or RESOLVED jobs (current: %s)", jobStatus)
	}

	// Check active group rate (BR-B-3)
	ratePaise := baseRatePaise
	rateSource := "STANDARD"
	now := time.Now().UTC()
	var groupRate int64
	gErr := tx.QueryRow(ctx, `
		SELECT rci.rate_paise
		FROM group_members gm
		JOIN farmer_groups fg ON fg.id = gm.group_id
		JOIN rate_card_items rci ON rci.rate_card_id = fg.agreed_rate_card_id
		WHERE gm.farmer_id = $1
		  AND rci.product_id = $2
		  AND fg.valid_from <= CURRENT_DATE
		  AND fg.valid_to >= CURRENT_DATE
		ORDER BY rci.rate_paise ASC
		LIMIT 1
	`, farmerID, productID).Scan(&groupRate)
	if gErr == nil && groupRate > 0 {
		ratePaise = groupRate
		rateSource = "GROUP"
	} else if groupID != nil {
		gErr2 := tx.QueryRow(ctx, `
			SELECT rci.rate_paise
			FROM farmer_groups fg
			JOIN rate_card_items rci ON rci.rate_card_id = fg.agreed_rate_card_id
			WHERE fg.id = $1 AND rci.product_id = $2 AND fg.valid_from <= CURRENT_DATE AND fg.valid_to >= CURRENT_DATE
		`, *groupID, productID).Scan(&groupRate)
		if gErr2 == nil && groupRate > 0 {
			ratePaise = groupRate
			rateSource = "GROUP"
		}
	}

	// Calculate non-billable hours from approved/non-billable job_events (BR-M-4)
	var nonBillableMins float64
	_ = tx.QueryRow(ctx, `
		SELECT COALESCE(SUM(EXTRACT(EPOCH FROM (COALESCE(ended_at, now()) - started_at)) / 60.0), 0)
		FROM job_events
		WHERE job_id = $1 AND billable = false AND event_type IN ('STUCK', 'WAITING_FARMER', 'BREAKDOWN', 'WEATHER')
	`, jobID).Scan(&nonBillableMins)
	nonBillableHours := domain.Round2(nonBillableMins / 60.0)

	var qty float64
	var desc string
	switch billingUnit {
	case "HOUR":
		if resolvedHours != nil {
			qty = *resolvedHours
		} else {
			qty = domain.CalculateBillableHours(startMeter, endMeter, nonBillableHours)
		}
		desc = fmt.Sprintf("%s — %s (%.2f - %.2f h, non-billable %.2f h)", productName, fieldLabel, startMeter, endMeter, nonBillableHours)
	case "ACRE":
		// BR-M-3: confirmed operator-recorded area (or manager resolution), NEVER farmer's unconfirmed claim
		if resolvedArea != nil {
			qty = *resolvedArea
		} else if areaRecorded != nil {
			qty = *areaRecorded
		}
		desc = fmt.Sprintf("%s — %s (%.2f acres confirmed)", productName, fieldLabel, qty)
	default:
		qty = 1
		desc = fmt.Sprintf("%s — %s", productName, fieldLabel)
	}

	// C2: Refuse zero-quantity bills so jobs can never be silently marked BILLED at ₹0
	if qty <= 0 {
		return nil, fmt.Errorf("ZERO_QUANTITY_BILL: billable quantity is %.2f; confirm valid acres/hours or resolve dispute first", qty)
	}

	subtotal := domain.ComputeLineAmountPaise(qty, ratePaise)
	if subtotal <= 0 {
		return nil, fmt.Errorf("ZERO_QUANTITY_BILL: calculated bill subtotal is ₹0")
	}
	// BR-B-2: tax rate configurable defaulting to 0% (No GST on agricultural machinery hire)
	taxRate := GetConfigFloat(ctx, pool, "gst_rate_percent", 0)
	taxPaise := int64(0)
	taxNote := domain.NoGSTNote
	if taxRate > 0 {
		taxPaise = int64(float64(subtotal) * taxRate / 100.0)
		taxNote = fmt.Sprintf("GST @ %.2f%% applied", taxRate)
	}
	total := subtotal + taxPaise

	lines := []domain.BillLine{
		{
			Description: desc,
			Quantity:    qty,
			Unit:        billingUnit,
			RatePaise:   ratePaise,
			AmountPaise: subtotal,
		},
	}
	linesJSON, _ := json.Marshal(lines)

	evidence := map[string]any{
		"field":                fieldLabel,
		"machine":              machineCode,
		"operator":             operatorName,
		"start_meter":          startMeter,
		"end_meter":            endMeter,
		"non_billable_hours":   nonBillableHours,
		"area_acres_recorded":  areaRecorded,
		"farmer_claimed_acres": farmerClaimed,
		"resolved_area_acres":  resolvedArea,
		"resolved_hours":       resolvedHours,
		"resolution_note":      resolutionNote,
		"confirmation_status":  confirmation,
		"photo_url":            photoURL,
	}
	evidenceJSON, _ := json.Marshal(evidence)

	billNo, err := NextBillNumber(ctx, tx, "DAR")
	if err != nil {
		return nil, err
	}
	dueDays := int(GetConfigFloat(ctx, pool, "default_bill_due_days", 15))
	dueDate := now.Add(time.Duration(dueDays) * 24 * time.Hour).Format("2006-01-02")

	var billID string
	err = tx.QueryRow(ctx, `
		INSERT INTO bills (
			bill_number, farmer_id, job_id, kind, lines,
			subtotal_paise, tax_rate_percent, tax_paise, total_paise,
			paid_paise, tax_note, rate_source, evidence, status, due_date, issued_at, issued_by
		) VALUES ($1, $2, $3, 'JOB', $4::jsonb, $5, $6, $7, $8, 0, $9, $10, $11::jsonb, 'ISSUED', $12, $13, $14)
		RETURNING id
	`, billNo, farmerID, jobID, string(linesJSON), subtotal, taxRate, taxPaise, total, taxNote, rateSource, string(evidenceJSON), dueDate, now, nullableUUID(userID)).Scan(&billID)
	if err != nil {
		return nil, err
	}

	// Append-only ledger debit entry
	_, err = tx.Exec(ctx, `
		INSERT INTO ledger_entries (farmer_id, bill_id, entry_kind, debit_paise, credit_paise, description, occurred_at)
		VALUES ($1, $2, 'BILL', $3, 0, $4, $5)
	`, farmerID, billID, total, fmt.Sprintf("Bill %s (%s)", billNo, productName), now)
	if err != nil {
		return nil, err
	}

	_, err = tx.Exec(ctx, `UPDATE jobs SET status='BILLED', updated_at=$1 WHERE id=$2`, now, jobID)
	if err != nil {
		return nil, err
	}

	_ = WriteAuditTx(ctx, tx, "bill", billID, "BILL_ISSUED", nil, map[string]any{
		"bill_number": billNo, "total_paise": total, "rate_source": rateSource, "qty": qty,
	}, userID, userName, "Auto-generated from confirmed job")

	amtStr := fmt.Sprintf("%.2f", float64(total)/100.0)
	msg := FormatTemplate("BILL_ISSUED", farmerLang, map[string]string{
		"bill_no": billNo,
		"amount":  amtStr,
		"link":    fmt.Sprintf("/f/bill/%s", billID),
	})
	_ = LogNotificationTx(ctx, tx, farmerPhone, "FARMER", "WHATSAPP", "BILL_ISSUED", farmerLang, msg, map[string]any{"bill_id": billID, "bill_no": billNo})

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return GetBillByID(ctx, pool, billID)
}

// AdjustBill creates a credit note / adjustment entry instead of mutating the posted bill (BR-B-4, T15).
func AdjustBill(ctx context.Context, pool *pgxpool.Pool, billID string, adjustmentPaise int64, reason, userID, userName string) (*BillRecord, error) {
	if reason == "" {
		return nil, fmt.Errorf("VALIDATION_ERROR: adjustment reason is mandatory")
	}
	if adjustmentPaise == 0 {
		return nil, fmt.Errorf("VALIDATION_ERROR: adjustment amount must be non-zero")
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var farmerID, origNo, origStatus string
	if err := tx.QueryRow(ctx, `SELECT farmer_id, bill_number, status FROM bills WHERE id=$1`, billID).Scan(&farmerID, &origNo, &origStatus); err != nil {
		return nil, fmt.Errorf("NOT_FOUND: bill not found")
	}

	adjNo, err := NextBillNumber(ctx, tx, "CN")
	if err != nil {
		return nil, err
	}
	// Convention: negative adjustmentPaise is a credit note reducing farmer balance; positive adds a debit.
	lines := []domain.BillLine{
		{
			Description: fmt.Sprintf("Adjustment to %s: %s", origNo, reason),
			Quantity:    1,
			Unit:        "ADJUSTMENT",
			RatePaise:   adjustmentPaise,
			AmountPaise: adjustmentPaise,
		},
	}
	linesJSON, _ := json.Marshal(lines)
	now := time.Now().UTC()

	var adjID string
	err = tx.QueryRow(ctx, `
		INSERT INTO bills (
			bill_number, farmer_id, kind, related_bill_id, lines,
			subtotal_paise, tax_rate_percent, tax_paise, total_paise,
			tax_note, rate_source, status, due_date, issued_at, issued_by, reason
		) VALUES ($1, $2, 'ADJUSTMENT', $3, $4::jsonb, $5, 0, 0, $5, $6, 'MANUAL', 'ISSUED', CURRENT_DATE, $7, $8, $9)
		RETURNING id
	`, adjNo, farmerID, billID, string(linesJSON), adjustmentPaise, domain.NoGSTNote, now, nullableUUID(userID), reason).Scan(&adjID)
	if err != nil {
		return nil, err
	}

	var debit, credit int64
	if adjustmentPaise > 0 {
		debit = adjustmentPaise
	} else {
		credit = -adjustmentPaise
	}
	_, err = tx.Exec(ctx, `
		INSERT INTO ledger_entries (farmer_id, bill_id, entry_kind, debit_paise, credit_paise, description, occurred_at)
		VALUES ($1, $2, 'ADJUSTMENT', $3, $4, $5, $6)
	`, farmerID, adjID, debit, credit, fmt.Sprintf("Adjustment %s for %s: %s", adjNo, origNo, reason), now)
	if err != nil {
		return nil, err
	}

	_, _ = tx.Exec(ctx, `UPDATE bills SET status='ADJUSTED' WHERE id=$1 AND status='ISSUED'`, billID)
	_ = WriteAuditTx(ctx, tx, "bill", billID, "BILL_ADJUSTED", map[string]any{"status": origStatus}, map[string]any{"credit_note": adjNo, "amount_paise": adjustmentPaise}, userID, userName, reason)

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return GetBillByID(ctx, pool, adjID)
}

func RecordPayment(ctx context.Context, pool *pgxpool.Pool, farmerID string, billID *string, mode string, amountPaise int64, reference, note, userID, userName string) (string, error) {
	if amountPaise <= 0 {
		return "", fmt.Errorf("VALIDATION_ERROR: payment amount must be positive")
	}
	if mode == "CREDIT" {
		return "", fmt.Errorf("VALIDATION_ERROR: CREDIT is recorded on bill dues; record CASH, UPI, or BANK_TRANSFER when payment is received")
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		return "", err
	}
	defer tx.Rollback(ctx)

	now := time.Now().UTC()
	var paymentID string
	err = tx.QueryRow(ctx, `
		INSERT INTO payments (farmer_id, bill_id, entry_type, mode, amount_paise, reference, note, recorded_by, paid_at)
		VALUES ($1, $2, 'PAYMENT', $3, $4, $5, $6, $7, $8)
		RETURNING id
	`, farmerID, billID, mode, amountPaise, reference, note, nullableUUID(userID), now).Scan(&paymentID)
	if err != nil {
		return "", err
	}

	// Ledger credit entry (append-only)
	desc := fmt.Sprintf("Payment (%s)", mode)
	if reference != "" {
		desc += " ref " + reference
	}
	_, err = tx.Exec(ctx, `
		INSERT INTO ledger_entries (farmer_id, bill_id, payment_id, entry_kind, debit_paise, credit_paise, description, occurred_at)
		VALUES ($1, $2, $3, 'PAYMENT', 0, $4, $5, $6)
	`, farmerID, billID, paymentID, amountPaise, desc, now)
	if err != nil {
		return "", err
	}

	// Allocate payment to target bill or oldest open bills (FR-H-8)
	remaining := amountPaise
	if billID != nil && *billID != "" {
		var total, paid int64
		var jobID *string
		if err := tx.QueryRow(ctx, `SELECT total_paise, paid_paise, job_id FROM bills WHERE id=$1 AND total_paise > 0`, *billID).Scan(&total, &paid, &jobID); err == nil {
			alloc := total - paid
			if alloc > remaining {
				alloc = remaining
			}
			if alloc > 0 {
				newPaid := paid + alloc
				newStatus := "PARTIALLY_PAID"
				if newPaid >= total {
					newStatus = "PAID"
				}
				_, _ = tx.Exec(ctx, `UPDATE bills SET paid_paise=$1, status=$2 WHERE id=$3`, newPaid, newStatus, *billID)
				if newStatus == "PAID" && jobID != nil {
					_, _ = tx.Exec(ctx, `UPDATE jobs SET status='PAID', updated_at=$1 WHERE id=$2`, now, *jobID)
				}
				remaining -= alloc
			}
		}
	}
	if remaining > 0 {
		rows, err := tx.Query(ctx, `
			SELECT id, total_paise, paid_paise, job_id FROM bills
			WHERE farmer_id=$1 AND total_paise > paid_paise AND total_paise > 0
			ORDER BY issued_at ASC
		`, farmerID)
		if err == nil {
			type bItem struct {
				id          string
				total, paid int64
				jobID       *string
			}
			list := make([]bItem, 0)
			for rows.Next() {
				var it bItem
				if rows.Scan(&it.id, &it.total, &it.paid, &it.jobID) == nil {
					list = append(list, it)
				}
			}
			rows.Close()
			for _, it := range list {
				if remaining <= 0 {
					break
				}
				alloc := it.total - it.paid
				if alloc > remaining {
					alloc = remaining
				}
				newPaid := it.paid + alloc
				newStatus := "PARTIALLY_PAID"
				if newPaid >= it.total {
					newStatus = "PAID"
				}
				_, _ = tx.Exec(ctx, `UPDATE bills SET paid_paise=$1, status=$2 WHERE id=$3`, newPaid, newStatus, it.id)
				if newStatus == "PAID" && it.jobID != nil {
					_, _ = tx.Exec(ctx, `UPDATE jobs SET status='PAID', updated_at=$1 WHERE id=$2`, now, *it.jobID)
				}
				remaining -= alloc
			}
		}
	}

	_ = WriteAuditTx(ctx, tx, "payment", paymentID, "PAYMENT_RECORDED", nil, map[string]any{
		"farmer_id": farmerID, "mode": mode, "amount_paise": amountPaise, "reference": reference,
	}, userID, userName, note)

	if err := tx.Commit(ctx); err != nil {
		return "", err
	}
	return paymentID, nil
}

func ReversePayment(ctx context.Context, pool *pgxpool.Pool, paymentID, reason, userID, userName string) (string, error) {
	if reason == "" {
		return "", fmt.Errorf("VALIDATION_ERROR: reversal reason is required")
	}
	tx, err := pool.Begin(ctx)
	if err != nil {
		return "", err
	}
	defer tx.Rollback(ctx)

	var farmerID, mode, entryType string
	var billID *string
	var amount int64
	err = tx.QueryRow(ctx, `SELECT farmer_id, bill_id, mode, entry_type, amount_paise FROM payments WHERE id=$1`, paymentID).Scan(&farmerID, &billID, &mode, &entryType, &amount)
	if err != nil {
		return "", fmt.Errorf("NOT_FOUND: payment not found")
	}
	if entryType != "PAYMENT" {
		return "", fmt.Errorf("INVALID_STATE: cannot reverse a reversal entry")
	}

	now := time.Now().UTC()
	var revID string
	err = tx.QueryRow(ctx, `
		INSERT INTO payments (farmer_id, bill_id, entry_type, reverses_payment_id, mode, amount_paise, note, recorded_by, paid_at)
		VALUES ($1, $2, 'REVERSAL', $3, $4, $5, $6, $7, $8)
		RETURNING id
	`, farmerID, billID, paymentID, mode, amount, reason, nullableUUID(userID), now).Scan(&revID)
	if err != nil {
		return "", fmt.Errorf("CONFLICT: payment already reversed")
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO ledger_entries (farmer_id, bill_id, payment_id, entry_kind, debit_paise, credit_paise, description, occurred_at)
		VALUES ($1, $2, $3, 'REVERSAL', $4, 0, $5, $6)
	`, farmerID, billID, revID, amount, "Payment reversal: "+reason, now)
	if err != nil {
		return "", err
	}

	if billID != nil {
		var paid, total int64
		if err := tx.QueryRow(ctx, `SELECT paid_paise, total_paise FROM bills WHERE id=$1`, *billID).Scan(&paid, &total); err == nil {
			newPaid := paid - amount
			if newPaid < 0 {
				newPaid = 0
			}
			newStatus := "ISSUED"
			if newPaid > 0 && newPaid < total {
				newStatus = "PARTIALLY_PAID"
			}
			_, _ = tx.Exec(ctx, `UPDATE bills SET paid_paise=$1, status=$2 WHERE id=$3`, newPaid, newStatus, *billID)
		}
	}

	_ = WriteAuditTx(ctx, tx, "payment", paymentID, "PAYMENT_REVERSED", nil, map[string]any{"reversal_id": revID, "amount_paise": amount}, userID, userName, reason)
	if err := tx.Commit(ctx); err != nil {
		return "", err
	}
	return revID, nil
}

func GetBillByID(ctx context.Context, pool *pgxpool.Pool, billID string) (*BillRecord, error) {
	var b BillRecord
	var linesRaw, evRaw []byte
	var dueDate time.Time
	err := pool.QueryRow(ctx, `
		SELECT
			bl.id, bl.bill_number, bl.farmer_id, f.name, v.name,
			bl.job_id, bl.tool_rental_id, bl.kind, bl.related_bill_id,
			bl.lines, bl.subtotal_paise, bl.tax_rate_percent::float8, bl.tax_paise,
			bl.total_paise, bl.paid_paise, bl.tax_note, bl.rate_source, bl.evidence,
			bl.status, bl.due_date, bl.issued_at, bl.reason
		FROM bills bl
		JOIN farmers f ON f.id = bl.farmer_id
		JOIN villages v ON v.id = f.village_id
		WHERE bl.id = $1
	`, billID).Scan(
		&b.ID, &b.BillNumber, &b.FarmerID, &b.FarmerName, &b.VillageName,
		&b.JobID, &b.ToolRentalID, &b.Kind, &b.RelatedBillID,
		&linesRaw, &b.SubtotalPaise, &b.TaxRatePercent, &b.TaxPaise,
		&b.TotalPaise, &b.PaidPaise, &b.TaxNote, &b.RateSource, &evRaw,
		&b.Status, &dueDate, &b.IssuedAt, &b.Reason,
	)
	if err != nil {
		return nil, err
	}
	_ = json.Unmarshal(linesRaw, &b.Lines)
	_ = json.Unmarshal(evRaw, &b.Evidence)
	if b.Evidence == nil {
		b.Evidence = map[string]any{}
	}
	b.BalancePaise = b.TotalPaise - b.PaidPaise
	if b.TotalPaise < 0 {
		b.BalancePaise = 0
	}
	b.DueDate = dueDate.Format("2006-01-02")
	return &b, nil
}
