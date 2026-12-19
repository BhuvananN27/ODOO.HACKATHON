package httpapi

import (
	"fmt"
	"net/http"
	"time"

	"dharti-agri-rentals/backend/internal/auth"
	"dharti-agri-rentals/backend/internal/domain"
	"dharti-agri-rentals/backend/internal/service"
	"github.com/go-chi/chi/v5"
)

func (s *Server) handleGetSchedule(w http.ResponseWriter, r *http.Request) {
	fromStr := r.URL.Query().Get("from")
	toStr := r.URL.Query().Get("to")
	from := time.Now().UTC().AddDate(0, 0, -1)
	to := time.Now().UTC().AddDate(0, 0, 7)
	if fromStr != "" {
		if t, err := time.Parse(time.RFC3339, fromStr); err == nil {
			from = t.UTC()
		} else if t, err := time.Parse("2006-01-02", fromStr); err == nil {
			from = t.UTC()
		}
	}
	if toStr != "" {
		if t, err := time.Parse(time.RFC3339, toStr); err == nil {
			to = t.UTC()
		} else if t, err := time.Parse("2006-01-02", toStr); err == nil {
			to = t.UTC().Add(24 * time.Hour)
		}
	}

	rows, err := s.pool.Query(r.Context(), `
		SELECT j.id, j.request_id, j.status, j.planned_start, j.planned_end, j.travel_minutes, j.setup_buffer_minutes,
		       j.machine_id, COALESCE(m.code, ''), COALESCE(m.name, ''),
		       j.implement_id, COALESCE(im.code, ''), COALESCE(im.name, ''),
		       j.operator_id, COALESCE(op.name, ''),
		       f.name, v.name, fl.label, fl.area_acres::float8, p.name, p.code
		FROM jobs j
		JOIN booking_requests br ON br.id = j.request_id
		JOIN farmers f ON f.id = br.farmer_id
		JOIN fields fl ON fl.id = br.field_id
		JOIN villages v ON v.id = fl.village_id
		JOIN products p ON p.id = br.product_id
		LEFT JOIN machines m ON m.id = j.machine_id
		LEFT JOIN implements im ON im.id = j.implement_id
		LEFT JOIN operators op ON op.id = j.operator_id
		WHERE j.planned_end >= $1 AND j.planned_start <= $2
		  AND j.status <> 'CANCELLED'
		ORDER BY j.planned_start ASC
	`, from, to)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	jobs := make([]map[string]any, 0)
	for rows.Next() {
		var id, reqID, status, mCode, mName, iCode, iName, opName, fName, vName, flLabel, pName, pCode string
		var mID, iID, opID *string
		var ps, pe time.Time
		var travel, buf int
		var acres float64
		if rows.Scan(&id, &reqID, &status, &ps, &pe, &travel, &buf, &mID, &mCode, &mName, &iID, &iCode, &iName, &opID, &opName, &fName, &vName, &flLabel, &acres, &pName, &pCode) == nil {
			jobs = append(jobs, map[string]any{
				"id": id, "request_id": reqID, "status": status,
				"planned_start": ps, "planned_end": pe,
				"travel_minutes": travel, "setup_buffer_minutes": buf,
				"machine_id": mID, "machine_code": mCode, "machine_name": mName,
				"implement_id": iID, "implement_code": iCode, "implement_name": iName,
				"operator_id": opID, "operator_name": opName,
				"farmer_name": fName, "village_name": vName, "field_label": flLabel,
				"area_acres": acres, "product_name": pName, "product_code": pCode,
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"jobs": jobs, "from": from, "to": to})
}

func (s *Server) handleSuggestSlots(w http.ResponseWriter, r *http.Request) {
	reqID := chi.URLParam(r, "id")
	var body struct {
		PreferredStart *string `json:"preferred_start"`
		Limit          int     `json:"limit"`
	}
	_ = decodeJSONLax(r, &body)
	var pref *time.Time
	if body.PreferredStart != nil && *body.PreferredStart != "" {
		if t, err := time.Parse(time.RFC3339, *body.PreferredStart); err == nil {
			pref = &t
		}
	}
	slots, err := service.SuggestSlots(r.Context(), s.pool, reqID, pref, body.Limit)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"suggestions": slots})
}

func (s *Server) handleAssignJob(w http.ResponseWriter, r *http.Request) {
	c := auth.FromContext(r.Context())
	var body struct {
		RequestID    string  `json:"request_id"`
		MachineID    string  `json:"machine_id"`
		ImplementID  *string `json:"implement_id"`
		OperatorID   *string `json:"operator_id"`
		PlannedStart string  `json:"planned_start"`
		PlannedEnd   string  `json:"planned_end"`
		OverrideHard bool    `json:"override_hard"`
		OverrideNote string  `json:"override_note"`
	}
	if err := decodeJSONLax(r, &body); err != nil || body.RequestID == "" || body.MachineID == "" || body.PlannedStart == "" || body.PlannedEnd == "" {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "request_id, machine_id, planned_start, and planned_end are required", nil)
		return
	}
	ps, err := time.Parse(time.RFC3339, body.PlannedStart)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "planned_start must be ISO-8601 RFC3339", nil)
		return
	}
	pe, err := time.Parse(time.RFC3339, body.PlannedEnd)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "planned_end must be ISO-8601 RFC3339", nil)
		return
	}
	if body.OverrideHard && c.Role != domain.RoleOwner {
		writeErr(w, http.StatusForbidden, "FORBIDDEN", "Only Owner can override overdue service block", nil)
		return
	}
	job, err := service.AssignJob(r.Context(), s.pool, service.AssignJobInput{
		RequestID:     body.RequestID,
		MachineID:     body.MachineID,
		ImplementID:   body.ImplementID,
		OperatorID:    body.OperatorID,
		PlannedStart:  ps,
		PlannedEnd:    pe,
		OverrideHard:  body.OverrideHard,
		OverrideNote:  body.OverrideNote,
		CreatedBy:     c.UserID,
		CreatedByName: c.Name,
	})
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, job)
}

func (s *Server) handleRescheduleJob(w http.ResponseWriter, r *http.Request) {
	jobID := chi.URLParam(r, "id")
	c := auth.FromContext(r.Context())
	var body struct {
		PlannedStart string  `json:"planned_start"`
		PlannedEnd   string  `json:"planned_end"`
		MachineID    *string `json:"machine_id"`
		ImplementID  *string `json:"implement_id"`
		OperatorID   *string `json:"operator_id"`
		Reason       string  `json:"reason"`
	}
	if err := decodeJSONLax(r, &body); err != nil {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid body", nil)
		return
	}
	ps, err := time.Parse(time.RFC3339, body.PlannedStart)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "planned_start must be RFC3339", nil)
		return
	}
	pe, err := time.Parse(time.RFC3339, body.PlannedEnd)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "planned_end must be RFC3339", nil)
		return
	}
	job, err := service.RescheduleJob(r.Context(), s.pool, jobID, ps, pe, body.MachineID, body.ImplementID, body.OperatorID, body.Reason, c.UserID, c.Name)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, job)
}

func (s *Server) handleListJobs(w http.ResponseWriter, r *http.Request) {
	statusFilter := r.URL.Query().Get("status")
	rows, err := s.pool.Query(r.Context(), `
		SELECT j.id, j.request_id, j.status, j.planned_start, j.planned_end, j.actual_start, j.actual_end,
		       f.id, f.name, f.phone, v.name, fl.label, fl.area_acres::float8,
		       p.code, p.name, p.billing_unit, p.base_rate_paise,
		       j.machine_id, COALESCE(m.code, ''), COALESCE(m.name, ''),
		       j.implement_id, COALESCE(im.code, ''),
		       j.operator_id, COALESCE(op.name, ''),
		       (SELECT mr.value::float8 FROM meter_readings mr WHERE mr.job_id=j.id AND mr.kind='START'),
		       (SELECT mr.value::float8 FROM meter_readings mr WHERE mr.job_id=j.id AND mr.kind='END'),
		       jm.area_acres_recorded::float8, jm.farmer_claimed_acres::float8,
		       COALESCE(jm.farmer_confirmation, 'PENDING'), COALESCE(jm.dispute_reason, ''),
		       jm.photo_url, b.id, b.bill_number
		FROM jobs j
		JOIN booking_requests br ON br.id = j.request_id
		JOIN farmers f ON f.id = br.farmer_id
		JOIN fields fl ON fl.id = br.field_id
		JOIN villages v ON v.id = fl.village_id
		JOIN products p ON p.id = br.product_id
		LEFT JOIN machines m ON m.id = j.machine_id
		LEFT JOIN implements im ON im.id = j.implement_id
		LEFT JOIN operators op ON op.id = j.operator_id
		LEFT JOIN job_measurements jm ON jm.job_id = j.id
		LEFT JOIN bills b ON b.job_id = j.id
		WHERE ($1 = '' OR j.status = $1)
		ORDER BY
			CASE j.status WHEN 'DISPUTED' THEN 0 WHEN 'AT_RISK' THEN 1 WHEN 'ENDED' THEN 2 WHEN 'STARTED' THEN 3 WHEN 'CONFIRMED' THEN 4 WHEN 'RESOLVED' THEN 5 WHEN 'PLANNED' THEN 6 ELSE 7 END,
			j.planned_start DESC
		LIMIT 100
	`, statusFilter)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	list := make([]map[string]any, 0)
	for rows.Next() {
		var id, reqID, status, fID, fName, fPhone, vName, flLabel, pCode, pName, unit, mCode, mName, iCode, opName, conf, dReason string
		var mID, iID, opID, photoURL, billID, billNo *string
		var ps, pe time.Time
		var aStart, aEnd *time.Time
		var acres float64
		var rate int64
		var sMeter, eMeter, recArea, claimedArea *float64
		if rows.Scan(&id, &reqID, &status, &ps, &pe, &aStart, &aEnd,
			&fID, &fName, &fPhone, &vName, &flLabel, &acres,
			&pCode, &pName, &unit, &rate,
			&mID, &mCode, &mName, &iID, &iCode, &opID, &opName,
			&sMeter, &eMeter, &recArea, &claimedArea, &conf, &dReason, &photoURL, &billID, &billNo) == nil {
			list = append(list, map[string]any{
				"id": id, "request_id": reqID, "status": status,
				"planned_start": ps, "planned_end": pe, "actual_start": aStart, "actual_end": aEnd,
				"farmer_id": fID, "farmer_name": fName, "farmer_phone": fPhone,
				"village_name": vName, "field_label": flLabel, "field_acres": acres,
				"product_code": pCode, "product_name": pName, "billing_unit": unit, "base_rate_paise": rate,
				"machine_id": mID, "machine_code": mCode, "machine_name": mName,
				"implement_id": iID, "implement_code": iCode,
				"operator_id": opID, "operator_name": opName,
				"start_meter": sMeter, "end_meter": eMeter,
				"area_recorded": recArea, "farmer_claimed_acres": claimedArea,
				"farmer_confirmation": conf, "dispute_reason": dReason,
				"photo_url": photoURL, "bill_id": billID, "bill_number": billNo,
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"jobs": list})
}

func (s *Server) handleGetJob(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	var row map[string]any
	var reqID, status, fName, fPhone, vName, flLabel, pName, pCode, unit, mCode, opName, conf, dReason, resNote string
	var ps, pe time.Time
	var rate int64
	var sMeter, eMeter, recArea, claimedArea, resArea, resHrs *float64
	var photoURL *string
	err := s.pool.QueryRow(r.Context(), `
		SELECT j.request_id, j.status, j.planned_start, j.planned_end,
		       f.name, f.phone, v.name, fl.label, p.name, p.code, p.billing_unit, p.base_rate_paise,
		       COALESCE(m.code, ''), COALESCE(op.name, ''),
		       (SELECT value::float8 FROM meter_readings mr WHERE mr.job_id=j.id AND mr.kind='START'),
		       (SELECT value::float8 FROM meter_readings mr WHERE mr.job_id=j.id AND mr.kind='END'),
		       jm.area_acres_recorded::float8, jm.farmer_claimed_acres::float8,
		       jm.resolved_area_acres::float8, jm.resolved_hours::float8,
		       COALESCE(jm.farmer_confirmation, 'PENDING'), COALESCE(jm.dispute_reason, ''), COALESCE(jm.resolution_note, ''), jm.photo_url
		FROM jobs j
		JOIN booking_requests br ON br.id=j.request_id
		JOIN farmers f ON f.id=br.farmer_id
		JOIN fields fl ON fl.id=br.field_id
		JOIN villages v ON v.id=fl.village_id
		JOIN products p ON p.id=br.product_id
		LEFT JOIN machines m ON m.id=j.machine_id
		LEFT JOIN operators op ON op.id=j.operator_id
		LEFT JOIN job_measurements jm ON jm.job_id=j.id
		WHERE j.id=$1
	`, id).Scan(&reqID, &status, &ps, &pe, &fName, &fPhone, &vName, &flLabel, &pName, &pCode, &unit, &rate, &mCode, &opName, &sMeter, &eMeter, &recArea, &claimedArea, &resArea, &resHrs, &conf, &dReason, &resNote, &photoURL)
	if err != nil {
		writeErr(w, http.StatusNotFound, "NOT_FOUND", "Job not found", nil)
		return
	}
	events := make([]map[string]any, 0)
	if rows, err := s.pool.Query(r.Context(), `SELECT id, event_type, started_at, ended_at, billable, note, evidence_url FROM job_events WHERE job_id=$1 ORDER BY started_at`, id); err == nil {
		for rows.Next() {
			var eid, et, note string
			var st time.Time
			var en *time.Time
			var bil bool
			var ev *string
			if rows.Scan(&eid, &et, &st, &en, &bil, &note, &ev) == nil {
				events = append(events, map[string]any{"id": eid, "event_type": et, "started_at": st, "ended_at": en, "billable": bil, "note": note, "evidence_url": ev})
			}
		}
		rows.Close()
	}
	row = map[string]any{
		"id": id, "request_id": reqID, "status": status, "planned_start": ps, "planned_end": pe,
		"farmer_name": fName, "farmer_phone": fPhone, "village_name": vName, "field_label": flLabel,
		"product_name": pName, "product_code": pCode, "billing_unit": unit, "base_rate_paise": rate,
		"machine_code": mCode, "operator_name": opName,
		"start_meter": sMeter, "end_meter": eMeter,
		"area_recorded": recArea, "farmer_claimed_acres": claimedArea,
		"resolved_area_acres": resArea, "resolved_hours": resHrs,
		"farmer_confirmation": conf, "dispute_reason": dReason, "resolution_note": resNote,
		"photo_url": photoURL, "events": events,
	}
	writeJSON(w, http.StatusOK, row)
}

func (s *Server) ensureOperatorOwnsJob(r *http.Request, jobID string) error {
	c := auth.FromContext(r.Context())
	if c == nil {
		return fmt.Errorf("FORBIDDEN: authentication required")
	}
	if c.Role == domain.RoleOwner || c.Role == domain.RoleManager {
		return nil
	}
	if c.Role != domain.RoleOperator {
		return fmt.Errorf("FORBIDDEN: role %s cannot modify job execution", c.Role)
	}
	var assignedUserID *string
	err := s.pool.QueryRow(r.Context(), `
		SELECT o.user_id FROM jobs j LEFT JOIN operators o ON o.id=j.operator_id WHERE j.id=$1
	`, jobID).Scan(&assignedUserID)
	if err != nil {
		return fmt.Errorf("NOT_FOUND: job not found")
	}
	if assignedUserID == nil || *assignedUserID != c.UserID {
		return fmt.Errorf("FORBIDDEN: you can only act on jobs assigned to you")
	}
	return nil
}

func (s *Server) handleCancelJob(w http.ResponseWriter, r *http.Request) {
	jobID := chi.URLParam(r, "id")
	c := auth.FromContext(r.Context())
	var body struct {
		Reason string `json:"reason"`
	}
	if err := decodeJSONLax(r, &body); err != nil {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid body", nil)
		return
	}
	if err := service.CancelJob(r.Context(), s.pool, jobID, body.Reason, c.UserID, c.Name); err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "status": "CANCELLED"})
}

func (s *Server) handleMyJobs(w http.ResponseWriter, r *http.Request) {
	c := auth.FromContext(r.Context())
	var opID string
	if c.Role == domain.RoleOperator {
		if err := s.pool.QueryRow(r.Context(), `SELECT id FROM operators WHERE user_id=$1`, c.UserID).Scan(&opID); err != nil || opID == "" {
			// C6: Fail closed — return empty list when operator has no linked record
			writeJSON(w, http.StatusOK, map[string]any{"jobs": []any{}})
			return
		}
	} else if c.Role == domain.RoleOwner || c.Role == domain.RoleManager {
		opID = r.URL.Query().Get("operator_id")
		if opID == "" {
			// C6: Owner/Manager preview defaults to explicit operator_id or empty list (fail closed)
			if r.URL.Query().Get("all") != "true" {
				writeJSON(w, http.StatusOK, map[string]any{"jobs": []any{}})
				return
			}
		}
	} else {
		writeErr(w, http.StatusForbidden, "FORBIDDEN", "Only operators or office dispatchers can view operator jobs", nil)
		return
	}

	rows, err := s.pool.Query(r.Context(), `
		SELECT j.id, j.status, j.planned_start, j.planned_end,
		       f.name, f.phone, v.name, fl.label, fl.area_acres::float8, fl.lat, fl.lng,
		       p.code, p.name, p.name_hi, p.billing_unit, p.base_rate_paise,
		       j.machine_id, COALESCE(m.code, ''), COALESCE(m.name, ''),
		       COALESCE(im.code, ''), COALESCE(op.name, ''),
		       (SELECT value::float8 FROM meter_readings mr WHERE mr.job_id=j.id AND mr.kind='START'),
		       (SELECT value::float8 FROM meter_readings mr WHERE mr.job_id=j.id AND mr.kind='END'),
		       jm.area_acres_recorded::float8, COALESCE(jm.farmer_confirmation, 'PENDING'), jm.photo_url
		FROM jobs j
		JOIN booking_requests br ON br.id=j.request_id
		JOIN farmers f ON f.id=br.farmer_id
		JOIN fields fl ON fl.id=br.field_id
		JOIN villages v ON v.id=fl.village_id
		JOIN products p ON p.id=br.product_id
		LEFT JOIN machines m ON m.id=j.machine_id
		LEFT JOIN implements im ON im.id=j.implement_id
		LEFT JOIN operators op ON op.id=j.operator_id
		LEFT JOIN job_measurements jm ON jm.job_id=j.id
		WHERE ($1 = '' OR j.operator_id::text = $1)
		  AND j.status IN ('PLANNED', 'DISPATCHED', 'STARTED', 'PAUSED', 'ENDED', 'DISPUTED', 'AT_RISK')
		ORDER BY
			CASE j.status WHEN 'STARTED' THEN 0 WHEN 'PAUSED' THEN 1 WHEN 'ENDED' THEN 2 WHEN 'PLANNED' THEN 3 ELSE 4 END,
			j.planned_start ASC
		LIMIT 25
	`, opID)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	jobs := make([]map[string]any, 0)
	for rows.Next() {
		var id, status, fName, fPhone, vName, flLabel, pCode, pName, pNameHi, unit, mCode, mName, iCode, opName, conf string
		var ps, pe time.Time
		var acres float64
		var lat, lng, sMeter, eMeter, recArea *float64
		var rate int64
		var mID, photoURL *string
		if rows.Scan(&id, &status, &ps, &pe, &fName, &fPhone, &vName, &flLabel, &acres, &lat, &lng,
			&pCode, &pName, &pNameHi, &unit, &rate, &mID, &mCode, &mName, &iCode, &opName,
			&sMeter, &eMeter, &recArea, &conf, &photoURL) == nil {
			jobs = append(jobs, map[string]any{
				"id": id, "status": status, "planned_start": ps, "planned_end": pe,
				"farmer_name": fName, "farmer_phone": fPhone, "village_name": vName,
				"field_label": flLabel, "field_acres": acres, "lat": lat, "lng": lng,
				"product_code": pCode, "product_name": pName, "product_name_hi": pNameHi,
				"billing_unit": unit, "base_rate_paise": rate,
				"machine_id": mID, "machine_code": mCode, "machine_name": mName,
				"implement_code": iCode, "operator_name": opName,
				"start_meter": sMeter, "end_meter": eMeter,
				"area_recorded": recArea, "farmer_confirmation": conf, "photo_url": photoURL,
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"jobs": jobs})
}

func (s *Server) handleMyHours(w http.ResponseWriter, r *http.Request) {
	c := auth.FromContext(r.Context())
	var opID string
	var payRate int64 = 12000
	if c.Role == domain.RoleOperator {
		_ = s.pool.QueryRow(r.Context(), `SELECT id, pay_rate_paise_per_hour FROM operators WHERE user_id=$1`, c.UserID).Scan(&opID, &payRate)
	}
	var hours float64
	var jobCount int
	if opID != "" {
		_ = s.pool.QueryRow(r.Context(), `
			SELECT COUNT(*), COALESCE(SUM(GREATEST(EXTRACT(EPOCH FROM (COALESCE(actual_end, planned_end) - COALESCE(actual_start, planned_start)))/3600.0, 0)), 0)
			FROM jobs WHERE operator_id=$1 AND status IN ('ENDED','CONFIRMED','RESOLVED','BILLED','PAID')
			AND planned_start >= date_trunc('month', now())
		`, opID).Scan(&jobCount, &hours)
	} else {
		_ = s.pool.QueryRow(r.Context(), `
			SELECT COUNT(*), COALESCE(SUM(GREATEST(EXTRACT(EPOCH FROM (COALESCE(actual_end, planned_end) - COALESCE(actual_start, planned_start)))/3600.0, 0)), 0)
			FROM jobs WHERE status IN ('ENDED','CONFIRMED','RESOLVED','BILLED','PAID')
			AND planned_start >= date_trunc('month', now())
		`).Scan(&jobCount, &hours)
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"jobs_count":         jobCount,
		"hours_worked":       domain.Round2(hours),
		"pay_rate_paise":     payRate,
		"estimated_pay_paise": int64(hours * float64(payRate)),
	})
}

func (s *Server) handleStartJob(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if err := s.ensureOperatorOwnsJob(r, id); err != nil {
		writeServiceErr(w, err)
		return
	}
	c := auth.FromContext(r.Context())
	var body struct {
		MeterValue float64  `json:"meter_value"`
		Lat        *float64 `json:"lat"`
		Lng        *float64 `json:"lng"`
		PhotoURL   string   `json:"photo_url"`
	}
	if err := decodeJSONLax(r, &body); err != nil {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid body", nil)
		return
	}
	if err := service.StartJob(r.Context(), s.pool, id, body.MeterValue, body.Lat, body.Lng, body.PhotoURL, c.UserID); err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "status": "STARTED"})
}

func (s *Server) handleEndJob(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if err := s.ensureOperatorOwnsJob(r, id); err != nil {
		writeServiceErr(w, err)
		return
	}
	c := auth.FromContext(r.Context())
	var body struct {
		EndMeter           float64  `json:"end_meter"`
		AreaAcres          float64  `json:"area_acres"`
		PhotoURL           string   `json:"photo_url"`
		FarmerClaimedAcres *float64 `json:"farmer_claimed_acres"`
	}
	if err := decodeJSONLax(r, &body); err != nil {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid body", nil)
		return
	}
	res, err := service.EndJob(r.Context(), s.pool, id, body.EndMeter, body.AreaAcres, body.PhotoURL, body.FarmerClaimedAcres, c.UserID)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (s *Server) handleAddJobEvent(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if err := s.ensureOperatorOwnsJob(r, id); err != nil {
		writeServiceErr(w, err)
		return
	}
	c := auth.FromContext(r.Context())
	var body struct {
		EventType       string `json:"event_type"` // STUCK, WAITING_FARMER, BREAKDOWN, WEATHER, NOTE
		DurationMinutes int    `json:"duration_minutes"`
		Billable        bool   `json:"billable"`
		Note            string `json:"note"`
		EvidenceURL     string `json:"evidence_url"`
	}
	if err := decodeJSONLax(r, &body); err != nil || body.EventType == "" {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "event_type is required", nil)
		return
	}
	if !body.Billable && body.DurationMinutes <= 0 {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "Actual duration in minutes is required for non-billable pause events", nil)
		return
	}
	now := time.Now().UTC()
	var endAt *time.Time
	startAt := now
	if body.DurationMinutes > 0 {
		startAt = now.Add(-time.Duration(body.DurationMinutes) * time.Minute)
		e := now
		endAt = &e
	}
	var evID string
	err := s.pool.QueryRow(r.Context(), `
		INSERT INTO job_events (job_id, event_type, started_at, ended_at, billable, evidence_url, note, created_by)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id
	`, id, body.EventType, startAt, endAt, body.Billable, nullableEmpty(body.EvidenceURL), body.Note, c.UserID).Scan(&evID)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"id": evID})
}

func (s *Server) handleConfirmJob(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if err := s.ensureOperatorOwnsJob(r, id); err != nil {
		writeServiceErr(w, err)
		return
	}
	c := auth.FromContext(r.Context())
	var body struct {
		Method         string `json:"method"`          // OTP | MANAGER_OVERRIDE
		OTP            string `json:"otp"`             // required when method=OTP
		OverrideReason string `json:"override_reason"` // required when method=MANAGER_OVERRIDE
	}
	_ = decodeJSONLax(r, &body)
	if body.Method == "" {
		body.Method = "OTP"
	}
	if err := service.ConfirmJob(r.Context(), s.pool, service.ConfirmJobInput{
		JobID:          id,
		Method:         body.Method,
		OTP:            body.OTP,
		OverrideReason: body.OverrideReason,
		UserID:         c.UserID,
		UserName:       c.Name,
		UserRole:       c.Role,
	}); err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "status": "CONFIRMED"})
}

func (s *Server) handleGetConfirmLink(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if err := s.ensureOperatorOwnsJob(r, id); err != nil {
		writeServiceErr(w, err)
		return
	}
	tok, err := auth.SignToken(s.cfg.JWTSecret, auth.Claims{
		Scope:    "FARMER_CONFIRM",
		EntityID: id,
		Role:     domain.RoleFarmer,
	}, 24*time.Hour)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"token": tok,
		"path":  fmt.Sprintf("/f/confirm/%s?token=%s", id, tok),
	})
}

func (s *Server) handleDisputeJob(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if err := s.ensureOperatorOwnsJob(r, id); err != nil {
		writeServiceErr(w, err)
		return
	}
	c := auth.FromContext(r.Context())
	var body struct {
		Reason             string   `json:"reason"`
		FarmerClaimedAcres *float64 `json:"farmer_claimed_acres"`
	}
	if err := decodeJSONLax(r, &body); err != nil {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid body", nil)
		return
	}
	if err := service.DisputeJob(r.Context(), s.pool, id, body.Reason, body.FarmerClaimedAcres, c.UserID, c.Name); err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "status": "DISPUTED"})
}

func (s *Server) handleResolveJob(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	c := auth.FromContext(r.Context())
	var body struct {
		ResolvedAreaAcres *float64 `json:"resolved_area_acres"`
		ResolvedHours     *float64 `json:"resolved_hours"`
		Note              string   `json:"note"`
	}
	if err := decodeJSONLax(r, &body); err != nil {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid body", nil)
		return
	}
	if err := service.ResolveDispute(r.Context(), s.pool, id, body.ResolvedAreaAcres, body.ResolvedHours, body.Note, c.UserID, c.Name); err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "status": "RESOLVED"})
}

// Fleet, Diesel, Breakdowns, Service, Spares, Follow-ups
func (s *Server) handleListMachines(w http.ResponseWriter, r *http.Request) {
	rows, err := s.pool.Query(r.Context(), `
		SELECT m.id, m.code, m.name, m.type, m.reg_no, m.engine_hours::float8, m.status,
		       m.service_interval_hours::float8, m.last_service_hours::float8, m.next_service_hours::float8,
		       v.name, m.financed, m.insurance_expiry, m.permit_expiry,
		       (SELECT COUNT(*) FROM breakdowns b WHERE b.machine_id=m.id),
		       COALESCE((SELECT SUM(d.litres)::float8 FROM diesel_logs d WHERE d.machine_id=m.id), 0)
		FROM machines m JOIN villages v ON v.id=m.home_village_id
		ORDER BY m.type, m.code
	`)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	list := make([]map[string]any, 0)
	for rows.Next() {
		var id, code, name, typ, reg, status, vName string
		var eh, si, lsh, nsh, diesel float64
		var fin bool
		var ins, perm *time.Time
		var bds int
		if rows.Scan(&id, &code, &name, &typ, &reg, &eh, &status, &si, &lsh, &nsh, &vName, &fin, &ins, &perm, &bds, &diesel) == nil {
			list = append(list, map[string]any{
				"id": id, "code": code, "name": name, "type": typ, "reg_no": reg,
				"engine_hours": eh, "status": status, "service_interval_hours": si,
				"last_service_hours": lsh, "next_service_hours": nsh,
				"hours_to_service": domain.Round2(nsh - eh),
				"home_village": vName, "financed": fin,
				"insurance_expiry": fmtDatePtr(ins), "permit_expiry": fmtDatePtr(perm),
				"breakdowns_count": bds, "diesel_litres": diesel,
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"machines": list})
}

func (s *Server) handleUpdateMachineStatus(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	c := auth.FromContext(r.Context())
	var body struct {
		Status string `json:"status"`
		Reason string `json:"reason"`
	}
	if err := decodeJSONLax(r, &body); err != nil || body.Status == "" {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "status is required", nil)
		return
	}
	_, err := s.pool.Exec(r.Context(), `UPDATE machines SET status=$1, updated_at=now() WHERE id=$2`, body.Status, id)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	_ = service.WriteAudit(r.Context(), s.pool, "machine", id, "STATUS_CHANGED", nil, map[string]any{"status": body.Status}, c.UserID, c.Name, body.Reason)
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (s *Server) handleListDiesel(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	rows, err := s.pool.Query(r.Context(), `
		SELECT id, job_id, litres::float8, amount_paise, logged_at, note
		FROM diesel_logs WHERE machine_id=$1 ORDER BY logged_at DESC LIMIT 50
	`, id)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	list := make([]map[string]any, 0)
	for rows.Next() {
		var did, note string
		var jid *string
		var l float64
		var amt int64
		var at time.Time
		if rows.Scan(&did, &jid, &l, &amt, &at, &note) == nil {
			list = append(list, map[string]any{"id": did, "job_id": jid, "litres": l, "amount_paise": amt, "logged_at": at, "note": note})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"logs": list})
}

func (s *Server) handleAddDiesel(w http.ResponseWriter, r *http.Request) {
	mid := chi.URLParam(r, "id")
	c := auth.FromContext(r.Context())
	var body struct {
		JobID       *string `json:"job_id"`
		Litres      float64 `json:"litres"`
		AmountPaise int64   `json:"amount_paise"`
		Note        string  `json:"note"`
	}
	if err := decodeJSONLax(r, &body); err != nil || body.Litres <= 0 {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "positive litres required", nil)
		return
	}
	if body.AmountPaise <= 0 {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "actual fuel amount_paise is required (no fabricated default rate)", nil)
		return
	}
	// Use random unguessable filenames inside handleUpload in handlers_core; here just handle diesel insert
	var id string
	err := s.pool.QueryRow(r.Context(), `
		INSERT INTO diesel_logs (machine_id, job_id, litres, amount_paise, recorded_by, note)
		VALUES ($1,$2,$3,$4,$5,$6) RETURNING id
	`, mid, body.JobID, body.Litres, body.AmountPaise, c.UserID, body.Note).Scan(&id)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"id": id})
}

func (s *Server) handleReportBreakdown(w http.ResponseWriter, r *http.Request) {
	mid := chi.URLParam(r, "id")
	c := auth.FromContext(r.Context())
	var body struct {
		JobID       *string `json:"job_id"`
		Description string  `json:"description"`
		PhotoURL    string  `json:"photo_url"`
	}
	if err := decodeJSONLax(r, &body); err != nil || body.Description == "" {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "description is required", nil)
		return
	}
	res, err := service.ReportBreakdown(r.Context(), s.pool, mid, body.JobID, body.Description, body.PhotoURL, c.UserID, c.Name)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

func (s *Server) handleLogService(w http.ResponseWriter, r *http.Request) {
	mid := chi.URLParam(r, "id")
	c := auth.FromContext(r.Context())
	var body struct {
		EngineHours float64 `json:"engine_hours"`
		WorkDone    string  `json:"work_done"`
		PartsUsed   string  `json:"parts_used"`
		CostPaise   int64   `json:"cost_paise"`
	}
	if err := decodeJSONLax(r, &body); err != nil || body.WorkDone == "" {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "work_done is required", nil)
		return
	}
	if err := service.LogService(r.Context(), s.pool, mid, body.EngineHours, body.WorkDone, body.PartsUsed, body.CostPaise, c.UserID, c.Name); err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (s *Server) handleListBreakdowns(w http.ResponseWriter, r *http.Request) {
	rows, err := s.pool.Query(r.Context(), `
		SELECT b.id, b.machine_id, m.code, m.name, b.description, b.status, b.reported_at, b.resolved_at, b.resolution_note
		FROM breakdowns b JOIN machines m ON m.id=b.machine_id
		ORDER BY b.reported_at DESC LIMIT 50
	`)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	list := make([]map[string]any, 0)
	for rows.Next() {
		var id, mid, code, name, desc, status, rnote string
		var repAt time.Time
		var resAt *time.Time
		if rows.Scan(&id, &mid, &code, &name, &desc, &status, &repAt, &resAt, &rnote) == nil {
			list = append(list, map[string]any{
				"id": id, "machine_id": mid, "machine_code": code, "machine_name": name,
				"description": desc, "status": status, "reported_at": repAt, "resolved_at": resAt, "resolution_note": rnote,
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"breakdowns": list})
}

func (s *Server) handleListSpares(w http.ResponseWriter, r *http.Request) {
	rows, err := s.pool.Query(r.Context(), `SELECT id, name, compatible_with, stock, min_stock, unit_cost_paise FROM spare_parts ORDER BY name`)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	list := make([]map[string]any, 0)
	for rows.Next() {
		var id, name, comp string
		var stock, minStock int
		var cost int64
		if rows.Scan(&id, &name, &comp, &stock, &minStock, &cost) == nil {
			list = append(list, map[string]any{
				"id": id, "name": name, "compatible_with": comp, "stock": stock,
				"min_stock": minStock, "unit_cost_paise": cost, "low_stock": stock < minStock,
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"spares": list})
}

func (s *Server) handleListFollowups(w http.ResponseWriter, r *http.Request) {
	rows, err := s.pool.Query(r.Context(), `
		SELECT sf.id, sf.source_job_id, f.name, f.phone, v.name, fl.label, fl.area_acres::float8,
		       p.name, sf.reason, sf.expires_at, sf.status, sf.converted_request_id
		FROM seasonal_followups sf
		JOIN farmers f ON f.id=sf.farmer_id
		JOIN fields fl ON fl.id=sf.field_id
		JOIN villages v ON v.id=fl.village_id
		JOIN products p ON p.id=sf.suggested_product_id
		ORDER BY sf.created_at DESC
	`)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	list := make([]map[string]any, 0)
	for rows.Next() {
		var id, sjid, fname, phone, vname, flabel, pname, reason, status string
		var acres float64
		var exp time.Time
		var crid *string
		if rows.Scan(&id, &sjid, &fname, &phone, &vname, &flabel, &acres, &pname, &reason, &exp, &status, &crid) == nil {
			list = append(list, map[string]any{
				"id": id, "source_job_id": sjid, "farmer_name": fname, "farmer_phone": phone,
				"village_name": vname, "field_label": flabel, "area_acres": acres,
				"suggested_product": pname, "reason": reason, "expires_at": exp,
				"status": status, "converted_request_id": crid,
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"followups": list})
}

func (s *Server) handleConvertFollowup(w http.ResponseWriter, r *http.Request) {
	fid := chi.URLParam(r, "id")
	c := auth.FromContext(r.Context())
	ctx := r.Context()
	var farmerID, fieldID, prodID string
	if err := s.pool.QueryRow(ctx, `SELECT farmer_id, field_id, suggested_product_id FROM seasonal_followups WHERE id=$1 AND status='SUGGESTED'`, fid).Scan(&farmerID, &fieldID, &prodID); err != nil {
		writeErr(w, http.StatusNotFound, "NOT_FOUND", "Open follow-up not found", nil)
		return
	}
	ws := time.Now().UTC().Add(24 * time.Hour)
	we := ws.Add(48 * time.Hour)
	var reqID string
	err := s.pool.QueryRow(ctx, `
		INSERT INTO booking_requests (farmer_id, field_id, product_id, crop, window_start, window_end, status, notes)
		VALUES ($1,$2,$3,'Wheat residue',$4,$5,'QUEUED','Converted from post-harvest Straw Reaper suggestion') RETURNING id
	`, farmerID, fieldID, prodID, ws, we).Scan(&reqID)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	_, _ = s.pool.Exec(ctx, `UPDATE seasonal_followups SET status='CONVERTED', converted_request_id=$1 WHERE id=$2`, reqID, fid)
	_, _ = s.pool.Exec(ctx, `INSERT INTO queue_events (request_id, event_type, reason, by_user) VALUES ($1,'ENQUEUED','Post-harvest Straw Reaper follow-up',$2)`, reqID, c.UserID)
	writeJSON(w, http.StatusCreated, map[string]any{"request_id": reqID})
}

// Small Tools Rental
func (s *Server) handleListTools(w http.ResponseWriter, r *http.Request) {
	rows, err := s.pool.Query(r.Context(), `
		SELECT t.id, t.tag, t.name, t.type, t.daily_rate_paise, t.deposit_paise, t.status, t.condition,
		       tr.id, f.name, f.phone, tr.out_at, tr.due_at, tr.status, tr.damage_note
		FROM tools t
		LEFT JOIN tool_rentals tr ON tr.tool_id = t.id AND tr.status IN ('ISSUED','OVERDUE','ESCALATED')
		LEFT JOIN farmers f ON f.id = tr.farmer_id
		ORDER BY t.tag
	`)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	list := make([]map[string]any, 0)
	now := time.Now().UTC()
	for rows.Next() {
		var id, tag, name, typ, status, cond string
		var rate, dep int64
		var rid, fname, fphone, rstat, dnote *string
		var outAt, dueAt *time.Time
		if rows.Scan(&id, &tag, &name, &typ, &rate, &dep, &status, &cond, &rid, &fname, &fphone, &outAt, &dueAt, &rstat, &dnote) == nil {
			overdue := dueAt != nil && now.After(*dueAt)
			list = append(list, map[string]any{
				"id": id, "tag": tag, "name": name, "type": typ,
				"daily_rate_paise": rate, "deposit_paise": dep,
				"status": status, "condition": cond,
				"active_rental_id": rid, "holder_name": fname, "holder_phone": fphone,
				"out_at": outAt, "due_at": dueAt, "rental_status": rstat,
				"is_overdue": overdue, "damage_note": dnote,
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"tools": list})
}

func (s *Server) handleListToolRentals(w http.ResponseWriter, r *http.Request) {
	rows, err := s.pool.Query(r.Context(), `
		SELECT tr.id, t.tag, t.name, f.name, f.phone, v.name, tr.out_at, tr.due_at, tr.in_at,
		       tr.daily_rate_paise, tr.late_fee_rate_paise, tr.deposit_paise, tr.base_days, tr.base_rental_paise,
		       tr.unpaid_rental_paise, tr.late_days, tr.late_fee_paise, tr.damage_cost_paise, tr.damage_note,
		       tr.settlement_amount_paise, tr.condition_out, tr.condition_in, tr.status
		FROM tool_rentals tr
		JOIN tools t ON t.id=tr.tool_id
		JOIN farmers f ON f.id=tr.farmer_id
		JOIN villages v ON v.id=f.village_id
		ORDER BY
			CASE tr.status WHEN 'OVERDUE' THEN 0 WHEN 'ESCALATED' THEN 1 WHEN 'ISSUED' THEN 2 ELSE 3 END,
			tr.due_at ASC
	`)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	list := make([]map[string]any, 0)
	now := time.Now().UTC()
	for rows.Next() {
		var id, tag, tname, fname, fphone, vname, dnote, cout, cin, status string
		var outAt, dueAt time.Time
		var inAt *time.Time
		var dr, lfr, dep, br, ur, lf, dc int64
		var sa *int64
		var bd, ld int
		if rows.Scan(&id, &tag, &tname, &fname, &fphone, &vname, &outAt, &dueAt, &inAt,
			&dr, &lfr, &dep, &bd, &br, &ur, &ld, &lf, &dc, &dnote, &sa, &cout, &cin, &status) == nil {
			overdue := (status == "ISSUED" || status == "OVERDUE" || status == "ESCALATED") && now.After(dueAt)
			list = append(list, map[string]any{
				"id": id, "tool_tag": tag, "tool_name": tname,
				"farmer_name": fname, "farmer_phone": fphone, "village_name": vname,
				"out_at": outAt, "due_at": dueAt, "in_at": inAt,
				"daily_rate_paise": dr, "late_fee_rate_paise": lfr, "deposit_paise": dep,
				"base_days": bd, "base_rental_paise": br, "unpaid_rental_paise": ur,
				"late_days": ld, "late_fee_paise": lf, "damage_cost_paise": dc, "damage_note": dnote,
				"settlement_amount_paise": sa, "condition_out": cout, "condition_in": cin,
				"status": status, "is_overdue": overdue,
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"rentals": list})
}

func (s *Server) handleListOverdueTools(w http.ResponseWriter, r *http.Request) {
	rows, err := s.pool.Query(r.Context(), `
		SELECT tr.id, t.tag, t.name, f.name, f.phone, tr.due_at, tr.deposit_paise, tr.late_fee_rate_paise, tr.damage_note
		FROM tool_rentals tr
		JOIN tools t ON t.id=tr.tool_id
		JOIN farmers f ON f.id=tr.farmer_id
		WHERE tr.status IN ('ISSUED','OVERDUE','ESCALATED') AND tr.due_at < now()
		ORDER BY tr.due_at ASC
	`)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	list := make([]map[string]any, 0)
	for rows.Next() {
		var id, tag, tname, fname, fphone, dnote string
		var dueAt time.Time
		var dep, lfr int64
		if rows.Scan(&id, &tag, &tname, &fname, &fphone, &dueAt, &dep, &lfr, &dnote) == nil {
			daysLate := int((time.Since(dueAt).Hours() + 23.9) / 24.0)
			if daysLate < 1 {
				daysLate = 1
			}
			list = append(list, map[string]any{
				"id": id, "tool_tag": tag, "tool_name": tname, "farmer_name": fname, "farmer_phone": fphone,
				"due_at": dueAt, "days_late": daysLate, "estimated_late_fee_paise": int64(daysLate) * lfr,
				"deposit_paise": dep, "damage_note": dnote,
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"overdue": list})
}

func (s *Server) handleCheckoutTool(w http.ResponseWriter, r *http.Request) {
	toolID := chi.URLParam(r, "id")
	c := auth.FromContext(r.Context())
	var body struct {
		FarmerID          string `json:"farmer_id"`
		DueAt             string `json:"due_at"`
		Days              int    `json:"days"`
		ConditionOut      string `json:"condition_out"`
		PhotoOutURL       string `json:"photo_out_url"`
		RentalPaidUpfront bool   `json:"rental_paid_upfront"`
	}
	if err := decodeJSONLax(r, &body); err != nil || body.FarmerID == "" {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "farmer_id is required", nil)
		return
	}
	dueAt := time.Now().UTC().Add(24 * time.Hour)
	if body.Days > 0 {
		dueAt = time.Now().UTC().Add(time.Duration(body.Days) * 24 * time.Hour)
	} else if body.DueAt != "" {
		if t, err := time.Parse(time.RFC3339, body.DueAt); err == nil {
			dueAt = t.UTC()
		}
	}
	rentalID, err := service.CheckoutTool(r.Context(), s.pool, toolID, body.FarmerID, dueAt, body.ConditionOut, body.PhotoOutURL, body.RentalPaidUpfront, c.UserID, c.Name)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"rental_id": rentalID, "due_at": dueAt})
}

func (s *Server) handleCheckinTool(w http.ResponseWriter, r *http.Request) {
	rentalID := chi.URLParam(r, "id")
	c := auth.FromContext(r.Context())
	var body struct {
		InAt            *string `json:"in_at"`
		ConditionIn     string  `json:"condition_in"`
		PhotoInURL      string  `json:"photo_in_url"`
		DamageCostPaise int64   `json:"damage_cost_paise"`
		DamageNote      string  `json:"damage_note"`
	}
	if err := decodeJSONLax(r, &body); err != nil {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid body", nil)
		return
	}
	if body.ConditionIn == "" {
		body.ConditionIn = "GOOD"
	}
	var inTime *time.Time
	if body.InAt != nil && *body.InAt != "" {
		if t, err := time.Parse(time.RFC3339, *body.InAt); err == nil {
			inTime = &t
		}
	}
	st, err := service.CheckinTool(r.Context(), s.pool, rentalID, inTime, body.ConditionIn, body.PhotoInURL, body.DamageCostPaise, body.DamageNote, c.UserID, c.Name)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"message":    fmt.Sprintf("Tool settled (%s)", rentalID[:8]),
		"settlement": st,
	})
}

func nullableEmpty(s string) any {
	if s == "" {
		return nil
	}
	return s
}

func fmtDatePtr(t *time.Time) any {
	if t == nil {
		return nil
	}
	return t.Format("2006-01-02")
}
