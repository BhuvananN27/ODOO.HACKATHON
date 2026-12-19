package service

import (
	"context"
	"fmt"
	"sort"
	"time"

	"dharti-agri-rentals/backend/internal/domain"
	"github.com/jackc/pgx/v5/pgxpool"
)

type QueueEntry struct {
	ID               string     `json:"id"`
	Rank             int        `json:"rank"`
	UrgencyBucket    int        `json:"urgency_bucket"`
	UrgencyLabel     string     `json:"urgency_label"`
	FarmerID         string     `json:"farmer_id"`
	FarmerName       string     `json:"farmer_name"`
	FarmerPhone      string     `json:"farmer_phone"`
	VillageName      string     `json:"village_name"`
	FieldID          string     `json:"field_id"`
	FieldLabel       string     `json:"field_label"`
	AreaAcres        float64    `json:"area_acres"`
	ProductID        string     `json:"product_id"`
	ProductCode      string     `json:"product_code"`
	ProductName      string     `json:"product_name"`
	Crop             string     `json:"crop"`
	WindowStart      time.Time  `json:"window_start"`
	WindowEnd        time.Time  `json:"window_end"`
	SowBy            *time.Time `json:"sow_by,omitempty"`
	Status           string     `json:"status"`
	GroupID          *string    `json:"group_id,omitempty"`
	GroupName        string     `json:"group_name,omitempty"`
	GroupRequestID   *string    `json:"group_request_id,omitempty"`
	PriorityOverride int        `json:"priority_override"`
	OverrideReason   string     `json:"override_reason,omitempty"`
	OverrideByName   string     `json:"override_by_name,omitempty"`
	OverrideAt       *time.Time `json:"override_at,omitempty"`
	OverdueFlag      bool       `json:"overdue_flag"`
	FarmerDuesPaise  int64      `json:"farmer_dues_paise"`
	OverdueNote      string     `json:"overdue_note,omitempty"`
	RequestedAt      time.Time  `json:"requested_at"`
	Notes            string     `json:"notes,omitempty"`
}

func urgencyLabel(b int) string {
	switch b {
	case 0:
		return "CRITICAL"
	case 1:
		return "HIGH"
	case 2:
		return "MEDIUM"
	case 3:
		return "NORMAL"
	default:
		return "FLEXIBLE"
	}
}

func ListQueue(ctx context.Context, pool *pgxpool.Pool) ([]QueueEntry, error) {
	overdueThreshold := GetConfigInt64(ctx, pool, "overdue_flag_threshold_paise", 500000) // ₹5,000 default
	now := time.Now().UTC()

	rows, err := pool.Query(ctx, `
		SELECT
			br.id, br.farmer_id, f.name, f.phone, v.name,
			br.field_id, fl.label, fl.area_acres::float8,
			br.product_id, p.code, p.name, br.crop,
			br.window_start, br.window_end, br.sow_by, br.status,
			br.group_id, COALESCE(fg.name, ''), br.group_request_id,
			br.priority_override, br.override_reason, COALESCE(u.name, ''), br.override_at,
			br.overdue_flag, br.overdue_note, br.requested_at, br.notes,
			COALESCE((SELECT SUM(le.debit_paise - le.credit_paise) FROM ledger_entries le WHERE le.farmer_id = br.farmer_id), 0) AS dues
		FROM booking_requests br
		JOIN farmers f ON f.id = br.farmer_id
		JOIN villages v ON v.id = f.village_id
		JOIN fields fl ON fl.id = br.field_id
		JOIN products p ON p.id = br.product_id
		LEFT JOIN farmer_groups fg ON fg.id = br.group_id
		LEFT JOIN users u ON u.id = br.override_by
		WHERE br.status IN ('SUBMITTED', 'QUEUED', 'RESCHEDULED')
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	entries := make([]QueueEntry, 0)
	for rows.Next() {
		var e QueueEntry
		if err := rows.Scan(
			&e.ID, &e.FarmerID, &e.FarmerName, &e.FarmerPhone, &e.VillageName,
			&e.FieldID, &e.FieldLabel, &e.AreaAcres,
			&e.ProductID, &e.ProductCode, &e.ProductName, &e.Crop,
			&e.WindowStart, &e.WindowEnd, &e.SowBy, &e.Status,
			&e.GroupID, &e.GroupName, &e.GroupRequestID,
			&e.PriorityOverride, &e.OverrideReason, &e.OverrideByName, &e.OverrideAt,
			&e.OverdueFlag, &e.OverdueNote, &e.RequestedAt, &e.Notes,
			&e.FarmerDuesPaise,
		); err != nil {
			return nil, err
		}
		e.UrgencyBucket = domain.UrgencyBucket(e.SowBy, now)
		e.UrgencyLabel = urgencyLabel(e.UrgencyBucket)
		if e.FarmerDuesPaise >= overdueThreshold {
			e.OverdueFlag = true
		}
		entries = append(entries, e)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	// Deterministic Fair Queue Ordering (§10.3):
	// 1. Higher manual override priority first (visible & audited)
	// 2. Urgency bucket (derived from sow_by date, bucketed so small diffs don't jump)
	// 3. Request timestamp (first-come, first-served)
	// 4. Group request block cohesion
	// 5. Request ID tie-breaker
	sort.SliceStable(entries, func(i, j int) bool {
		a, b := entries[i], entries[j]
		if a.PriorityOverride != b.PriorityOverride {
			return a.PriorityOverride > b.PriorityOverride
		}
		if a.UrgencyBucket != b.UrgencyBucket {
			return a.UrgencyBucket < b.UrgencyBucket
		}
		if !a.RequestedAt.Equal(b.RequestedAt) {
			return a.RequestedAt.Before(b.RequestedAt)
		}
		ga, gb := "", ""
		if a.GroupRequestID != nil {
			ga = *a.GroupRequestID
		}
		if b.GroupRequestID != nil {
			gb = *b.GroupRequestID
		}
		if ga != gb {
			return ga < gb
		}
		return a.ID < b.ID
	})

	for idx := range entries {
		entries[idx].Rank = idx + 1
	}
	return entries, nil
}

func OverrideQueuePriority(ctx context.Context, pool *pgxpool.Pool, requestID string, newPriority int, reason, userID, userName string) (*QueueEntry, error) {
	if len(reason) < 3 {
		return nil, fmt.Errorf("OVERRIDE_REASON_REQUIRED: a meaningful reason is mandatory for queue override")
	}

	before, _ := ListQueue(ctx, pool)
	oldRank := 0
	var farmerPhone, farmerLang string
	for _, e := range before {
		if e.ID == requestID {
			oldRank = e.Rank
			farmerPhone = e.FarmerPhone
			break
		}
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var oldPriority int
	var oldReason string
	err = tx.QueryRow(ctx, `
		SELECT br.priority_override, br.override_reason, f.language
		FROM booking_requests br
		JOIN farmers f ON f.id = br.farmer_id
		WHERE br.id = $1
	`, requestID).Scan(&oldPriority, &oldReason, &farmerLang)
	if err != nil {
		return nil, fmt.Errorf("NOT_FOUND: booking request not found")
	}

	now := time.Now().UTC()
	_, err = tx.Exec(ctx, `
		UPDATE booking_requests
		SET priority_override = $1, override_reason = $2, override_by = $3, override_at = $4, updated_at = $4
		WHERE id = $5
	`, newPriority, reason, userID, now, requestID)
	if err != nil {
		return nil, err
	}

	if err := WriteAuditTx(ctx, tx, "booking_request", requestID, "QUEUE_OVERRIDE",
		map[string]any{"priority_override": oldPriority, "reason": oldReason, "rank": oldRank},
		map[string]any{"priority_override": newPriority, "reason": reason},
		userID, userName, reason,
	); err != nil {
		return nil, err
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}

	after, _ := ListQueue(ctx, pool)
	var updated *QueueEntry
	newRank := oldRank
	for i := range after {
		if after[i].ID == requestID {
			newRank = after[i].Rank
			updated = &after[i]
			break
		}
	}

	_, _ = pool.Exec(ctx, `
		INSERT INTO queue_events (request_id, old_rank, new_rank, event_type, reason, by_user)
		VALUES ($1, $2, $3, 'OVERRIDE', $4, $5)
	`, requestID, nullableInt(oldRank), nullableInt(newRank), reason, userID)

	if farmerPhone != "" {
		msg := FormatTemplate("QUEUE_CHANGED", farmerLang, map[string]string{
			"rank":   fmt.Sprintf("%d", newRank),
			"reason": reason,
		})
		_ = LogNotification(ctx, pool, farmerPhone, "FARMER", "SMS", "QUEUE_CHANGED", farmerLang, msg, map[string]any{"request_id": requestID, "old_rank": oldRank, "new_rank": newRank})
	}

	return updated, nil
}

func nullableInt(v int) any {
	if v <= 0 {
		return nil
	}
	return v
}
