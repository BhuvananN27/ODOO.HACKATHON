package service

import (
	"context"
	"errors"
	"fmt"
	"sort"
	"time"

	"dharti-agri-rentals/backend/internal/domain"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

type ConflictError struct {
	Code         string                 `json:"code"`
	Message      string                 `json:"message"`
	ResourceType string                 `json:"resource_type,omitempty"`
	Alternatives []domain.SuggestedSlot `json:"alternatives"`
}

func (e *ConflictError) Error() string { return e.Message }

type AssignJobInput struct {
	RequestID     string
	MachineID     string
	ImplementID   *string
	OperatorID    *string
	PlannedStart  time.Time
	PlannedEnd    time.Time
	OverrideHard  bool // Owner only if service hard limit exceeded
	OverrideNote  string
	CreatedBy     string
	CreatedByName string
}

type CreatedJob struct {
	ID            string    `json:"id"`
	RequestID     string    `json:"request_id"`
	MachineID     string    `json:"machine_id"`
	ImplementID   *string   `json:"implement_id,omitempty"`
	OperatorID    *string   `json:"operator_id,omitempty"`
	Status        string    `json:"status"`
	PlannedStart  time.Time `json:"planned_start"`
	PlannedEnd    time.Time `json:"planned_end"`
	TravelMinutes int       `json:"travel_minutes"`
	BufferMinutes int       `json:"setup_buffer_minutes"`
}

func loadDistanceMatrix(ctx context.Context, pool *pgxpool.Pool) map[string]int {
	dist := map[string]int{}
	rows, err := pool.Query(ctx, `SELECT from_village_id::text, to_village_id::text, minutes FROM village_distances`)
	if err != nil {
		return dist
	}
	defer rows.Close()
	for rows.Next() {
		var f, t string
		var m int
		if rows.Scan(&f, &t, &m) == nil {
			dist[f+"|"+t] = m
		}
	}
	return dist
}

func villageTravelFromMatrix(dist map[string]int, fromVillageID, toVillageID string) int {
	if fromVillageID == "" || toVillageID == "" || fromVillageID == toVillageID {
		return 0
	}
	if m, ok := dist[fromVillageID+"|"+toVillageID]; ok {
		return m
	}
	return 20
}

func villageTravelMinutes(ctx context.Context, pool *pgxpool.Pool, fromVillageID, toVillageID string) int {
	if fromVillageID == "" || toVillageID == "" || fromVillageID == toVillageID {
		return 0
	}
	var mins int
	err := pool.QueryRow(ctx, `
		SELECT minutes FROM village_distances
		WHERE from_village_id = $1 AND to_village_id = $2
	`, fromVillageID, toVillageID).Scan(&mins)
	if err != nil {
		return 20 // safe default rural transit
	}
	return mins
}

// SuggestSlots implements §10.2: finds top N feasible resource bundles considering
// existing reservations, machine status/service limit, operator shift/leave, and travel time.
func SuggestSlots(ctx context.Context, pool *pgxpool.Pool, requestID string, preferredStart *time.Time, limit int) ([]domain.SuggestedSlot, error) {
	if limit <= 0 || limit > 10 {
		limit = 5
	}
	var (
		fieldVillageID, fieldVillageName string
		areaAcres, acresPerHour          float64
		reqMachineType                   *string
		reqImplType                      *string
		reqOperator                      bool
		setupBuffer                      int
		winStart, winEnd                 time.Time
	)
	err := pool.QueryRow(ctx, `
		SELECT fl.village_id, v.name, fl.area_acres::float8,
		       p.acres_per_hour, p.requires_machine_type, p.requires_implement_type, p.requires_operator, p.setup_buffer_minutes,
		       br.window_start, br.window_end
		FROM booking_requests br
		JOIN fields fl ON fl.id = br.field_id
		JOIN villages v ON v.id = fl.village_id
		JOIN products p ON p.id = br.product_id
		WHERE br.id = $1
	`, requestID).Scan(&fieldVillageID, &fieldVillageName, &areaAcres,
		&acresPerHour, &reqMachineType, &reqImplType, &reqOperator, &setupBuffer,
		&winStart, &winEnd)
	if err != nil {
		return nil, fmt.Errorf("request not found: %w", err)
	}

	durationMins := domain.EstimateJobDurationMinutes(areaAcres, acresPerHour, setupBuffer)
	hardLimitMult := GetConfigFloat(ctx, pool, "service_hard_limit_hours_over", 25)

	searchStart := winStart
	if preferredStart != nil && !preferredStart.IsZero() {
		searchStart = preferredStart.UTC()
	}
	now := time.Now().UTC()
	if searchStart.Before(now.Add(-1 * time.Hour)) {
		// round up to next 30-minute boundary
		m := now.Minute()
		add := 30 - (m % 30)
		searchStart = now.Truncate(time.Minute).Add(time.Duration(add) * time.Minute)
	}

	// Fetch candidate machines
	type machineCand struct {
		id, code, name, homeVillageID, status string
		engineHours, nextServiceHours         float64
	}
	machines := make([]machineCand, 0)
	if reqMachineType != nil {
		rows, err := pool.Query(ctx, `
			SELECT id, code, name, home_village_id, status, engine_hours::float8, next_service_hours::float8
			FROM machines
			WHERE type = $1 AND status IN ('AVAILABLE', 'IN_USE', 'SERVICE_DUE')
			ORDER BY code
		`, *reqMachineType)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			var m machineCand
			if err := rows.Scan(&m.id, &m.code, &m.name, &m.homeVillageID, &m.status, &m.engineHours, &m.nextServiceHours); err == nil {
				if m.engineHours <= m.nextServiceHours+hardLimitMult {
					machines = append(machines, m)
				}
			}
		}
		rows.Close()
	}

	// Fetch candidate implements
	type implCand struct{ id, code, name string }
	impls := make([]implCand, 0)
	if reqImplType != nil {
		rows, err := pool.Query(ctx, `
			SELECT id, code, name FROM implements
			WHERE type = $1 AND status IN ('AVAILABLE', 'IN_USE')
			ORDER BY code
		`, *reqImplType)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			var ic implCand
			if err := rows.Scan(&ic.id, &ic.code, &ic.name); err == nil {
				impls = append(impls, ic)
			}
		}
		rows.Close()
	}

	// Fetch candidate operators
	type opCand struct {
		id, name, homeVillageID string
		shiftStart, shiftEnd    int
	}
	ops := make([]opCand, 0)
	if reqOperator {
		rows, err := pool.Query(ctx, `
			SELECT id, name, home_village_id, shift_start_hour, shift_end_hour
			FROM operators WHERE status = 'AVAILABLE'
			ORDER BY name
		`)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			var oc opCand
			if err := rows.Scan(&oc.id, &oc.name, &oc.homeVillageID, &oc.shiftStart, &oc.shiftEnd); err == nil {
				ops = append(ops, oc)
			}
		}
		rows.Close()
	}

	// Fetch active reservations and leaves in next 7 days
	horizon := searchStart.Add(7 * 24 * time.Hour)
	type busyRange struct {
		start, end time.Time
		villageID  string
	}
	busyByRes := map[string][]busyRange{}
	resRows, err := pool.Query(ctx, `
		SELECT r.resource_type, r.resource_id, lower(r.time_range), upper(r.time_range), COALESCE(fl.village_id::text, '')
		FROM reservations r
		JOIN jobs j ON j.id = r.job_id
		JOIN booking_requests br ON br.id = j.request_id
		JOIN fields fl ON fl.id = br.field_id
		WHERE r.status IN ('ACTIVE', 'AT_RISK') AND r.time_range && tstzrange($1, $2, '[)')
		ORDER BY lower(r.time_range)
	`, searchStart.Add(-6*time.Hour), horizon)
	if err == nil {
		for resRows.Next() {
			var rt, rid, vid string
			var s, e time.Time
			if err := resRows.Scan(&rt, &rid, &s, &e, &vid); err == nil {
				k := rt + ":" + rid
				busyByRes[k] = append(busyByRes[k], busyRange{start: s, end: e, villageID: vid})
			}
		}
		resRows.Close()
	}

	leaveByOp := map[string][]busyRange{}
	lRows, err := pool.Query(ctx, `
		SELECT operator_id, lower(leave_range), upper(leave_range)
		FROM operator_leaves
		WHERE leave_range && tstzrange($1, $2, '[)')
	`, searchStart, horizon)
	if err == nil {
		for lRows.Next() {
			var oid string
			var s, e time.Time
			if err := lRows.Scan(&oid, &s, &e); err == nil {
				leaveByOp[oid] = append(leaveByOp[oid], busyRange{start: s, end: e})
			}
		}
		lRows.Close()
	}

	overlapsAny := func(ranges []busyRange, s, e time.Time) bool {
		for _, br := range ranges {
			if s.Before(br.end) && e.After(br.start) {
				return true
			}
		}
		return false
	}

	prevVillage := func(ranges []busyRange, s time.Time, fallback string) string {
		bestEnd := time.Time{}
		vid := fallback
		for _, br := range ranges {
			if !br.end.After(s) && br.end.After(bestEnd) && br.villageID != "" {
				bestEnd = br.end
				vid = br.villageID
			}
		}
		return vid
	}

	ist := time.FixedZone("IST", 5*3600+30*60)
	withinShift := func(s, e time.Time, shStart, shEnd int) bool {
		si := s.In(ist)
		ei := e.In(ist)
		if si.YearDay() != ei.YearDay() || si.Year() != ei.Year() {
			return false
		}
		sMin := si.Hour()*60 + si.Minute()
		eMin := ei.Hour()*60 + ei.Minute()
		return sMin >= shStart*60 && eMin <= shEnd*60
	}

	// C18: Load distance matrix ONCE per suggestion request (eliminates N+1 DB calls)
	distMatrix := loadDistanceMatrix(ctx, pool)

	// Build candidate list (cap combinations cleanly for < 3s response)
	cands := make([]domain.SuggestedSlot, 0)
	maxSteps := 48 // up to ~2 days in 1h or 30m steps
	for _, m := range machines {
		if reqImplType != nil && len(impls) == 0 {
			break
		}
		if reqOperator && len(ops) == 0 {
			break
		}
		implList := []implCand{{}}
		if reqImplType != nil {
			implList = impls
		}
		opList := []opCand{{shiftStart: 0, shiftEnd: 24}}
		if reqOperator {
			opList = ops
		}
		for _, ic := range implList {
			for _, oc := range opList {
				// Find earliest feasible start in 30-min increments
				cursor := searchStart
				for step := 0; step < maxSteps; step++ {
					candStart := cursor.Add(time.Duration(step*30) * time.Minute)
					pVid := prevVillage(busyByRes["MACHINE:"+m.id], candStart, m.homeVillageID)
					travel := villageTravelFromMatrix(distMatrix, pVid, fieldVillageID)
					totalStart := candStart.Add(-time.Duration(travel) * time.Minute)
					candEnd := candStart.Add(time.Duration(durationMins) * time.Minute)

					if reqOperator {
						if !withinShift(candStart, candEnd, oc.shiftStart, oc.shiftEnd) {
							continue
						}
						if overlapsAny(leaveByOp[oc.id], candStart, candEnd) {
							continue
						}
						if overlapsAny(busyByRes["OPERATOR:"+oc.id], totalStart, candEnd) {
							continue
						}
					}
					if overlapsAny(busyByRes["MACHINE:"+m.id], totalStart, candEnd) {
						continue
					}
					if reqImplType != nil && overlapsAny(busyByRes["IMPLEMENT:"+ic.id], totalStart, candEnd) {
						continue
					}

					hoursFromTarget := candStart.Sub(searchStart).Hours()
					if hoursFromTarget < 0 {
						hoursFromTarget = -hoursFromTarget
					}
					score := hoursFromTarget*10 + float64(travel)*0.4
					if m.status == "SERVICE_DUE" {
						score += 15
					}
					var implPtr, opPtr *string
					if ic.id != "" {
						id := ic.id
						implPtr = &id
					}
					if oc.id != "" {
						id := oc.id
						opPtr = &id
					}
					reason := fmt.Sprintf("Earliest free bundle (%d min travel)", travel)
					if m.status == "SERVICE_DUE" {
						reason += " • near service"
					}
					cands = append(cands, domain.SuggestedSlot{
						MachineID:     m.id,
						MachineCode:   m.code,
						MachineName:   m.name,
						ImplementID:   implPtr,
						ImplementCode: ic.code,
						ImplementName: ic.name,
						OperatorID:    opPtr,
						OperatorName:  oc.name,
						PlannedStart:  candStart,
						PlannedEnd:    candEnd,
						DurationMins:  durationMins,
						TravelMinutes: travel,
						BufferMinutes: setupBuffer,
						Score:         score,
						Reason:        reason,
						ToVillage:     fieldVillageName,
					})
					break // earliest slot per bundle
				}
			}
		}
	}

	sort.Slice(cands, func(i, j int) bool {
		if cands[i].Score != cands[j].Score {
			return cands[i].Score < cands[j].Score
		}
		return cands[i].PlannedStart.Before(cands[j].PlannedStart)
	})

	// Deduplicate so user gets diverse machines/operators in top N
	out := make([]domain.SuggestedSlot, 0, limit)
	seen := map[string]bool{}
	for _, c := range cands {
		key := c.MachineID + "|" + c.PlannedStart.Format(time.RFC3339)
		if seen[key] {
			continue
		}
		seen[key] = true
		out = append(out, c)
		if len(out) >= limit {
			break
		}
	}
	return out, nil
}

// AssignJob commits a job and ALL required resource reservations (machine, implement, operator)
// inside a SINGLE PostgreSQL transaction. Overlap is enforced at the database layer via
// `reservations_no_overlap` (EXCLUDE USING gist). On violation (23P01), the entire bundle rolls back.
func AssignJob(ctx context.Context, pool *pgxpool.Pool, in AssignJobInput) (*CreatedJob, error) {
	if !in.PlannedEnd.After(in.PlannedStart) {
		return nil, fmt.Errorf("VALIDATION_ERROR: planned_end must be after planned_start")
	}

	// Load request + product requirements
	var (
		farmerID, farmerPhone, farmerLang, fieldVillageID string
		productName                                       string
		reqMachineType                                    *string
		reqImplType                                       *string
		reqOperator                                       bool
		setupBuffer                                       int
	)
	err := pool.QueryRow(ctx, `
		SELECT br.farmer_id, f.phone, f.language, fl.village_id, p.name, p.requires_machine_type, p.requires_implement_type, p.requires_operator, p.setup_buffer_minutes
		FROM booking_requests br
		JOIN farmers f ON f.id = br.farmer_id
		JOIN fields fl ON fl.id = br.field_id
		JOIN products p ON p.id = br.product_id
		WHERE br.id = $1
	`, in.RequestID).Scan(&farmerID, &farmerPhone, &farmerLang, &fieldVillageID, &productName, &reqMachineType, &reqImplType, &reqOperator, &setupBuffer)
	if err != nil {
		return nil, fmt.Errorf("NOT_FOUND: booking request not found")
	}
	if reqImplType != nil && (in.ImplementID == nil || *in.ImplementID == "") {
		return nil, fmt.Errorf("VALIDATION_ERROR: product %s requires an implement (%s)", productName, *reqImplType)
	}
	if reqOperator && (in.OperatorID == nil || *in.OperatorID == "") {
		return nil, fmt.Errorf("VALIDATION_ERROR: product %s requires an operator", productName)
	}

	hardLimitOver := GetConfigFloat(ctx, pool, "service_hard_limit_hours_over", 25)

	tx, err := pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	// C13: Prevent duplicate active job for the same booking request
	var hasActiveJob bool
	_ = tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM jobs WHERE request_id=$1 AND status NOT IN ('CANCELLED', 'REASSIGNED'))`, in.RequestID).Scan(&hasActiveJob)
	if hasActiveJob {
		return nil, fmt.Errorf("CONFLICT: booking request already has an active job")
	}

	// Validate machine type, status & service limit (BR-S-3, BR-V-2, C13)
	var mStatus, mCode, mType, mHomeVillageID string
	var mEngineHours, mNextService float64
	err = tx.QueryRow(ctx, `
		SELECT status, code, type, home_village_id, engine_hours::float8, next_service_hours::float8
		FROM machines WHERE id = $1
	`, in.MachineID).Scan(&mStatus, &mCode, &mType, &mHomeVillageID, &mEngineHours, &mNextService)
	if err != nil {
		return nil, fmt.Errorf("NOT_FOUND: machine not found")
	}
	if reqMachineType != nil && mType != *reqMachineType {
		return nil, fmt.Errorf("VALIDATION_ERROR: product %s requires machine type %s (got %s)", productName, *reqMachineType, mType)
	}
	if mStatus == "BROKEN" || mStatus == "IN_SERVICE" || mStatus == "IN_REPAIR" || mStatus == "RETIRED" {
		alts, _ := SuggestSlots(ctx, pool, in.RequestID, &in.PlannedStart, 3)
		return nil, &ConflictError{
			Code:         "MACHINE_UNAVAILABLE",
			Message:      fmt.Sprintf("Machine %s cannot be assigned because its status is %s", mCode, mStatus),
			ResourceType: "MACHINE",
			Alternatives: alts,
		}
	}
	if mEngineHours > mNextService+hardLimitOver && !in.OverrideHard {
		return nil, &ConflictError{
			Code:         "SERVICE_OVERDUE_BLOCKED",
			Message:      fmt.Sprintf("Machine %s is overdue for service (%.1f / %.1f h). Owner override with reason required.", mCode, mEngineHours, mNextService),
			ResourceType: "MACHINE",
		}
	}

	// Validate implement type & status (C13)
	if in.ImplementID != nil && *in.ImplementID != "" {
		var iStatus, iCode, iType string
		err = tx.QueryRow(ctx, `SELECT status, code, type FROM implements WHERE id = $1`, *in.ImplementID).Scan(&iStatus, &iCode, &iType)
		if err != nil {
			return nil, fmt.Errorf("NOT_FOUND: implement not found")
		}
		if reqImplType != nil && iType != *reqImplType {
			return nil, fmt.Errorf("VALIDATION_ERROR: product %s requires implement type %s (got %s)", productName, *reqImplType, iType)
		}
		if iStatus == "BROKEN" || iStatus == "IN_SERVICE" || iStatus == "RETIRED" {
			alts, _ := SuggestSlots(ctx, pool, in.RequestID, &in.PlannedStart, 3)
			return nil, &ConflictError{
				Code:         "IMPLEMENT_UNAVAILABLE",
				Message:      fmt.Sprintf("Implement %s is %s and cannot be assigned", iCode, iStatus),
				ResourceType: "IMPLEMENT",
				Alternatives: alts,
			}
		}
	}

	// Validate operator availability & leave (BR-S-4)
	var opName, opPhone string
	if in.OperatorID != nil && *in.OperatorID != "" {
		var opStatus string
		err = tx.QueryRow(ctx, `SELECT status, name, phone FROM operators WHERE id = $1`, *in.OperatorID).Scan(&opStatus, &opName, &opPhone)
		if err != nil {
			return nil, fmt.Errorf("NOT_FOUND: operator not found")
		}
		if opStatus != "AVAILABLE" {
			alts, _ := SuggestSlots(ctx, pool, in.RequestID, &in.PlannedStart, 3)
			return nil, &ConflictError{
				Code:         "OPERATOR_UNAVAILABLE",
				Message:      fmt.Sprintf("Operator %s is %s and cannot be assigned", opName, opStatus),
				ResourceType: "OPERATOR",
				Alternatives: alts,
			}
		}
		var onLeave bool
		_ = tx.QueryRow(ctx, `
			SELECT EXISTS(
				SELECT 1 FROM operator_leaves
				WHERE operator_id = $1 AND leave_range && tstzrange($2, $3, '[)')
			)
		`, *in.OperatorID, in.PlannedStart, in.PlannedEnd).Scan(&onLeave)
		if onLeave {
			alts, _ := SuggestSlots(ctx, pool, in.RequestID, &in.PlannedStart, 3)
			return nil, &ConflictError{
				Code:         "OPERATOR_ON_LEAVE",
				Message:      fmt.Sprintf("Operator %s is on leave during the requested slot", opName),
				ResourceType: "OPERATOR",
				Alternatives: alts,
			}
		}
	}

	travelMins := villageTravelMinutes(ctx, pool, mHomeVillageID, fieldVillageID)

	var jobID string
	err = tx.QueryRow(ctx, `
		INSERT INTO jobs (request_id, machine_id, implement_id, operator_id, status, planned_start, planned_end, travel_minutes, setup_buffer_minutes, created_by)
		VALUES ($1, $2, $3, $4, 'PLANNED', $5, $6, $7, $8, $9)
		RETURNING id
	`, in.RequestID, in.MachineID, in.ImplementID, in.OperatorID, in.PlannedStart.UTC(), in.PlannedEnd.UTC(), travelMins, setupBuffer, nullableUUID(in.CreatedBy)).Scan(&jobID)
	if err != nil {
		return nil, err
	}

	insertRes := func(resType, resID string) error {
		_, rErr := tx.Exec(ctx, `
			INSERT INTO reservations (job_id, resource_type, resource_id, time_range, status)
			VALUES ($1, $2, $3, tstzrange($4, $5, '[)'), 'ACTIVE')
		`, jobID, resType, resID, in.PlannedStart.UTC(), in.PlannedEnd.UTC())
		if rErr != nil {
			var pgErr *pgconn.PgError
			if errors.As(rErr, &pgErr) && pgErr.Code == "23P01" {
				alts, _ := SuggestSlots(ctx, pool, in.RequestID, &in.PlannedStart, 3)
				return &ConflictError{
					Code:         "RESERVATION_CONFLICT",
					Message:      fmt.Sprintf("%s is already booked during this time window (no double-booking allowed)", resType),
					ResourceType: resType,
					Alternatives: alts,
				}
			}
			return rErr
		}
		return nil
	}

	if err := insertRes("MACHINE", in.MachineID); err != nil {
		return nil, err
	}
	if in.ImplementID != nil && *in.ImplementID != "" {
		if err := insertRes("IMPLEMENT", *in.ImplementID); err != nil {
			return nil, err
		}
	}
	if in.OperatorID != nil && *in.OperatorID != "" {
		if err := insertRes("OPERATOR", *in.OperatorID); err != nil {
			return nil, err
		}
	}

	_, err = tx.Exec(ctx, `
		UPDATE booking_requests SET status = 'SCHEDULED', updated_at = now() WHERE id = $1
	`, in.RequestID)
	if err != nil {
		return nil, err
	}

	if err := WriteAuditTx(ctx, tx, "job", jobID, "JOB_ASSIGNED", nil, map[string]any{
		"request_id":    in.RequestID,
		"machine_id":    in.MachineID,
		"implement_id":  in.ImplementID,
		"operator_id":   in.OperatorID,
		"planned_start": in.PlannedStart.UTC(),
		"planned_end":   in.PlannedEnd.UTC(),
	}, in.CreatedBy, in.CreatedByName, in.OverrideNote); err != nil {
		return nil, err
	}

	ist := time.FixedZone("IST", 5*3600+30*60)
	slotStr := in.PlannedStart.In(ist).Format("02 Jan 15:04 IST")
	msg := FormatTemplate("BOOKING_CONFIRMED", farmerLang, map[string]string{
		"slot":           slotStr,
		"machine":        mCode,
		"operator":       opName,
		"operator_phone": opPhone,
	})
	_ = LogNotificationTx(ctx, tx, farmerPhone, "FARMER", "WHATSAPP", "BOOKING_CONFIRMED", farmerLang, msg, map[string]any{"job_id": jobID, "request_id": in.RequestID})

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}

	return &CreatedJob{
		ID:            jobID,
		RequestID:     in.RequestID,
		MachineID:     in.MachineID,
		ImplementID:   in.ImplementID,
		OperatorID:    in.OperatorID,
		Status:        "PLANNED",
		PlannedStart:  in.PlannedStart.UTC(),
		PlannedEnd:    in.PlannedEnd.UTC(),
		TravelMinutes: travelMins,
		BufferMinutes: setupBuffer,
	}, nil
}

func RescheduleJob(ctx context.Context, pool *pgxpool.Pool, jobID string, newStart, newEnd time.Time, machineID *string, implementID *string, operatorID *string, reason, userID, userName string) (*CreatedJob, error) {
	if !newEnd.After(newStart) {
		return nil, fmt.Errorf("VALIDATION_ERROR: new end time must be after new start time")
	}
	if reason == "" {
		return nil, fmt.Errorf("VALIDATION_ERROR: reschedule reason is required")
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var reqID, curM, farmerPhone, farmerLang string
	var curI, curO *string
	err = tx.QueryRow(ctx, `
		SELECT j.request_id, j.machine_id, j.implement_id, j.operator_id, f.phone, f.language
		FROM jobs j
		JOIN booking_requests br ON br.id = j.request_id
		JOIN farmers f ON f.id = br.farmer_id
		WHERE j.id = $1
	`, jobID).Scan(&reqID, &curM, &curI, &curO, &farmerPhone, &farmerLang)
	if err != nil {
		return nil, fmt.Errorf("NOT_FOUND: job not found")
	}

	mID := curM
	if machineID != nil && *machineID != "" {
		mID = *machineID
	}
	iID := curI
	if implementID != nil {
		if *implementID == "" {
			iID = nil
		} else {
			iID = implementID
		}
	}
	oID := curO
	if operatorID != nil {
		if *operatorID == "" {
			oID = nil
		} else {
			oID = operatorID
		}
	}

	// Ensure machine is assignable
	var mStatus, mCode string
	if err := tx.QueryRow(ctx, `SELECT status, code FROM machines WHERE id=$1`, mID).Scan(&mStatus, &mCode); err != nil {
		return nil, fmt.Errorf("NOT_FOUND: machine not found")
	}
	if mStatus == "BROKEN" || mStatus == "IN_SERVICE" || mStatus == "IN_REPAIR" || mStatus == "RETIRED" {
		return nil, &ConflictError{Code: "MACHINE_UNAVAILABLE", Message: fmt.Sprintf("Machine %s is %s", mCode, mStatus), ResourceType: "MACHINE"}
	}

	// Release old reservations within this atomic tx (restored if new insert hits 23P01!)
	if _, err := tx.Exec(ctx, `UPDATE reservations SET status = 'RELEASED' WHERE job_id = $1 AND status IN ('ACTIVE', 'AT_RISK')`, jobID); err != nil {
		return nil, err
	}

	insertRes := func(rt, rid string) error {
		_, rErr := tx.Exec(ctx, `
			INSERT INTO reservations (job_id, resource_type, resource_id, time_range, status)
			VALUES ($1, $2, $3, tstzrange($4, $5, '[)'), 'ACTIVE')
		`, jobID, rt, rid, newStart.UTC(), newEnd.UTC())
		if rErr != nil {
			var pgErr *pgconn.PgError
			if errors.As(rErr, &pgErr) && pgErr.Code == "23P01" {
				alts, _ := SuggestSlots(ctx, pool, reqID, &newStart, 3)
				return &ConflictError{
					Code:         "RESERVATION_CONFLICT",
					Message:      fmt.Sprintf("%s already has an overlapping booking", rt),
					ResourceType: rt,
					Alternatives: alts,
				}
			}
			return rErr
		}
		return nil
	}
	if err := insertRes("MACHINE", mID); err != nil {
		return nil, err
	}
	if iID != nil && *iID != "" {
		if err := insertRes("IMPLEMENT", *iID); err != nil {
			return nil, err
		}
	}
	if oID != nil && *oID != "" {
		if err := insertRes("OPERATOR", *oID); err != nil {
			return nil, err
		}
	}

	_, err = tx.Exec(ctx, `
		UPDATE jobs SET machine_id=$1, implement_id=$2, operator_id=$3, planned_start=$4, planned_end=$5, status='PLANNED', reschedule_reason=$6, updated_at=now()
		WHERE id=$7
	`, mID, iID, oID, newStart.UTC(), newEnd.UTC(), reason, jobID)
	if err != nil {
		return nil, err
	}
	_, _ = tx.Exec(ctx, `UPDATE booking_requests SET status='SCHEDULED', updated_at=now() WHERE id=$1`, reqID)

	_ = WriteAuditTx(ctx, tx, "job", jobID, "JOB_RESCHEDULED", nil, map[string]any{
		"machine_id": mID, "operator_id": oID, "planned_start": newStart.UTC(), "planned_end": newEnd.UTC(), "reason": reason,
	}, userID, userName, reason)

	ist := time.FixedZone("IST", 5*3600+30*60)
	msg := FormatTemplate("RESCHEDULED", farmerLang, map[string]string{
		"slot":   newStart.In(ist).Format("02 Jan 15:04 IST"),
		"reason": reason,
	})
	_ = LogNotificationTx(ctx, tx, farmerPhone, "FARMER", "WHATSAPP", "RESCHEDULED", farmerLang, msg, map[string]any{"job_id": jobID})

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return &CreatedJob{
		ID:           jobID,
		RequestID:    reqID,
		MachineID:    mID,
		ImplementID:  iID,
		OperatorID:   oID,
		Status:       "PLANNED",
		PlannedStart: newStart.UTC(),
		PlannedEnd:   newEnd.UTC(),
	}, nil
}

func nullableUUID(s string) any {
	if s == "" {
		return nil
	}
	return s
}
