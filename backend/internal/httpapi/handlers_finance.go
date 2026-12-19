package httpapi

import (
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"dharti-agri-rentals/backend/internal/auth"
	"dharti-agri-rentals/backend/internal/domain"
	"dharti-agri-rentals/backend/internal/service"
	"github.com/go-chi/chi/v5"
)

func (s *Server) handleListBills(w http.ResponseWriter, r *http.Request) {
	farmerID := r.URL.Query().Get("farmer_id")
	rows, err := s.pool.Query(r.Context(), `
		SELECT b.id, b.bill_number, b.farmer_id, f.name, v.name, b.job_id, b.tool_rental_id,
		       b.kind, b.subtotal_paise, b.tax_rate_percent::float8, b.tax_paise, b.total_paise,
		       b.paid_paise, b.tax_note, b.rate_source, b.status, b.due_date, b.issued_at, b.reason
		FROM bills b
		JOIN farmers f ON f.id=b.farmer_id
		JOIN villages v ON v.id=f.village_id
		WHERE ($1 = '' OR b.farmer_id::text = $1)
		ORDER BY b.issued_at DESC
		LIMIT 100
	`, farmerID)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	list := make([]map[string]any, 0)
	for rows.Next() {
		var id, bno, fid, fname, vname, kind, tnote, rsrc, status, reason string
		var jid, trid *string
		var sub, tax, tot, paid int64
		var trate float64
		var dd, iss time.Time
		if rows.Scan(&id, &bno, &fid, &fname, &vname, &jid, &trid, &kind, &sub, &trate, &tax, &tot, &paid, &tnote, &rsrc, &status, &dd, &iss, &reason) == nil {
			bal := tot - paid
			if tot < 0 {
				bal = 0
			}
			list = append(list, map[string]any{
				"id": id, "bill_number": bno, "farmer_id": fid, "farmer_name": fname, "village_name": vname,
				"job_id": jid, "tool_rental_id": trid, "kind": kind,
				"subtotal_paise": sub, "tax_rate_percent": trate, "tax_paise": tax,
				"total_paise": tot, "paid_paise": paid, "balance_paise": bal,
				"tax_note": tnote, "rate_source": rsrc, "status": status,
				"due_date": dd.Format("2006-01-02"), "issued_at": iss, "reason": reason,
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"bills": list})
}

func (s *Server) handleGenerateBill(w http.ResponseWriter, r *http.Request) {
	jobID := chi.URLParam(r, "id")
	c := auth.FromContext(r.Context())
	bill, err := service.GenerateBillForJob(r.Context(), s.pool, jobID, c.UserID, c.Name)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, bill)
}

func (s *Server) handleGetBill(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	bill, err := service.GetBillByID(r.Context(), s.pool, id)
	if err != nil {
		writeErr(w, http.StatusNotFound, "NOT_FOUND", "Bill not found", nil)
		return
	}
	writeJSON(w, http.StatusOK, bill)
}

func (s *Server) handleGetBillLink(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	tok, err := auth.SignToken(s.cfg.JWTSecret, auth.Claims{
		Scope:    "FARMER_LINK",
		EntityID: id,
		Role:     domain.RoleFarmer,
	}, 7*24*time.Hour)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"token": tok,
		"path":  fmt.Sprintf("/f/bill/%s?token=%s", id, tok),
	})
}

func (s *Server) handlePublicBill(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	tok := r.URL.Query().Get("token")
	// C5: Fail closed — token is MANDATORY on signed farmer bill links
	if tok == "" {
		writeErr(w, http.StatusUnauthorized, "TOKEN_REQUIRED", "A valid signed link token is required to view this bill", nil)
		return
	}
	claims, err := auth.VerifyToken(s.cfg.JWTSecret, tok)
	if err != nil || claims.Scope != "FARMER_LINK" || claims.EntityID != id {
		writeErr(w, http.StatusUnauthorized, "INVALID_LINK", "Link is invalid or expired", nil)
		return
	}
	bill, err := service.GetBillByID(r.Context(), s.pool, id)
	if err != nil {
		writeErr(w, http.StatusNotFound, "NOT_FOUND", "Bill not found", nil)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"bill":   bill,
		"upi_id": "dharti.agri@upi",
	})
}

func (s *Server) handlePublicQueue(w http.ResponseWriter, r *http.Request) {
	reqID := chi.URLParam(r, "requestId")
	tok := r.URL.Query().Get("token")
	// C5: Fail closed — signed token required
	if tok == "" {
		writeErr(w, http.StatusUnauthorized, "TOKEN_REQUIRED", "Signed queue link token is required", nil)
		return
	}
	claims, err := auth.VerifyToken(s.cfg.JWTSecret, tok)
	if err != nil || claims.Scope != "FARMER_QUEUE" || claims.EntityID != reqID {
		writeErr(w, http.StatusUnauthorized, "INVALID_LINK", "Link is invalid or expired", nil)
		return
	}
	entries, err := service.ListQueue(r.Context(), s.pool)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	for _, e := range entries {
		if e.ID == reqID {
			writeJSON(w, http.StatusOK, map[string]any{
				"rank":           e.Rank,
				"total_in_queue": len(entries),
				"status":         e.Status,
				"product_name":   e.ProductName,
				"urgency_label":  e.UrgencyLabel,
				"sow_by":         e.SowBy,
				"village_name":   e.VillageName,
			})
			return
		}
	}
	writeErr(w, http.StatusNotFound, "NOT_FOUND", "Request is not currently in the open queue", nil)
}

func (s *Server) handlePublicConfirmView(w http.ResponseWriter, r *http.Request) {
	jobID := chi.URLParam(r, "jobId")
	tok := r.URL.Query().Get("token")
	if tok == "" {
		writeErr(w, http.StatusUnauthorized, "TOKEN_REQUIRED", "Signed confirmation link token required", nil)
		return
	}
	claims, err := auth.VerifyToken(s.cfg.JWTSecret, tok)
	if err != nil || claims.Scope != "FARMER_CONFIRM" || claims.EntityID != jobID {
		writeErr(w, http.StatusUnauthorized, "INVALID_LINK", "Link is invalid or expired", nil)
		return
	}
	var fName, vName, flLabel, pName, pNameHi, unit, status, conf string
	var rate int64
	var area, sMeter, eMeter *float64
	err = s.pool.QueryRow(r.Context(), `
		SELECT f.name, v.name, fl.label, p.name, p.name_hi, p.billing_unit, p.base_rate_paise, j.status,
		       COALESCE(jm.farmer_confirmation, 'PENDING'), jm.area_acres_recorded::float8,
		       (SELECT value::float8 FROM meter_readings mr WHERE mr.job_id=j.id AND mr.kind='START'),
		       (SELECT value::float8 FROM meter_readings mr WHERE mr.job_id=j.id AND mr.kind='END')
		FROM jobs j
		JOIN booking_requests br ON br.id=j.request_id
		JOIN farmers f ON f.id=br.farmer_id
		JOIN fields fl ON fl.id=br.field_id
		JOIN villages v ON v.id=fl.village_id
		JOIN products p ON p.id=br.product_id
		LEFT JOIN job_measurements jm ON jm.job_id=j.id
		WHERE j.id=$1
	`, jobID).Scan(&fName, &vName, &flLabel, &pName, &pNameHi, &unit, &rate, &status, &conf, &area, &sMeter, &eMeter)
	if err != nil {
		writeErr(w, http.StatusNotFound, "NOT_FOUND", "Job not found", nil)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"job_id": jobID, "farmer_name": fName, "village_name": vName, "field_label": flLabel,
		"product_name": pName, "product_name_hi": pNameHi, "billing_unit": unit, "base_rate_paise": rate,
		"status": status, "farmer_confirmation": conf, "area_recorded": area,
		"start_meter": sMeter, "end_meter": eMeter,
	})
}

func (s *Server) handlePublicConfirmAction(w http.ResponseWriter, r *http.Request) {
	jobID := chi.URLParam(r, "jobId")
	tok := r.URL.Query().Get("token")
	if tok == "" {
		writeErr(w, http.StatusUnauthorized, "TOKEN_REQUIRED", "Signed confirmation link token required", nil)
		return
	}
	claims, err := auth.VerifyToken(s.cfg.JWTSecret, tok)
	if err != nil || claims.Scope != "FARMER_CONFIRM" || claims.EntityID != jobID {
		writeErr(w, http.StatusUnauthorized, "INVALID_LINK", "Link is invalid or expired", nil)
		return
	}
	var body struct {
		Action             string   `json:"action"` // CONFIRM | DISPUTE
		Reason             string   `json:"reason"`
		FarmerClaimedAcres *float64 `json:"farmer_claimed_acres"`
	}
	if err := decodeJSONLax(r, &body); err != nil {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid body", nil)
		return
	}
	if body.Action == "DISPUTE" {
		if err := service.DisputeJob(r.Context(), s.pool, jobID, body.Reason, body.FarmerClaimedAcres, "", "Farmer (signed link)"); err != nil {
			writeServiceErr(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"ok": true, "status": "DISPUTED"})
		return
	}
	if err := service.ConfirmJob(r.Context(), s.pool, service.ConfirmJobInput{
		JobID:    jobID,
		Method:   "FARMER_LINK",
		UserName: "Farmer (signed link)",
		UserRole: domain.RoleFarmer,
	}); err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "status": "CONFIRMED"})
}

func (s *Server) handleAdjustBill(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	c := auth.FromContext(r.Context())
	var body struct {
		AdjustmentPaise int64  `json:"adjustment_paise"`
		Reason          string `json:"reason"`
	}
	if err := decodeJSONLax(r, &body); err != nil {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid body", nil)
		return
	}
	adj, err := service.AdjustBill(r.Context(), s.pool, id, body.AdjustmentPaise, body.Reason, c.UserID, c.Name)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, adj)
}

func (s *Server) handleListPayments(w http.ResponseWriter, r *http.Request) {
	rows, err := s.pool.Query(r.Context(), `
		SELECT p.id, p.farmer_id, f.name, v.name, p.bill_id, COALESCE(b.bill_number, ''),
		       p.entry_type, p.mode, p.amount_paise, p.reference, p.note, p.paid_at
		FROM payments p
		JOIN farmers f ON f.id=p.farmer_id
		JOIN villages v ON v.id=f.village_id
		LEFT JOIN bills b ON b.id=p.bill_id
		ORDER BY p.paid_at DESC LIMIT 100
	`)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	list := make([]map[string]any, 0)
	for rows.Next() {
		var id, fid, fname, vname, bno, et, mode, ref, note string
		var bid *string
		var amt int64
		var at time.Time
		if rows.Scan(&id, &fid, &fname, &vname, &bid, &bno, &et, &mode, &amt, &ref, &note, &at) == nil {
			list = append(list, map[string]any{
				"id": id, "farmer_id": fid, "farmer_name": fname, "village_name": vname,
				"bill_id": bid, "bill_number": bno, "entry_type": et, "mode": mode,
				"amount_paise": amt, "reference": ref, "note": note, "paid_at": at,
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"payments": list})
}

func (s *Server) handleRecordPayment(w http.ResponseWriter, r *http.Request) {
	c := auth.FromContext(r.Context())
	var body struct {
		FarmerID    string  `json:"farmer_id"`
		BillID      *string `json:"bill_id"`
		Mode        string  `json:"mode"`
		AmountPaise int64   `json:"amount_paise"`
		Reference   string  `json:"reference"`
		Note        string  `json:"note"`
	}
	if err := decodeJSONLax(r, &body); err != nil || body.FarmerID == "" || body.Mode == "" || body.AmountPaise <= 0 {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "farmer_id, mode, and positive amount_paise are required", nil)
		return
	}
	pid, err := service.RecordPayment(r.Context(), s.pool, body.FarmerID, body.BillID, body.Mode, body.AmountPaise, body.Reference, body.Note, c.UserID, c.Name)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"id": pid})
}

func (s *Server) handleReversePayment(w http.ResponseWriter, r *http.Request) {
	pid := chi.URLParam(r, "id")
	c := auth.FromContext(r.Context())
	var body struct {
		Reason string `json:"reason"`
	}
	if err := decodeJSONLax(r, &body); err != nil {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid body", nil)
		return
	}
	revID, err := service.ReversePayment(r.Context(), s.pool, pid, body.Reason, c.UserID, c.Name)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"reversal_id": revID})
}

func (s *Server) handleFarmerLedger(w http.ResponseWriter, r *http.Request) {
	fid := chi.URLParam(r, "id")
	ctx := r.Context()
	rows, err := s.pool.Query(ctx, `
		SELECT id, bill_id, payment_id, entry_kind, debit_paise, credit_paise, description, occurred_at
		FROM ledger_entries WHERE farmer_id=$1 ORDER BY occurred_at ASC, created_at ASC
	`, fid)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	entries := make([]map[string]any, 0)
	var balance int64
	for rows.Next() {
		var id, kind, desc string
		var bid, pid *string
		var d, cr int64
		var at time.Time
		if rows.Scan(&id, &bid, &pid, &kind, &d, &cr, &desc, &at) == nil {
			balance += d - cr
			entries = append(entries, map[string]any{
				"id": id, "bill_id": bid, "payment_id": pid, "entry_kind": kind,
				"debit_paise": d, "credit_paise": cr, "running_balance_paise": balance,
				"description": desc, "occurred_at": at,
			})
		}
	}

	// Aging buckets from open positive bills
	aging := map[string]int64{"0-30": 0, "31-60": 0, "61-90": 0, "90+": 0}
	now := time.Now().UTC()
	if bRows, err := s.pool.Query(ctx, `SELECT issued_at, (total_paise - paid_paise) FROM bills WHERE farmer_id=$1 AND total_paise > paid_paise AND total_paise > 0`, fid); err == nil {
		for bRows.Next() {
			var iss time.Time
			var bal int64
			if bRows.Scan(&iss, &bal) == nil {
				aging[domain.AgingBucket(iss, now)] += bal
			}
		}
		bRows.Close()
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"farmer_id":     fid,
		"balance_paise": balance,
		"aging":         aging,
		"entries":       entries,
	})
}

func (s *Server) handleListPromises(w http.ResponseWriter, r *http.Request) {
	rows, err := s.pool.Query(r.Context(), `
		SELECT p.id, p.farmer_id, f.name, p.amount_paise, p.promised_date, p.note, p.status
		FROM promise_to_pay p JOIN farmers f ON f.id=p.farmer_id
		ORDER BY p.promised_date ASC
	`)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	list := make([]map[string]any, 0)
	for rows.Next() {
		var id, fid, fname, note, status string
		var amt int64
		var dt time.Time
		if rows.Scan(&id, &fid, &fname, &amt, &dt, &note, &status) == nil {
			list = append(list, map[string]any{
				"id": id, "farmer_id": fid, "farmer_name": fname,
				"amount_paise": amt, "promised_date": dt.Format("2006-01-02"),
				"note": note, "status": status,
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"promises": list})
}

func (s *Server) handleCreatePromise(w http.ResponseWriter, r *http.Request) {
	c := auth.FromContext(r.Context())
	var body struct {
		FarmerID     string `json:"farmer_id"`
		AmountPaise  int64  `json:"amount_paise"`
		PromisedDate string `json:"promised_date"`
		Note         string `json:"note"`
	}
	if err := decodeJSONLax(r, &body); err != nil || body.FarmerID == "" || body.PromisedDate == "" || body.AmountPaise <= 0 {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "farmer_id, positive amount_paise, and promised_date required", nil)
		return
	}
	var id string
	err := s.pool.QueryRow(r.Context(), `
		INSERT INTO promise_to_pay (farmer_id, amount_paise, promised_date, note, created_by)
		VALUES ($1,$2,$3,$4,$5) RETURNING id
	`, body.FarmerID, body.AmountPaise, body.PromisedDate, body.Note, c.UserID).Scan(&id)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"id": id})
}

func (s *Server) handleSendPaymentReminders(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	// Send reminders only to farmers with dues and NO active promise-to-pay in the future (FR-H-7)
	rows, err := s.pool.Query(ctx, `
		SELECT f.id, f.phone, f.language, SUM(le.debit_paise - le.credit_paise) AS due
		FROM farmers f
		JOIN ledger_entries le ON le.farmer_id=f.id
		WHERE NOT EXISTS (
			SELECT 1 FROM promise_to_pay pp WHERE pp.farmer_id=f.id AND pp.status='ACTIVE' AND pp.promised_date >= CURRENT_DATE
		)
		GROUP BY f.id, f.phone, f.language
		HAVING SUM(le.debit_paise - le.credit_paise) > 0
	`)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	sent := 0
	for rows.Next() {
		var fid, phone, lang string
		var due int64
		if rows.Scan(&fid, &phone, &lang, &due) == nil {
			msg := service.FormatTemplate("PAYMENT_REMINDER", lang, map[string]string{
				"amount": fmt.Sprintf("%.2f", float64(due)/100.0),
			})
			_ = service.LogNotification(ctx, s.pool, phone, "FARMER", "SMS", "PAYMENT_REMINDER", lang, msg, map[string]any{"farmer_id": fid, "due_paise": due})
			sent++
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"reminders_sent": sent})
}

// Reports
func (s *Server) handleDashboard(w http.ResponseWriter, r *http.Request) {
	rng := r.URL.Query().Get("range")
	d, err := service.BuildDashboard(r.Context(), s.pool, rng)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, d)
}

func (s *Server) handleReportMachines(w http.ResponseWriter, r *http.Request) {
	d, err := service.BuildDashboard(r.Context(), s.pool, r.URL.Query().Get("range"))
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"machines": d.Machines})
}

func (s *Server) handleReportReceivables(w http.ResponseWriter, r *http.Request) {
	d, err := service.BuildDashboard(r.Context(), s.pool, r.URL.Query().Get("range"))
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"villages": d.ReceivablesByVill})
}

func (s *Server) handleReportOverrides(w http.ResponseWriter, r *http.Request) {
	d, err := service.BuildDashboard(r.Context(), s.pool, r.URL.Query().Get("range"))
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"overrides": d.Overrides})
}

// Reconciliation check (§19.3): sum of ledger = sum of bills - sum of payments for every farmer
func (s *Server) handleReconcile(w http.ResponseWriter, r *http.Request) {
	rows, err := s.pool.Query(r.Context(), `
		SELECT
			f.id, f.name,
			COALESCE((SELECT SUM(debit_paise - credit_paise) FROM ledger_entries le WHERE le.farmer_id=f.id), 0) AS ledger_bal,
			COALESCE((SELECT SUM(total_paise) FROM bills b WHERE b.farmer_id=f.id), 0) AS bills_sum,
			COALESCE((SELECT SUM(CASE WHEN entry_type='PAYMENT' THEN amount_paise ELSE -amount_paise END) FROM payments p WHERE p.farmer_id=f.id), 0) AS payments_sum
		FROM farmers f
	`)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	mismatches := make([]map[string]any, 0)
	checked := 0
	for rows.Next() {
		var id, name string
		var lBal, bSum, pSum int64
		if rows.Scan(&id, &name, &lBal, &bSum, &pSum) == nil {
			checked++
			if lBal != (bSum - pSum) {
				mismatches = append(mismatches, map[string]any{
					"farmer_id": id, "farmer_name": name,
					"ledger_balance": lBal, "expected": bSum - pSum,
				})
			}
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"ok":         len(mismatches) == 0,
		"checked":    checked,
		"mismatches": mismatches,
	})
}

// Notifications & Admin
func (s *Server) handleListNotifications(w http.ResponseWriter, r *http.Request) {
	rows, err := s.pool.Query(r.Context(), `
		SELECT id, recipient_phone, recipient_role, channel, template, language, body, status, sent_at
		FROM notifications ORDER BY sent_at DESC LIMIT 80
	`)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	list := make([]map[string]any, 0)
	for rows.Next() {
		var id, ph, rl, ch, tmpl, lang, body, stat string
		var at time.Time
		if rows.Scan(&id, &ph, &rl, &ch, &tmpl, &lang, &body, &stat, &at) == nil {
			list = append(list, map[string]any{
				"id": id, "recipient_phone": ph, "recipient_role": rl,
				"channel": ch, "template": tmpl, "language": lang, "body": body,
				"status": stat, "sent_at": at,
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"notifications": list})
}

func (s *Server) handleGetConfig(w http.ResponseWriter, r *http.Request) {
	rows, err := s.pool.Query(r.Context(), `SELECT key, value, description, updated_at FROM app_config ORDER BY key`)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	list := make([]map[string]any, 0)
	for rows.Next() {
		var k, desc string
		var raw []byte
		var at time.Time
		if rows.Scan(&k, &raw, &desc, &at) == nil {
			var v any
			_ = json.Unmarshal(raw, &v)
			list = append(list, map[string]any{"key": k, "value": v, "description": desc, "updated_at": at})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"config": list})
}

func (s *Server) handleUpdateConfig(w http.ResponseWriter, r *http.Request) {
	c := auth.FromContext(r.Context())
	var body struct {
		Key   string `json:"key"`
		Value any    `json:"value"`
	}
	if err := decodeJSONLax(r, &body); err != nil || body.Key == "" {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "key and value required", nil)
		return
	}
	raw, _ := json.Marshal(body.Value)
	_, err := s.pool.Exec(r.Context(), `
		INSERT INTO app_config (key, value, updated_by, updated_at) VALUES ($1, $2::jsonb, $3, now())
		ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_by=EXCLUDED.updated_by, updated_at=now()
	`, body.Key, string(raw), c.UserID)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	_ = service.WriteAudit(r.Context(), s.pool, "config", body.Key, "CONFIG_UPDATED", nil, body.Value, c.UserID, c.Name, "Admin config update")
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (s *Server) handleListAudit(w http.ResponseWriter, r *http.Request) {
	rows, err := s.pool.Query(r.Context(), `
		SELECT id, entity, entity_id, action, old_value, new_value, by_user_name, reason, created_at
		FROM audit_log ORDER BY created_at DESC LIMIT 100
	`)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	list := make([]map[string]any, 0)
	for rows.Next() {
		var id, ent, eid, act, uName, reason string
		var oldRaw, newRaw []byte
		var at time.Time
		if rows.Scan(&id, &ent, &eid, &act, &oldRaw, &newRaw, &uName, &reason, &at) == nil {
			var ov, nv any
			if len(oldRaw) > 0 {
				_ = json.Unmarshal(oldRaw, &ov)
			}
			if len(newRaw) > 0 {
				_ = json.Unmarshal(newRaw, &nv)
			}
			list = append(list, map[string]any{
				"id": id, "entity": ent, "entity_id": eid, "action": act,
				"old_value": ov, "new_value": nv, "by_user_name": uName,
				"reason": reason, "created_at": at,
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"audit": list})
}

func (s *Server) handleListUsers(w http.ResponseWriter, r *http.Request) {
	rows, err := s.pool.Query(r.Context(), `SELECT id, name, phone, COALESCE(email,''), role, language, active FROM users ORDER BY role, name`)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	list := make([]map[string]any, 0)
	for rows.Next() {
		var id, name, phone, email, role, lang string
		var act bool
		if rows.Scan(&id, &name, &phone, &email, &role, &lang, &act) == nil {
			list = append(list, map[string]any{"id": id, "name": name, "phone": phone, "email": email, "role": role, "language": lang, "active": act})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"users": list})
}
