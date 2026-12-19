package service

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

type BreakdownResult struct {
	BreakdownID        string   `json:"breakdown_id"`
	MachineID          string   `json:"machine_id"`
	MachineCode        string   `json:"machine_code"`
	AffectedJobIDs     []string `json:"affected_job_ids"`
	NotificationsSent  int      `json:"notifications_sent"`
}

// ReportBreakdown implements BR-V-3, FR-G-5, and T13:
// 1. Immediately sets machine to BROKEN
// 2. Marks all future ACTIVE reservations for this machine as AT_RISK (and jobs AT_RISK)
// 3. Logs mechanic alert + farmer AT_RISK notifications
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

	// Mark future active reservations for this machine AT_RISK
	rows, err := tx.Query(ctx, `
		SELECT DISTINCT r.job_id, j.planned_start, f.phone, f.language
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
		jobID string
		start time.Time
		phone string
		lang  string
	}
	list := make([]affected, 0)
	for rows.Next() {
		var a affected
		if err := rows.Scan(&a.jobID, &a.start, &a.phone, &a.lang); err == nil {
			list = append(list, a)
		}
	}
	rows.Close()

	jobIDs := make([]string, 0, len(list))
	ist := time.FixedZone("IST", 5*3600+30*60)
	notifs := 0
	for _, a := range list {
		jobIDs = append(jobIDs, a.jobID)
		_, _ = tx.Exec(ctx, `UPDATE reservations SET status='AT_RISK' WHERE job_id=$1 AND status='ACTIVE'`, a.jobID)
		_, _ = tx.Exec(ctx, `UPDATE jobs SET status='AT_RISK', updated_at=$1 WHERE id=$2`, now, a.jobID)
		msg := FormatTemplate("AT_RISK_NOTICE", a.lang, map[string]string{
			"machine": mCode,
			"slot":    a.start.In(ist).Format("02 Jan 15:04 IST"),
		})
		_ = LogNotificationTx(ctx, tx, a.phone, "FARMER", "WHATSAPP", "AT_RISK_NOTICE", a.lang, msg, map[string]any{"job_id": a.jobID, "machine": mCode})
		notifs++
	}

	mechMsg := FormatTemplate("BREAKDOWN_ALERT", "en", map[string]string{
		"machine": mCode,
		"reason":  description,
	})
	_ = LogNotificationTx(ctx, tx, "9826000004", "MECHANIC", "PUSH", "BREAKDOWN_ALERT", "en", mechMsg, map[string]any{"machine_id": machineID, "breakdown_id": bdID})
	notifs++

	_ = WriteAuditTx(ctx, tx, "machine", machineID, "BREAKDOWN_REPORTED", nil, map[string]any{
		"breakdown_id": bdID, "description": description, "affected_jobs": jobIDs,
	}, userID, userName, description)

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return &BreakdownResult{
		BreakdownID:       bdID,
		MachineID:         machineID,
		MachineCode:       mCode,
		AffectedJobIDs:    jobIDs,
		NotificationsSent: notifs,
	}, nil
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
