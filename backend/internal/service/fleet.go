package service

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

type BreakdownResult struct {
	BreakdownID       string   `json:"breakdown_id"`
	MachineID         string   `json:"machine_id"`
	MachineCode       string   `json:"machine_code"`
	PausedJobIDs      []string `json:"paused_job_ids"`
	AffectedJobIDs    []string `json:"affected_job_ids"`
	NotificationsSent int      `json:"notifications_sent"`
}

// ReportBreakdown implements BR-V-3, FR-G-5, C3, C15, and T13:
// 1. Immediately sets machine to BROKEN
// 2. Separates STARTED jobs (moves to PAUSED with BREAKDOWN event so operator/manager can still end & bill partial work!)
//    from future PLANNED/DISPATCHED jobs (moves to AT_RISK with reservations flagged AT_RISK)
// 3. Looks up mechanic phone dynamically from users table and notifies mechanic + affected farmers
func ReportBreakdown(ctx context.Context, pool *pgxpool.Pool, machineID string, jobID *string, description, photoURL, userID, userName string) (*BreakdownResult, error) {
	if description == "" {
		return nil, fmt.Errorf("VALIDATION_ERROR: breakdown description is required")
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var mCode string
	if err := tx.QueryRow(ctx, `SELECT code FROM machines WHERE id=$1`, machineID).Scan(&mCode); err != nil {
		return nil, fmt.Errorf("NOT_FOUND: machine not found")
	}

	now := time.Now().UTC()
	var bdID string
	err = tx.QueryRow(ctx, `
		INSERT INTO breakdowns (machine_id, job_id, reported_by, reported_at, description, photo_url, status)
		VALUES ($1, $2, $3, $4, $5, $6, 'OPEN')
		RETURNING id
	`, machineID, jobID, nullableUUID(userID), now, description, nullableUUID(photoURL)).Scan(&bdID)
	if err != nil {
		return nil, err
	}

	_, err = tx.Exec(ctx, `UPDATE machines SET status='BROKEN', updated_at=$1 WHERE id=$2`, now, machineID)
	if err != nil {
		return nil, err
	}

	rows, err := tx.Query(ctx, `
		SELECT DISTINCT r.job_id, j.status, j.planned_start, f.phone, f.language
		FROM reservations r
		JOIN jobs j ON j.id = r.job_id
		JOIN booking_requests br ON br.id = j.request_id
		JOIN farmers f ON f.id = br.farmer_id
		WHERE r.resource_type = 'MACHINE'
		  AND r.resource_id = $1
		  AND r.status = 'ACTIVE'
		  AND upper(r.time_range) > $2
		  AND j.status IN ('PLANNED', 'DISPATCHED', 'STARTED', 'PAUSED')
	`, machineID, now)
	if err != nil {
		return nil, err
	}
	type affected struct {
		jobID  string
		status string
		start  time.Time
		phone  string
		lang   string
	}
	list := make([]affected, 0)
	for rows.Next() {
		var a affected
		if err := rows.Scan(&a.jobID, &a.status, &a.start, &a.phone, &a.lang); err == nil {
			list = append(list, a)
		}
	}
	rows.Close()

	pausedIDs := make([]string, 0)
	atRiskIDs := make([]string, 0)
	ist := time.FixedZone("IST", 5*3600+30*60)
	notifs := 0
	for _, a := range list {
		if a.status == "STARTED" || a.status == "PAUSED" {
			// C3: Pause active field job so it can still be ended & billed for partial work or reassigned
			pausedIDs = append(pausedIDs, a.jobID)
			_, _ = tx.Exec(ctx, `UPDATE jobs SET status='PAUSED', updated_at=$1 WHERE id=$2`, now, a.jobID)
			_, _ = tx.Exec(ctx, `
				INSERT INTO job_events (job_id, event_type, started_at, billable, evidence_url, note, created_by)
				VALUES ($1, 'BREAKDOWN', $2, false, $3, $4, $5)
			`, a.jobID, now, nullableUUID(photoURL), "Breakdown mid-job: "+description, nullableUUID(userID))
			msg := FormatTemplate("AT_RISK_NOTICE", a.lang, map[string]string{
				"machine": mCode,
				"slot":    "in-progress job",
			})
			_ = LogNotificationTx(ctx, tx, a.phone, "FARMER", "WHATSAPP", "AT_RISK_NOTICE", a.lang, msg, map[string]any{"job_id": a.jobID, "machine": mCode, "paused": true})
			notifs++
		} else {
			atRiskIDs = append(atRiskIDs, a.jobID)
			_, _ = tx.Exec(ctx, `UPDATE reservations SET status='AT_RISK' WHERE job_id=$1 AND status='ACTIVE'`, a.jobID)
			_, _ = tx.Exec(ctx, `UPDATE jobs SET status='AT_RISK', updated_at=$1 WHERE id=$2`, now, a.jobID)
			msg := FormatTemplate("AT_RISK_NOTICE", a.lang, map[string]string{
				"machine": mCode,
				"slot":    a.start.In(ist).Format("02 Jan 15:04 IST"),
			})
			_ = LogNotificationTx(ctx, tx, a.phone, "FARMER", "WHATSAPP", "AT_RISK_NOTICE", a.lang, msg, map[string]any{"job_id": a.jobID, "machine": mCode})
			notifs++
		}
	}

	mechPhone := lookupMechanicPhone(ctx, pool)
	mechMsg := FormatTemplate("BREAKDOWN_ALERT", "en", map[string]string{
		"machine": mCode,
		"reason":  description,
	})
	_ = LogNotificationTx(ctx, tx, mechPhone, "MECHANIC", "PUSH", "BREAKDOWN_ALERT", "en", mechMsg, map[string]any{"machine_id": machineID, "breakdown_id": bdID})
	notifs++

	_ = WriteAuditTx(ctx, tx, "machine", machineID, "BREAKDOWN_REPORTED", nil, map[string]any{
		"breakdown_id": bdID, "description": description, "paused_jobs": pausedIDs, "at_risk_jobs": atRiskIDs,
	}, userID, userName, description)

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return &BreakdownResult{
		BreakdownID:       bdID,
		MachineID:         machineID,
		MachineCode:       mCode,
		PausedJobIDs:      pausedIDs,
		AffectedJobIDs:    atRiskIDs,
		NotificationsSent: notifs,
	}, nil
}

// CancelJob implements C14: atomically cancels a job, releases all reservations, and notifies the farmer.
func CancelJob(ctx context.Context, pool *pgxpool.Pool, jobID, reason, userID, userName string) error {
	if reason == "" {
		return fmt.Errorf("VALIDATION_ERROR: cancellation reason is required")
	}
	tx, err := pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	var reqID, status, farmerPhone, farmerLang string
	err = tx.QueryRow(ctx, `
		SELECT j.request_id, j.status, f.phone, f.language
		FROM jobs j
		JOIN booking_requests br ON br.id = j.request_id
		JOIN farmers f ON f.id = br.farmer_id
		WHERE j.id = $1
	`, jobID).Scan(&reqID, &status, &farmerPhone, &farmerLang)
	if err != nil {
		return fmt.Errorf("NOT_FOUND: job not found")
	}
	if status == "BILLED" || status == "PAID" || status == "CANCELLED" {
		return fmt.Errorf("INVALID_STATE: cannot cancel job in status %s", status)
	}

	now := time.Now().UTC()
	_, _ = tx.Exec(ctx, `UPDATE reservations SET status='CANCELLED' WHERE job_id=$1 AND status IN ('ACTIVE', 'AT_RISK')`, jobID)
	_, err = tx.Exec(ctx, `UPDATE jobs SET status='CANCELLED', reschedule_reason=$1, updated_at=$2 WHERE id=$3`, reason, now, jobID)
	if err != nil {
		return err
	}
	_, _ = tx.Exec(ctx, `UPDATE booking_requests SET status='CANCELLED', updated_at=$1 WHERE id=$2`, now, reqID)

	msg := FormatTemplate("RESCHEDULED", farmerLang, map[string]string{
		"slot":   "CANCELLED",
		"reason": reason,
	})
	_ = LogNotificationTx(ctx, tx, farmerPhone, "FARMER", "SMS", "RESCHEDULED", farmerLang, msg, map[string]any{"job_id": jobID, "cancelled": true})

	_ = WriteAuditTx(ctx, tx, "job", jobID, "JOB_CANCELLED", map[string]any{"status": status}, map[string]any{"status": "CANCELLED"}, userID, userName, reason)
	return tx.Commit(ctx)
}

func LogService(ctx context.Context, pool *pgxpool.Pool, machineID string, engineHours float64, workDone, partsUsed string, costPaise int64, userID, userName string) error {
	tx, err := pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	var interval float64
	if err := tx.QueryRow(ctx, `SELECT service_interval_hours::float8 FROM machines WHERE id=$1`, machineID).Scan(&interval); err != nil {
		return fmt.Errorf("NOT_FOUND: machine not found")
	}

	now := time.Now().UTC()
	_, err = tx.Exec(ctx, `
		INSERT INTO service_records (machine_id, serviced_at, engine_hours, work_done, parts_used, cost_paise, mechanic_id)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
	`, machineID, now, engineHours, workDone, partsUsed, costPaise, nullableUUID(userID))
	if err != nil {
		return err
	}

	nextHours := engineHours + interval
	_, err = tx.Exec(ctx, `
		UPDATE machines
		SET status='AVAILABLE', last_service_hours=$1, next_service_hours=$2, last_service_date=CURRENT_DATE, updated_at=$3
		WHERE id=$4
	`, engineHours, nextHours, now, machineID)
	if err != nil {
		return err
	}

	// Resolve any open breakdowns when serviced/repaired
	_, _ = tx.Exec(ctx, `
		UPDATE breakdowns SET status='RESOLVED', resolved_at=$1, resolution_note=$2
		WHERE machine_id=$3 AND status IN ('OPEN', 'IN_REPAIR')
	`, now, workDone, machineID)

	_ = WriteAuditTx(ctx, tx, "machine", machineID, "SERVICE_LOGGED", nil, map[string]any{
		"engine_hours": engineHours, "next_service_hours": nextHours, "cost_paise": costPaise, "work_done": workDone,
	}, userID, userName, workDone)

	return tx.Commit(ctx)
}
