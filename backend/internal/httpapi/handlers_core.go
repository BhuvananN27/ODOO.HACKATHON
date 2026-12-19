package httpapi

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"dharti-agri-rentals/backend/internal/auth"
	"dharti-agri-rentals/backend/internal/domain"
	"dharti-agri-rentals/backend/internal/service"
	"github.com/go-chi/chi/v5"
)

func (s *Server) handleLogin(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Identifier string `json:"identifier"` // phone or email
		Password   string `json:"password"`
	}
	if err := decodeJSONLax(r, &body); err != nil || body.Identifier == "" || body.Password == "" {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "Phone/email and password are required", nil)
		return
	}
	var id, name, phone, role, lang, hash string
	var email *string
	err := s.pool.QueryRow(r.Context(), `
		SELECT id, name, phone, email, role, language, password_hash
		FROM users
		WHERE (phone = $1 OR lower(email) = lower($1)) AND active = true
	`, strings.TrimSpace(body.Identifier)).Scan(&id, &name, &phone, &email, &role, &lang, &hash)
	if err != nil || !auth.CheckPassword(hash, body.Password) {
		writeErr(w, http.StatusUnauthorized, "INVALID_CREDENTIALS", "Invalid phone/email or password", nil)
		return
	}
	tok, err := auth.SignToken(s.cfg.JWTSecret, auth.Claims{
		UserID: id, Name: name, Phone: phone, Role: role, Language: lang,
	}, 24*time.Hour)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "TOKEN_ERROR", err.Error(), nil)
		return
	}
	em := ""
	if email != nil {
		em = *email
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"token": tok,
		"user":  domain.User{ID: id, Name: name, Phone: phone, Email: em, Role: role, Language: lang},
	})
}

func (s *Server) handleMe(w http.ResponseWriter, r *http.Request) {
	c := auth.FromContext(r.Context())
	var opID *string
	if c.Role == domain.RoleOperator {
		var id string
		if err := s.pool.QueryRow(r.Context(), `SELECT id FROM operators WHERE user_id=$1`, c.UserID).Scan(&id); err == nil {
			opID = &id
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"user":        domain.User{ID: c.UserID, Name: c.Name, Phone: c.Phone, Role: c.Role, Language: c.Language},
		"operator_id": opID,
	})
}

func (s *Server) handleMeta(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	// Villages
	villages := make([]map[string]any, 0)
	if rows, err := s.pool.Query(ctx, `SELECT id, name, district, lat, lng FROM villages ORDER BY name`); err == nil {
		for rows.Next() {
			var id, name, dist string
			var lat, lng float64
			if rows.Scan(&id, &name, &dist, &lat, &lng) == nil {
				villages = append(villages, map[string]any{"id": id, "name": name, "district": dist, "lat": lat, "lng": lng})
			}
		}
		rows.Close()
	}
	// Products
	products := make([]map[string]any, 0)
	if rows, err := s.pool.Query(ctx, `SELECT id, code, name, name_hi, billing_unit, base_rate_paise, requires_machine_type, requires_implement_type, acres_per_hour, setup_buffer_minutes FROM products ORDER BY name`); err == nil {
		for rows.Next() {
			var id, code, name, nameHi, unit string
			var rate int64
			var mt, it *string
			var aph float64
			var buf int
			if rows.Scan(&id, &code, &name, &nameHi, &unit, &rate, &mt, &it, &aph, &buf) == nil {
				products = append(products, map[string]any{
					"id": id, "code": code, "name": name, "name_hi": nameHi,
					"billing_unit": unit, "base_rate_paise": rate,
					"requires_machine_type": mt, "requires_implement_type": it,
					"acres_per_hour": aph, "setup_buffer_minutes": buf,
				})
			}
		}
		rows.Close()
	}
	// Implements
	implements := make([]map[string]any, 0)
	if rows, err := s.pool.Query(ctx, `SELECT id, code, name, type, status FROM implements ORDER BY type, code`); err == nil {
		for rows.Next() {
			var id, code, name, typ, status string
			if rows.Scan(&id, &code, &name, &typ, &status) == nil {
				implements = append(implements, map[string]any{"id": id, "code": code, "name": name, "type": typ, "status": status})
			}
		}
		rows.Close()
	}
	// Operators (hide pay rates from non-Owner/Manager roles per C4)
	c := auth.FromContext(r.Context())
	canSeePay := c != nil && (c.Role == domain.RoleOwner || c.Role == domain.RoleManager)
	operators := make([]map[string]any, 0)
	if rows, err := s.pool.Query(ctx, `SELECT id, name, phone, status, pay_rate_paise_per_hour, shift_start_hour, shift_end_hour FROM operators ORDER BY name`); err == nil {
		for rows.Next() {
			var id, name, phone, status string
			var pay int64
			var ss, se int
			if rows.Scan(&id, &name, &phone, &status, &pay, &ss, &se) == nil {
				row := map[string]any{
					"id": id, "name": name, "status": status,
					"shift_start_hour": ss, "shift_end_hour": se,
				}
				if canSeePay {
					row["phone"] = phone
					row["pay_rate_paise_per_hour"] = pay
				}
				operators = append(operators, row)
			}
		}
		rows.Close()
	}
	bighaFactor := service.GetConfigBighaFactor(ctx, s.pool, "Indore")
	writeJSON(w, http.StatusOK, map[string]any{
		"villages":     villages,
		"products":     products,
		"implements":   implements,
		"operators":    operators,
		"bigha_factor": bighaFactor,
		"gst_rate":     service.GetConfigFloat(ctx, s.pool, "gst_rate_percent", 0),
	})
}

func (s *Server) handleUpload(w http.ResponseWriter, r *http.Request) {
	if err := r.ParseMultipartForm(10 << 20); err != nil {
		writeErr(w, http.StatusBadRequest, "UPLOAD_ERROR", "Expected multipart form up to 10MB", nil)
		return
	}
	f, header, err := r.FormFile("file")
	if err != nil {
		writeErr(w, http.StatusBadRequest, "UPLOAD_ERROR", "Missing file field", nil)
		return
	}
	defer f.Close()
	var rnd [16]byte
	_, _ = rand.Read(rnd[:])
	filename := fmt.Sprintf("%s%s", hex.EncodeToString(rnd[:]), safeExt(header.Filename))
	dstPath := filepath.Join(s.cfg.UploadDir, filename)
	dst, err := os.Create(dstPath)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "UPLOAD_ERROR", err.Error(), nil)
		return
	}
	defer dst.Close()
	if _, err := io.Copy(dst, f); err != nil {
		writeErr(w, http.StatusInternalServerError, "UPLOAD_ERROR", err.Error(), nil)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"url": "/uploads/" + filename, "filename": filename})
}

// Farmers, Fields, Groups
func (s *Server) handleListFarmers(w http.ResponseWriter, r *http.Request) {
	q := strings.TrimSpace(r.URL.Query().Get("q"))
	rows, err := s.pool.Query(r.Context(), `
		SELECT f.id, f.name, f.phone, f.village_id, v.name, v.district, f.language, f.status, f.notes,
		       COALESCE((SELECT SUM(le.debit_paise - le.credit_paise) FROM ledger_entries le WHERE le.farmer_id=f.id), 0),
		       (SELECT COUNT(*) FROM fields fl WHERE fl.farmer_id=f.id),
		       COALESCE((SELECT fg.name FROM group_members gm JOIN farmer_groups fg ON fg.id=gm.group_id WHERE gm.farmer_id=f.id LIMIT 1), '')
		FROM farmers f
		JOIN villages v ON v.id = f.village_id
		WHERE ($1 = '' OR f.phone ILIKE '%' || $1 || '%' OR lower(f.name) LIKE '%' || lower($1) || '%' OR lower(v.name) LIKE '%' || lower($1) || '%')
		ORDER BY f.name
	`, q)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	list := make([]map[string]any, 0)
	for rows.Next() {
		var id, name, phone, vid, vname, dist, lang, status, notes, groupName string
		var dues int64
		var fieldCount int
		if rows.Scan(&id, &name, &phone, &vid, &vname, &dist, &lang, &status, &notes, &dues, &fieldCount, &groupName) == nil {
			list = append(list, map[string]any{
				"id": id, "name": name, "phone": phone, "village_id": vid, "village_name": vname,
				"district": dist, "language": lang, "status": status, "notes": notes,
				"dues_paise": dues, "field_count": fieldCount, "group_name": groupName,
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"farmers": list})
}

func (s *Server) handleCreateFarmer(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Name      string `json:"name"`
		Phone     string `json:"phone"`
		VillageID string `json:"village_id"`
		Language  string `json:"language"`
		Notes     string `json:"notes"`
	}
	if err := decodeJSONLax(r, &body); err != nil || body.Name == "" || body.Phone == "" || body.VillageID == "" {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "name, phone, and village_id are required", nil)
		return
	}
	if body.Language == "" {
		body.Language = "hi"
	}
	var id string
	err := s.pool.QueryRow(r.Context(), `
		INSERT INTO farmers (name, phone, village_id, language, notes) VALUES ($1, $2, $3, $4, $5) RETURNING id
	`, strings.TrimSpace(body.Name), strings.TrimSpace(body.Phone), body.VillageID, body.Language, body.Notes).Scan(&id)
	if err != nil {
		writeErr(w, http.StatusConflict, "DUPLICATE_FARMER", "Farmer with this phone number may already exist", err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"id": id})
}

func (s *Server) handleGetFarmer(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	ctx := r.Context()
	var name, phone, vid, vname, dist, lang, status, notes string
	err := s.pool.QueryRow(ctx, `
		SELECT f.name, f.phone, f.village_id, v.name, v.district, f.language, f.status, f.notes
		FROM farmers f JOIN villages v ON v.id=f.village_id WHERE f.id=$1
	`, id).Scan(&name, &phone, &vid, &vname, &dist, &lang, &status, &notes)
	if err != nil {
		writeErr(w, http.StatusNotFound, "NOT_FOUND", "Farmer not found", nil)
		return
	}

	fields := make([]map[string]any, 0)
	if rows, err := s.pool.Query(ctx, `
		SELECT fl.id, fl.label, fl.village_id, v.name, fl.area_acres::float8, fl.input_value::float8, fl.input_unit, fl.bigha_factor_used::float8, fl.last_crop
		FROM fields fl JOIN villages v ON v.id=fl.village_id WHERE fl.farmer_id=$1 ORDER BY fl.created_at
	`, id); err == nil {
		for rows.Next() {
			var fid, label, fvid, fvname, unit, crop string
			var acres, inVal float64
			var bf *float64
			if rows.Scan(&fid, &label, &fvid, &fvname, &acres, &inVal, &unit, &bf, &crop) == nil {
				fields = append(fields, map[string]any{
					"id": fid, "label": label, "village_id": fvid, "village_name": fvname,
					"area_acres": acres, "input_value": inVal, "input_unit": unit,
					"bigha_factor_used": bf, "last_crop": crop,
				})
			}
		}
		rows.Close()
	}

	history := make([]map[string]any, 0)
	if rows, err := s.pool.Query(ctx, `
		SELECT br.id, p.name, fl.label, br.crop, br.status, br.requested_at, j.id, j.status, jm.farmer_confirmation
		FROM booking_requests br
		JOIN products p ON p.id=br.product_id
		JOIN fields fl ON fl.id=br.field_id
		LEFT JOIN jobs j ON j.request_id=br.id
		LEFT JOIN job_measurements jm ON jm.job_id=j.id
		WHERE br.farmer_id=$1 ORDER BY br.requested_at DESC LIMIT 30
	`, id); err == nil {
		for rows.Next() {
			var rid, pname, flabel, crop, rstat string
			var reqAt time.Time
			var jid, jstat, conf *string
			if rows.Scan(&rid, &pname, &flabel, &crop, &rstat, &reqAt, &jid, &jstat, &conf) == nil {
				history = append(history, map[string]any{
					"request_id": rid, "product_name": pname, "field_label": flabel, "crop": crop,
					"request_status": rstat, "requested_at": reqAt, "job_id": jid, "job_status": jstat, "confirmation": conf,
				})
			}
		}
		rows.Close()
	}

	var dues int64
	_ = s.pool.QueryRow(ctx, `SELECT COALESCE(SUM(debit_paise - credit_paise), 0) FROM ledger_entries WHERE farmer_id=$1`, id).Scan(&dues)
	var groupName string
	_ = s.pool.QueryRow(ctx, `SELECT fg.name FROM group_members gm JOIN farmer_groups fg ON fg.id=gm.group_id WHERE gm.farmer_id=$1 LIMIT 1`, id).Scan(&groupName)

	writeJSON(w, http.StatusOK, map[string]any{
		"farmer": map[string]any{
			"id": id, "name": name, "phone": phone, "village_id": vid, "village_name": vname,
			"district": dist, "language": lang, "status": status, "notes": notes,
			"dues_paise": dues, "group_name": groupName,
		},
		"fields":  fields,
		"history": history,
	})
}

func (s *Server) handleCreateField(w http.ResponseWriter, r *http.Request) {
	farmerID := chi.URLParam(r, "id")
	var body struct {
		Label      string  `json:"label"`
		VillageID  string  `json:"village_id"`
		InputValue float64 `json:"input_value"`
		InputUnit  string  `json:"input_unit"`
		LastCrop   string  `json:"last_crop"`
	}
	if err := decodeJSONLax(r, &body); err != nil || body.Label == "" || body.InputValue <= 0 {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "label and positive input_value are required", nil)
		return
	}
	if body.InputUnit == "" {
		body.InputUnit = domain.UnitAcre
	}
	ctx := r.Context()
	if body.VillageID == "" {
		_ = s.pool.QueryRow(ctx, `SELECT village_id FROM farmers WHERE id=$1`, farmerID).Scan(&body.VillageID)
	}
	var district string
	_ = s.pool.QueryRow(ctx, `SELECT district FROM villages WHERE id=$1`, body.VillageID).Scan(&district)
	factor := service.GetConfigBighaFactor(ctx, s.pool, district)
	acres, usedFactor, err := domain.ConvertToAcres(body.InputValue, body.InputUnit, factor)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "INVALID_UNIT", err.Error(), nil)
		return
	}

	var id string
	err = s.pool.QueryRow(ctx, `
		INSERT INTO fields (farmer_id, label, village_id, area_acres, input_value, input_unit, bigha_factor_used, last_crop)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id
	`, farmerID, body.Label, body.VillageID, acres, body.InputValue, strings.ToUpper(body.InputUnit), usedFactor, body.LastCrop).Scan(&id)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{
		"id":                id,
		"area_acres":        acres,
		"input_value":       body.InputValue,
		"input_unit":        strings.ToUpper(body.InputUnit),
		"bigha_factor_used": usedFactor,
	})
}

func (s *Server) handleUpdateField(w http.ResponseWriter, r *http.Request) {
	fieldID := chi.URLParam(r, "id")
	var body struct {
		Label      string  `json:"label"`
		InputValue float64 `json:"input_value"`
		InputUnit  string  `json:"input_unit"`
		LastCrop   string  `json:"last_crop"`
	}
	if err := decodeJSONLax(r, &body); err != nil {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid body", nil)
		return
	}
	ctx := r.Context()
	var district string
	if err := s.pool.QueryRow(ctx, `SELECT v.district FROM fields fl JOIN villages v ON v.id=fl.village_id WHERE fl.id=$1`, fieldID).Scan(&district); err != nil {
		writeErr(w, http.StatusNotFound, "NOT_FOUND", "Field not found", nil)
		return
	}
	if body.InputValue > 0 && body.InputUnit != "" {
		factor := service.GetConfigBighaFactor(ctx, s.pool, district)
		acres, usedFactor, err := domain.ConvertToAcres(body.InputValue, body.InputUnit, factor)
		if err != nil {
			writeErr(w, http.StatusBadRequest, "INVALID_UNIT", err.Error(), nil)
			return
		}
		_, err = s.pool.Exec(ctx, `
			UPDATE fields SET label=COALESCE(NULLIF($1,''), label), area_acres=$2, input_value=$3, input_unit=$4, bigha_factor_used=$5, last_crop=COALESCE(NULLIF($6,''), last_crop), updated_at=now()
			WHERE id=$7
		`, body.Label, acres, body.InputValue, strings.ToUpper(body.InputUnit), usedFactor, body.LastCrop, fieldID)
		if err != nil {
			writeServiceErr(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"area_acres": acres, "bigha_factor_used": usedFactor})
		return
	}
	_, err := s.pool.Exec(ctx, `UPDATE fields SET label=COALESCE(NULLIF($1,''), label), last_crop=COALESCE(NULLIF($2,''), last_crop), updated_at=now() WHERE id=$3`, body.Label, body.LastCrop, fieldID)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (s *Server) handleListGroups(w http.ResponseWriter, r *http.Request) {
	rows, err := s.pool.Query(r.Context(), `
		SELECT fg.id, fg.name, f.name, fg.valid_from, fg.valid_to, COALESCE(rc.name, ''),
		       (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id=fg.id), fg.notes
		FROM farmer_groups fg
		JOIN farmers f ON f.id = fg.leader_farmer_id
		LEFT JOIN rate_cards rc ON rc.id = fg.agreed_rate_card_id
		ORDER BY fg.name
	`)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	defer rows.Close()
	list := make([]map[string]any, 0)
	for rows.Next() {
		var id, name, leader, rcName, notes string
		var vf, vt time.Time
		var members int
		if rows.Scan(&id, &name, &leader, &vf, &vt, &rcName, &members, &notes) == nil {
			list = append(list, map[string]any{
				"id": id, "name": name, "leader_name": leader,
				"valid_from": vf.Format("2006-01-02"), "valid_to": vt.Format("2006-01-02"),
				"rate_card_name": rcName, "member_count": members, "notes": notes,
			})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"groups": list})
}

func (s *Server) handleCreateGroup(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Name           string `json:"name"`
		LeaderFarmerID string `json:"leader_farmer_id"`
		ValidFrom      string `json:"valid_from"`
		ValidTo        string `json:"valid_to"`
		Notes          string `json:"notes"`
	}
	if err := decodeJSONLax(r, &body); err != nil || body.Name == "" || body.LeaderFarmerID == "" {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "name and leader_farmer_id are required", nil)
		return
	}
	if body.ValidFrom == "" {
		body.ValidFrom = time.Now().Format("2006-01-02")
	}
	if body.ValidTo == "" {
		body.ValidTo = time.Now().AddDate(0, 6, 0).Format("2006-01-02")
	}
	var id string
	err := s.pool.QueryRow(r.Context(), `
		INSERT INTO farmer_groups (name, leader_farmer_id, valid_from, valid_to, notes) VALUES ($1,$2,$3,$4,$5) RETURNING id
	`, body.Name, body.LeaderFarmerID, body.ValidFrom, body.ValidTo, body.Notes).Scan(&id)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"id": id})
}

func (s *Server) handleAddGroupMember(w http.ResponseWriter, r *http.Request) {
	gid := chi.URLParam(r, "id")
	var body struct {
		FarmerID string `json:"farmer_id"`
	}
	if err := decodeJSONLax(r, &body); err != nil || body.FarmerID == "" {
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", "farmer_id required", nil)
		return
	}
	_, err := s.pool.Exec(r.Context(), `INSERT INTO group_members (group_id, farmer_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, gid, body.FarmerID)
	if err != nil {
		writeServiceErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}
