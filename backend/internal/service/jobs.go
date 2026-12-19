package service

import (
	"context"
	"crypto/rand"
	"fmt"
	"math/big"
	"time"

	"dharti-agri-rentals/backend/internal/domain"
	"github.com/jackc/pgx/v5/pgxpool"
)

func StartJob(ctx context.Context, pool *pgxpool.Pool, jobID string, meterValue float64, lat, lng *float64, photoURL, userID string) error {
	if meterValue < 0 {
		return fmt.Errorf("VALIDATION_ERROR: meter value cannot be negative")
	}
	tx, err := pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	var reqID, status string
	var machineID *string
	err = tx.QueryRow(ctx, `SELECT request_id, status, machine_id FROM jobs WHERE id=$1`, jobID).Scan(&reqID, &status, &machineID)
	if err != nil {
		return fmt.Errorf("NOT_FOUND: job not found")
	}
	if status != "PLANNED" && status != "DISPATCHED" && status != "PAUSED" {
		return fmt.Errorf("INVALID_STATE: cannot start job in status %s", status)
	}

	now := time.Now().UTC()
	_, err = tx.Exec(ctx, `
		INSERT INTO meter_readings (job_id, kind, value, lat, lng, photo_url, recorded_by, recorded_at)
		VALUES ($1, 'START', $2, $3, $4, $5, $6, $7)
		ON CONFLICT (job_id, kind) DO NOTHING
	`, jobID, meterValue, lat, lng, nullableUUID(photoURL), nullableUUID(userID), now)
	if err != nil {
		return err
	}

	_, err = tx.Exec(ctx, `
		UPDATE jobs SET status='STARTED', actual_start=COALESCE(actual_start, $1), start_lat=COALESCE(start_lat, $2), start_lng=COALESCE(start_lng, $3), updated_at=$1
		WHERE id=$4
	`, now, lat, lng, jobID)
	if err != nil {
		return err
	}
	_, _ = tx.Exec(ctx, `UPDATE booking_requests SET status='IN_PROGRESS', updated_at=$1 WHERE id=$2`, now, reqID)
	if machineID != nil {
		_, _ = tx.Exec(ctx, `UPDATE machines SET status='IN_USE', updated_at=$1 WHERE id=$2 AND status='AVAILABLE'`, now, *machineID)
	}
	return tx.Commit(ctx)
}

type EndJobResult struct {
	Flagged       bool    `json:"flagged"`
	FlagReason    string  `json:"flag_reason,omitempty"`
	DeltaHours    float64 `json:"delta_hours"`
	ConfirmSentTo string  `json:"confirm_sent_to,omitempty"`
	OTPRequired   bool    `json:"otp_required"`
}

func generate4DigitOTP() string {
	n, err := rand.Int(rand.Reader, big.NewInt(9000))
	if err != nil {
		return "4821"
	}
	return fmt.Sprintf("%04d", 1000+n.Int64())
}

func lookupMechanicPhone(ctx context.Context, pool *pgxpool.Pool) string {
	var ph string
	if err := pool.QueryRow(ctx, `SELECT phone FROM users WHERE role='MECHANIC' AND active=true ORDER BY created_at ASC LIMIT 1`).Scan(&ph); err == nil && ph != "" {
		return ph
	}
	return "mechanic-unassigned"
}

func EndJob(ctx context.Context, pool *pgxpool.Pool, jobID string, endMeter float64, areaAcres float64, photoURL string, farmerClaimedAcres *float64, userID string) (*EndJobResult, error) {
	if endMeter < 0 || areaAcres < 0 {
		return nil, fmt.Errorf("VALIDATION_ERROR: meter and area cannot be negative")
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var (
		reqID, status, farmerPhone, farmerLang, productCode, productName, billingUnit string
		machineID                                                                     *string
		actualStart                                                                   *time.Time
		startMeter                                                                    float64
	)
	err = tx.QueryRow(ctx, `
		SELECT j.request_id, j.status, j.machine_id, j.actual_start,
		       f.phone, f.language, p.code, p.name, p.billing_unit,
		       COALESCE((SELECT mr.value::float8 FROM meter_readings mr WHERE mr.job_id=j.id AND mr.kind='START'), 0)
		FROM jobs j
		JOIN booking_requests br ON br.id = j.request_id
		JOIN farmers f ON f.id = br.farmer_id
		JOIN products p ON p.id = br.product_id
		WHERE j.id = $1
	`, jobID).Scan(&reqID, &status, &machineID, &actualStart, &farmerPhone, &farmerLang, &productCode, &productName, &billingUnit, &startMeter)
	if err != nil {
		return nil, fmt.Errorf("NOT_FOUND: job not found")
	}
	if status != "STARTED" && status != "PAUSED" {
		return nil, fmt.Errorf("INVALID_STATE: cannot end job in status %s", status)
	}
	// C2: Per-acre products must record positive area
	if billingUnit == "ACRE" && areaAcres <= 0 {
		return nil, fmt.Errorf("VALIDATION_ERROR: recorded area (acres) must be greater than 0 for per-acre jobs")
	}

	now := time.Now().UTC()
	var sTime time.Time
	if actualStart != nil {
		sTime = *actualStart
	}
	valid, flagged, reason := domain.CalculateMeterSanity(startMeter, endMeter, sTime, now)
	if !valid {
		return nil, fmt.Errorf("INVALID_METER: %s", reason)
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO meter_readings (job_id, kind, value, flagged, flag_reason, photo_url, recorded_by, recorded_at)
		VALUES ($1, 'END', $2, $3, $4, $5, $6, $7)
		ON CONFLICT (job_id, kind) DO UPDATE SET value=EXCLUDED.value, flagged=EXCLUDED.flagged, flag_reason=EXCLUDED.flag_reason, photo_url=COALESCE(EXCLUDED.photo_url, meter_readings.photo_url), recorded_at=EXCLUDED.recorded_at
	`, jobID, endMeter, flagged, reason, nullableUUID(photoURL), nullableUUID(userID), now)
	if err != nil {
		return nil, err
	}

	// C1: Generate real 4-digit farmer confirmation OTP sent to farmer's phone (mock SMS gateway log)
	otp := generate4DigitOTP()
	otpExp := now.Add(24 * time.Hour)

	_, err = tx.Exec(ctx, `
		INSERT INTO job_measurements (job_id, area_acres_recorded, farmer_claimed_acres, photo_url, farmer_confirmation, confirm_otp, confirm_otp_expires_at, updated_at)
		VALUES ($1, $2, $3, $4, 'PENDING', $5, $6, $7)
		ON CONFLICT (job_id) DO UPDATE SET
			area_acres_recorded = EXCLUDED.area_acres_recorded,
			farmer_claimed_acres = COALESCE(EXCLUDED.farmer_claimed_acres, job_measurements.farmer_claimed_acres),
			photo_url = COALESCE(EXCLUDED.photo_url, job_measurements.photo_url),
			confirm_otp = EXCLUDED.confirm_otp,
			confirm_otp_expires_at = EXCLUDED.confirm_otp_expires_at,
			updated_at = EXCLUDED.updated_at
	`, jobID, areaAcres, farmerClaimedAcres, nullableUUID(photoURL), otp, otpExp, now)
	if err != nil {
		return nil, err
	}

	_, err = tx.Exec(ctx, `UPDATE jobs SET status='ENDED', actual_end=$1, updated_at=$1 WHERE id=$2`, now, jobID)
	if err != nil {
		return nil, err
	}

	delta := domain.Round2(endMeter - startMeter)
	// Update machine engine hours (append-only engine_hour_logs) + soft service alert (FR-G-1, FR-G-3, C15)
	if machineID != nil && delta > 0 && !flagged {
		var prevHours, lastService, interval, nextService float64
		var mCode string
		if err := tx.QueryRow(ctx, `
			SELECT engine_hours::float8, last_service_hours::float8, service_interval_hours::float8, next_service_hours::float8, code
			FROM machines WHERE id=$1
		`, *machineID).Scan(&prevHours, &lastService, &interval, &nextService, &mCode); err == nil {
			newHours := domain.Round2(prevHours + delta)
			_, _ = tx.Exec(ctx, `
				INSERT INTO engine_hour_logs (machine_id, job_id, previous_hours, delta_hours, new_hours, source, recorded_by)
				VALUES ($1, $2, $3, $4, $5, 'JOB_END', $6)
			`, *machineID, jobID, prevHours, delta, newHours, nullableUUID(userID))

			newStatus := "AVAILABLE"
			// C15: Relative threshold based on last_service + 90% of interval
			softThreshold := lastService + (interval * 0.9)
			if newHours >= softThreshold {
				newStatus = "SERVICE_DUE"
				msg := FormatTemplate("SERVICE_DUE", "en", map[string]string{
					"machine": mCode,
					"hours":   fmt.Sprintf("%.1f", newHours),
					"due":     fmt.Sprintf("%.1f", nextService),
				})
				mechPhone := lookupMechanicPhone(ctx, pool)
				_ = LogNotificationTx(ctx, tx, mechPhone, "MECHANIC", "IN_APP", "SERVICE_DUE", "en", msg, map[string]any{"machine_id": *machineID})
			}
			_, _ = tx.Exec(ctx, `
				UPDATE machines SET engine_hours=$1, status=CASE WHEN status IN ('IN_USE','AVAILABLE') THEN $2 ELSE status END, updated_at=$3
				WHERE id=$4
			`, newHours, newStatus, now, *machineID)
		}
	} else if machineID != nil {
		_, _ = tx.Exec(ctx, `UPDATE machines SET status='AVAILABLE', updated_at=$1 WHERE id=$2 AND status='IN_USE'`, now, *machineID)
	}

	summary := fmt.Sprintf("%.2f acres / %.2f h", areaAcres, delta)
	if productCode == "TRACTOR_ROTAVATOR" {
		summary = fmt.Sprintf("%.2f h", delta)
	}
	msg := fmt.Sprintf("%s — Confirm OTP: %s (valid 24h)", FormatTemplate("JOB_COMPLETED", farmerLang, map[string]string{"summary": summary}), otp)
	_ = LogNotificationTx(ctx, tx, farmerPhone, "FARMER", "SMS", "JOB_COMPLETED", farmerLang, msg, map[string]any{"job_id": jobID, "product": productName, "otp_delivered": true})

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return &EndJobResult{
		Flagged:       flagged,
		FlagReason:    reason,
		DeltaHours:    delta,
		ConfirmSentTo: farmerPhone,
		OTPRequired:   true,
	}, nil
}

type ConfirmJobInput struct {
	JobID          string
	Method         string // OTP | FARMER_LINK | MANAGER_OVERRIDE
	OTP            string
	OverrideReason string
	UserID         string
	UserName       string
	UserRole       string
}

// ConfirmJob enforces C1 (proof required: OTP, signed farmer link, or audited manager override)
// and C2 (job MUST be ENDED with a real job_measurements row before confirming).
func ConfirmJob(ctx context.Context, pool *pgxpool.Pool, in ConfirmJobInput) error {
	tx, err := pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	var (
		reqID, farmerID, fieldID, fieldLabel, farmerPhone, farmerLang, productCode, status string
		savedOTP                                                                           *string
		otpExp                                                                             *time.Time
		hasMeasurement                                                                     bool
	)
	err = tx.QueryRow(ctx, `
		SELECT j.request_id, j.status, br.farmer_id, br.field_id, fl.label, f.phone, f.language, p.code,
		       jm.confirm_otp, jm.confirm_otp_expires_at, (jm.job_id IS NOT NULL)
		FROM jobs j
		JOIN booking_requests br ON br.id = j.request_id
		JOIN fields fl ON fl.id = br.field_id
		JOIN farmers f ON f.id = br.farmer_id
		JOIN products p ON p.id = br.product_id
		LEFT JOIN job_measurements jm ON jm.job_id = j.id
		WHERE j.id = $1
	`, in.JobID).Scan(&reqID, &status, &farmerID, &fieldID, &fieldLabel, &farmerPhone, &farmerLang, &productCode, &savedOTP, &otpExp, &hasMeasurement)
	if err != nil {
		return fmt.Errorf("NOT_FOUND: job not found")
	}
	// C2: Reject confirm unless ENDED and measurement exists
	if status != "ENDED" {
		return fmt.Errorf("INVALID_STATE: job must be ENDED before confirmation (current status: %s)", status)
	}
	if !hasMeasurement {
		return fmt.Errorf("INVALID_STATE: no recorded measurement exists for this job")
	}

	now := time.Now().UTC()
	method := in.Method
	if method == "" {
		method = "OTP"
	}

	switch method {
	case "OTP":
		if savedOTP == nil || *savedOTP == "" {
			return fmt.Errorf("VALIDATION_ERROR: no OTP issued for this job")
		}
		if otpExp != nil && now.After(*otpExp) {
			return fmt.Errorf("VALIDATION_ERROR: confirmation OTP expired")
		}
		if in.OTP == "" || in.OTP != *savedOTP {
			return fmt.Errorf("INVALID_OTP: farmer confirmation OTP does not match")
		}
	case "FARMER_LINK":
		// Caller (handlePublicConfirmJob) must already have verified the signed FARMER_CONFIRM JWT
	case "MANAGER_OVERRIDE":
		if in.UserRole != domain.RoleOwner && in.UserRole != domain.RoleManager {
			return fmt.Errorf("FORBIDDEN: only Owner or Manager can override farmer confirmation")
		}
		if len(in.OverrideReason) < 5 {
			return fmt.Errorf("VALIDATION_ERROR: mandatory reason (min 5 chars) required for manager confirmation override")
		}
	default:
		return fmt.Errorf("VALIDATION_ERROR: invalid confirmation method (expected OTP, FARMER_LINK, or MANAGER_OVERRIDE)")
	}

	tag, err := tx.Exec(ctx, `
		UPDATE job_measurements
		SET farmer_confirmation='CONFIRMED', confirmed_at=$1, confirmation_method=$2,
		    confirmed_by_role=$3, override_reason=$4,
		    confirm_token_used=CASE WHEN $2='FARMER_LINK' THEN true ELSE confirm_token_used END,
		    updated_at=$1
		WHERE job_id=$5
	`, now, method, in.UserRole, in.OverrideReason, in.JobID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return fmt.Errorf("INVALID_STATE: measurement row missing")
	}

	_, err = tx.Exec(ctx, `UPDATE jobs SET status='CONFIRMED', updated_at=$1 WHERE id=$2`, now, in.JobID)
	if err != nil {
		return err
	}
	_, _ = tx.Exec(ctx, `UPDATE booking_requests SET status='COMPLETED', updated_at=$1 WHERE id=$2`, now, reqID)

	// BR-F-1 (T14): When a Combine Harvester job completes, auto-create a Straw Reaper suggestion
	if productCode == "COMBINE_HARVESTER" {
		var reaperProdID string
		if err := tx.QueryRow(ctx, `SELECT id FROM products WHERE code='STRAW_REAPER'`).Scan(&reaperProdID); err == nil {
			days := int(GetConfigFloat(ctx, pool, "straw_reaper_window_days", 14))
			expires := now.Add(time.Duration(days) * 24 * time.Hour)
			reason := "Prevent stubble burning to protect MSP sales & government benefits"
			_, _ = tx.Exec(ctx, `
				INSERT INTO seasonal_followups (source_job_id, farmer_id, field_id, suggested_product_id, reason, expires_at, status)
				VALUES ($1, $2, $3, $4, $5, $6, 'SUGGESTED')
				ON CONFLICT (source_job_id) DO NOTHING
			`, in.JobID, farmerID, fieldID, reaperProdID, reason, expires)

			msg := FormatTemplate("STRAW_REAPER_SUGGESTION", farmerLang, map[string]string{
				"field": fieldLabel,
				"days":  fmt.Sprintf("%d", days),
			})
			_ = LogNotificationTx(ctx, tx, farmerPhone, "FARMER", "WHATSAPP", "STRAW_REAPER_SUGGESTION", farmerLang, msg, map[string]any{"source_job_id": in.JobID, "field_id": fieldID})
		}
	}

	auditNote := "Farmer confirmed job via " + method
	if in.OverrideReason != "" {
		auditNote = in.OverrideReason
	}
	_ = WriteAuditTx(ctx, tx, "job", in.JobID, "JOB_CONFIRMED", nil, map[string]any{"method": method, "role": in.UserRole}, in.UserID, in.UserName, auditNote)
	return tx.Commit(ctx)
}

func DisputeJob(ctx context.Context, pool *pgxpool.Pool, jobID, reason string, claimedAcres *float64, userID, userName string) error {
	if reason == "" {
		return fmt.Errorf("VALIDATION_ERROR: dispute reason is required")
	}
	tx, err := pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	var reqID string
	if err := tx.QueryRow(ctx, `SELECT request_id FROM jobs WHERE id=$1`, jobID).Scan(&reqID); err != nil {
		return fmt.Errorf("NOT_FOUND: job not found")
	}
	now := time.Now().UTC()
	_, err = tx.Exec(ctx, `
		UPDATE job_measurements
		SET farmer_confirmation='DISPUTED', dispute_reason=$1, farmer_claimed_acres=COALESCE($2, farmer_claimed_acres), updated_at=$3
		WHERE job_id=$4
	`, reason, claimedAcres, now, jobID)
	if err != nil {
		return err
	}
	_, err = tx.Exec(ctx, `UPDATE jobs SET status='DISPUTED', updated_at=$1 WHERE id=$2`, now, jobID)
	if err != nil {
		return err
	}
	_, _ = tx.Exec(ctx, `UPDATE booking_requests SET status='DISPUTED', updated_at=$1 WHERE id=$2`, now, reqID)
	_ = WriteAuditTx(ctx, tx, "job", jobID, "JOB_DISPUTED", nil, map[string]any{"reason": reason, "farmer_claimed_acres": claimedAcres}, userID, userName, reason)
	return tx.Commit(ctx)
}

func ResolveDispute(ctx context.Context, pool *pgxpool.Pool, jobID string, resolvedArea *float64, resolvedHours *float64, note, userID, userName string) error {
	if note == "" {
		return fmt.Errorf("VALIDATION_ERROR: resolution note is required")
	}
	tx, err := pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	var reqID, farmerID, fieldID, fieldLabel, farmerPhone, farmerLang, productCode string
	if err := tx.QueryRow(ctx, `
		SELECT j.request_id, br.farmer_id, br.field_id, fl.label, f.phone, f.language, p.code
		FROM jobs j
		JOIN booking_requests br ON br.id = j.request_id
		JOIN fields fl ON fl.id = br.field_id
		JOIN farmers f ON f.id = br.farmer_id
		JOIN products p ON p.id = br.product_id
		WHERE j.id = $1
	`, jobID).Scan(&reqID, &farmerID, &fieldID, &fieldLabel, &farmerPhone, &farmerLang, &productCode); err != nil {
		return fmt.Errorf("NOT_FOUND: job not found")
	}

	now := time.Now().UTC()
	_, err = tx.Exec(ctx, `
		UPDATE job_measurements
		SET resolved_area_acres=$1, resolved_hours=$2, resolution_note=$3, resolved_by=$4, resolved_at=$5, updated_at=$5
		WHERE job_id=$6
	`, resolvedArea, resolvedHours, note, nullableUUID(userID), now, jobID)
	if err != nil {
		return err
	}
	_, err = tx.Exec(ctx, `UPDATE jobs SET status='RESOLVED', updated_at=$1 WHERE id=$2`, now, jobID)
	if err != nil {
		return err
	}
	_, _ = tx.Exec(ctx, `UPDATE booking_requests SET status='COMPLETED', updated_at=$1 WHERE id=$2`, now, reqID)

	if productCode == "COMBINE_HARVESTER" {
		var reaperProdID string
		if err := tx.QueryRow(ctx, `SELECT id FROM products WHERE code='STRAW_REAPER'`).Scan(&reaperProdID); err == nil {
			days := int(GetConfigFloat(ctx, pool, "straw_reaper_window_days", 14))
			_, _ = tx.Exec(ctx, `
				INSERT INTO seasonal_followups (source_job_id, farmer_id, field_id, suggested_product_id, reason, expires_at, status)
				VALUES ($1, $2, $3, $4, 'Prevent stubble burning to protect MSP sales', $5, 'SUGGESTED')
				ON CONFLICT (source_job_id) DO NOTHING
			`, jobID, farmerID, fieldID, reaperProdID, now.Add(time.Duration(days)*24*time.Hour))
		}
	}

	_ = WriteAuditTx(ctx, tx, "job", jobID, "DISPUTE_RESOLVED", nil, map[string]any{
		"resolved_area_acres": resolvedArea, "resolved_hours": resolvedHours, "note": note,
	}, userID, userName, note)
	return tx.Commit(ctx)
}
