package httpapi

import (
	"fmt"
	"net/http"
	"time"

	"dharti-agri-rentals/backend/internal/auth"
	"dharti-agri-rentals/backend/internal/service"
	"github.com/go-chi/chi/v5"
)

func (s *Server) handleListInbox(w http.ResponseWriter, r *http.Request) {
	agingHours := service.GetConfigFloat(r.Context(), s.pool, "inbox_aging_alert_hours", 2)
	rows, err := s.pool.Query(r.Context(), `
		SELECT i.id, i.channel, i.received_at, i.caller_phone, i.caller_name, i.raw_content,
		       i.attachment_url, i.status, i.linked_request_id, i.resolution_reason,
		       COALESCE(u.name, ''), i.handled_at
		FROM inbox_items i
		LEFT JOIN users u ON u.id = i.handled_by
		ORDER BY
			CASE WHEN i.status IN ('NEW', 'CALLED_BACK', 'TRIAGED') THEN 0 ELSE 1 END,
			i.received_at ASC
	`)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	now := time.Now().UTC()
	items := make([]map[string]any, 0)
	for rows.Next() {
		var id, ch, phone, name, raw, status, reason, hby string
		var recAt time.Time
		var att, reqID *string
		var hAt *time.Time
		if rows.Scan(&id, &ch, &recAt, &phone, &name, &raw, &att, &status, &reqID, &reason, &hby, &hAt) == nil {
			ageHrs := now.Sub(recAt).Hours()
			isOpen := status == "NEW" || status == "CALLED_BACK" || status == "TRIAGED"
			items = append(items, map[string]any{
				"id": id, "channel": ch, "received_at": recAt, "caller_phone": phone,
				"caller_name": name, "raw_content": raw, "attachment_url": att,
				"status": status, "linked_request_id": reqID, "resolution_reason": reason,
				"handled_by_name": hby, "handled_at": hAt,
				"age_hours":  ageHrs,
				"aging_red":  isOpen && ageHrs >= agingHours,
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items, "aging_alert_hours": agingHours})
}

func (s *Server) handleCreateInbox(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Channel       string  `json:"channel"`
		CallerPhone   string  `json:"caller_phone"`
		CallerName    string  `json:"caller_name"`
		RawContent    string  `json:"raw_content"`
		AttachmentURL *string `json:"attachment_url"`
	}
	if err := decodeJSONLax(r, &body); err != nil || body.Channel == "" {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "channel is required", nil)
		return
	}
	if body.RawContent == "" && body.Channel == "MISSED_CALL" {
		body.RawContent = "Missed call — needs callback"
	}
	var id string
	err := s.pool.QueryRow(r.Context(), `
		INSERT INTO inbox_items (channel, caller_phone, caller_name, raw_content, attachment_url, status)
		VALUES ($1, $2, $3, $4, $5, 'NEW') RETURNING id
	`, body.Channel, body.CallerPhone, body.CallerName, body.RawContent, body.AttachmentURL).Scan(&id)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"id": id})
}

func (s *Server) handleInboxCallback(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	c := auth.FromContext(r.Context())
	_, err := s.pool.Exec(r.Context(), `
		UPDATE inbox_items SET status='CALLED_BACK', handled_by=$1, handled_at=now() WHERE id=$2 AND status='NEW'
	`, c.UserID, id)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (s *Server) handleConvertInbox(w http.ResponseWriter, r *http.Request) {
	inboxID := chi.URLParam(r, "id")
	c := auth.FromContext(r.Context())
	var body struct {
		FarmerID    string  `json:"farmer_id"`
		FieldID     string  `json:"field_id"`
		ProductID   string  `json:"product_id"`
		Crop        string  `json:"crop"`
		WindowStart string  `json:"window_start"`
		WindowEnd   string  `json:"window_end"`
		SowBy       *string `json:"sow_by"`
		Notes       string  `json:"notes"`
	}
	if err := decodeJSONLax(r, &body); err != nil || body.FarmerID == "" || body.FieldID == "" || body.ProductID == "" {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "farmer_id, field_id, and product_id are required", nil)
		return
	}
	ws := time.Now().UTC().Add(2 * time.Hour)
	we := ws.Add(24 * time.Hour)
	if body.WindowStart != "" {
		if t, err := time.Parse(time.RFC3339, body.WindowStart); err == nil {
			ws = t.UTC()
		}
	}
	if body.WindowEnd != "" {
		if t, err := time.Parse(time.RFC3339, body.WindowEnd); err == nil {
			we = t.UTC()
		}
	}
	if !we.After(ws) {
		we = ws.Add(8 * time.Hour)
	}

	ctx := r.Context()
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer tx.Rollback(ctx)

	var reqID string
	var grpID *string
	_ = tx.QueryRow(ctx, `SELECT group_id FROM group_members WHERE farmer_id=$1 LIMIT 1`, body.FarmerID).Scan(&grpID)
	err = tx.QueryRow(ctx, `
		INSERT INTO booking_requests (farmer_id, field_id, product_id, crop, window_start, window_end, sow_by, status, group_id, notes, source_inbox_id)
		VALUES ($1, $2, $3, $4, $5, $6, $7, 'QUEUED', $8, $9, $10) RETURNING id
	`, body.FarmerID, body.FieldID, body.ProductID, body.Crop, ws, we, body.SowBy, grpID, body.Notes, inboxID).Scan(&reqID)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	_, err = tx.Exec(ctx, `
		UPDATE inbox_items SET status='CONVERTED', linked_request_id=$1, handled_by=$2, handled_at=now() WHERE id=$3
	`, reqID, c.UserID, inboxID)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	_, _ = tx.Exec(ctx, `INSERT INTO queue_events (request_id, event_type, reason, by_user) VALUES ($1, 'ENQUEUED', 'Converted from intake inbox', $2)`, reqID, c.UserID)

	var phone, lang, prodName string
	_ = tx.QueryRow(ctx, `SELECT phone, language FROM farmers WHERE id=$1`, body.FarmerID).Scan(&phone, &lang)
	_ = tx.QueryRow(ctx, `SELECT name FROM products WHERE id=$1`, body.ProductID).Scan(&prodName)
	msg := service.FormatTemplate("REQUEST_RECEIVED", lang, map[string]string{"product": prodName, "ref": reqID[:8]})
	_ = service.LogNotificationTx(ctx, tx, phone, "FARMER", "WHATSAPP", "REQUEST_RECEIVED", lang, msg, map[string]any{"request_id": reqID})

	if err := tx.Commit(ctx); err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"request_id": reqID})
}

func (s *Server) handleCloseInbox(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	c := auth.FromContext(r.Context())
	var body struct {
		Status string `json:"status"` // DUPLICATE, REJECTED, EXPIRED
		Reason string `json:"reason"`
	}
	if err := decodeJSONLax(r, &body); err != nil {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid body", nil)
		return
	}
	if body.Status != "DUPLICATE" && body.Status != "REJECTED" && body.Status != "EXPIRED" {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "status must be DUPLICATE, REJECTED, or EXPIRED (inbox items cannot be deleted)", nil)
		return
	}
	if body.Status == "REJECTED" && body.Reason == "" {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "reason is required when rejecting an inbox item", nil)
		return
	}
	_, err := s.pool.Exec(r.Context(), `
		UPDATE inbox_items SET status=$1, resolution_reason=$2, handled_by=$3, handled_at=now() WHERE id=$4
	`, body.Status, body.Reason, c.UserID, id)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (s *Server) handleListRequests(w http.ResponseWriter, r *http.Request) {
	statusFilter := r.URL.Query().Get("status")
	rows, err := s.pool.Query(r.Context(), `
		SELECT br.id, br.farmer_id, f.name, v.name, br.field_id, fl.label, fl.area_acres::float8,
		       br.product_id, p.code, p.name, br.crop, br.window_start, br.window_end, br.sow_by,
		       br.status, br.priority_override, br.override_reason, br.requested_at, br.notes
		FROM booking_requests br
		JOIN farmers f ON f.id = br.farmer_id
		JOIN villages v ON v.id = f.village_id
		JOIN fields fl ON fl.id = br.field_id
		JOIN products p ON p.id = br.product_id
		WHERE ($1 = '' OR br.status = $1)
		ORDER BY br.requested_at DESC
		LIMIT 100
	`, statusFilter)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	list := make([]map[string]any, 0)
	for rows.Next() {
		var id, fid, fname, vname, flid, fllabel, pid, pcode, pname, crop, status, ovReason, notes string
		var acres float64
		var ws, we, reqAt time.Time
		var sowBy *time.Time
		var po int
		if rows.Scan(&id, &fid, &fname, &vname, &flid, &fllabel, &acres, &pid, &pcode, &pname, &crop, &ws, &we, &sowBy, &status, &po, &ovReason, &reqAt, &notes) == nil {
			list = append(list, map[string]any{
				"id": id, "farmer_id": fid, "farmer_name": fname, "village_name": vname,
				"field_id": flid, "field_label": fllabel, "area_acres": acres,
				"product_id": pid, "product_code": pcode, "product_name": pname,
				"crop": crop, "window_start": ws, "window_end": we, "sow_by": sowBy,
				"status": status, "priority_override": po, "override_reason": ovReason,
				"requested_at": reqAt, "notes": notes,
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"requests": list})
}

func (s *Server) handleCreateRequest(w http.ResponseWriter, r *http.Request) {
	c := auth.FromContext(r.Context())
	var body struct {
		FarmerID    string  `json:"farmer_id"`
		FieldID     string  `json:"field_id"`
		ProductID   string  `json:"product_id"`
		Crop        string  `json:"crop"`
		WindowStart string  `json:"window_start"`
		WindowEnd   string  `json:"window_end"`
		SowBy       *string `json:"sow_by"`
		Notes       string  `json:"notes"`
	}
	if err := decodeJSONLax(r, &body); err != nil || body.FarmerID == "" || body.FieldID == "" || body.ProductID == "" {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "farmer_id, field_id, and product_id are required", nil)
		return
	}
	ws := time.Now().UTC().Add(2 * time.Hour)
	we := ws.Add(24 * time.Hour)
	if body.WindowStart != "" {
		if t, err := time.Parse(time.RFC3339, body.WindowStart); err == nil {
			ws = t.UTC()
		}
	}
	if body.WindowEnd != "" {
		if t, err := time.Parse(time.RFC3339, body.WindowEnd); err == nil {
			we = t.UTC()
		}
	}
	if !we.After(ws) {
		we = ws.Add(8 * time.Hour)
	}
	ctx := r.Context()
	var grpID *string
	_ = s.pool.QueryRow(ctx, `SELECT group_id FROM group_members WHERE farmer_id=$1 LIMIT 1`, body.FarmerID).Scan(&grpID)
	var reqID string
	err := s.pool.QueryRow(ctx, `
		INSERT INTO booking_requests (farmer_id, field_id, product_id, crop, window_start, window_end, sow_by, status, group_id, notes)
		VALUES ($1,$2,$3,$4,$5,$6,$7,'QUEUED',$8,$9) RETURNING id
	`, body.FarmerID, body.FieldID, body.ProductID, body.Crop, ws, we, body.SowBy, grpID, body.Notes).Scan(&reqID)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	_, _ = s.pool.Exec(ctx, `INSERT INTO queue_events (request_id, event_type, reason, by_user) VALUES ($1,'ENQUEUED','Direct booking request',$2)`, reqID, c.UserID)

	var phone, lang, prodName string
	_ = s.pool.QueryRow(ctx, `SELECT phone, language FROM farmers WHERE id=$1`, body.FarmerID).Scan(&phone, &lang)
	_ = s.pool.QueryRow(ctx, `SELECT name FROM products WHERE id=$1`, body.ProductID).Scan(&prodName)
	msg := service.FormatTemplate("REQUEST_RECEIVED", lang, map[string]string{"product": prodName, "ref": reqID[:8]})
	_ = service.LogNotification(ctx, s.pool, phone, "FARMER", "WHATSAPP", "REQUEST_RECEIVED", lang, msg, map[string]any{"request_id": reqID})

	writeJSON(w, http.StatusCreated, map[string]any{"id": reqID})
}

func (s *Server) handleUpdateRequest(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	c := auth.FromContext(r.Context())
	var body struct {
		Notes string `json:"notes"`
	}
	if err := decodeJSONLax(r, &body); err != nil {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid body", nil)
		return
	}
	// C7: Status cannot be arbitrarily overwritten here; use queue override, assign, or cancel endpoints.
	if body.Notes == "" {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "Only notes can be updated via PATCH /requests/{id}; use /queue/{id}/override or /jobs/{id}/cancel for state changes", nil)
		return
	}
	_, err := s.pool.Exec(r.Context(), `
		UPDATE booking_requests SET notes=$1, updated_at=now() WHERE id=$2
	`, body.Notes, id)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	_ = service.WriteAudit(r.Context(), s.pool, "booking_request", id, "REQUEST_NOTES_UPDATED", nil, map[string]any{"notes": body.Notes}, c.UserID, c.Name, "Updated request notes")
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (s *Server) handleGetQueue(w http.ResponseWriter, r *http.Request) {
	entries, err := service.ListQueue(r.Context(), s.pool)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"queue": entries})
}

func (s *Server) handleQueueOverride(w http.ResponseWriter, r *http.Request) {
	reqID := chi.URLParam(r, "id")
	c := auth.FromContext(r.Context())
	var body struct {
		PriorityOverride int    `json:"priority_override"`
		Reason           string `json:"reason"`
	}
	if err := decodeJSONLax(r, &body); err != nil {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid body", nil)
		return
	}
	if body.PriorityOverride == 0 {
		body.PriorityOverride = 10
	}
	if len(body.Reason) < 3 {
		writeErr(w, http.StatusBadRequest, "OVERRIDE_REASON_REQUIRED", "A mandatory reason is required for any queue priority override", nil)
		return
	}
	updated, err := service.OverrideQueuePriority(r.Context(), s.pool, reqID, body.PriorityOverride, body.Reason, c.UserID, c.Name)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"message": fmt.Sprintf("Priority override logged (rank #%d)", updated.Rank),
		"entry":   updated,
	})
}
