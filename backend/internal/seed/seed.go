package seed

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"time"

	"dharti-agri-rentals/backend/internal/auth"
	"dharti-agri-rentals/backend/internal/domain"
	"github.com/jackc/pgx/v5/pgxpool"
)

// SeedDemo populates realistic Indore-area hackathon demo data matching SPEC §20.
// It is idempotent: if villages already exist, it returns immediately without duplicating rows.
func SeedDemo(ctx context.Context, pool *pgxpool.Pool) error {
	var count int
	if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM villages`).Scan(&count); err != nil {
		return err
	}
	if count > 0 {
		return nil
	}

	now := time.Now().UTC()
	ist := time.FixedZone("IST", 5*3600+30*60)
	todayIST := time.Now().In(ist)
	todayStartUTC := time.Date(todayIST.Year(), todayIST.Month(), todayIST.Day(), 7, 0, 0, 0, ist).UTC()

	// 1. Default App Config
	configs := []struct {
		k, desc string
		v       any
	}{
		{"bigha_factors", "Bigha to acre conversion factor per district (configurable, never hardcoded)", map[string]float64{"Indore": 0.625, "Ujjain": 0.625, "Dewas": 0.625, "Dhar": 0.625, "default": 0.625}},
		{"gst_rate_percent", "GST % on agricultural machinery hire (0% exempt per BR-B-2)", 0},
		{"tool_late_fee_rate_paise", "Late fee per day beyond due date for small tools (₹300 = 30000 paise)", 30000},
		{"tool_default_deposit_paise", "Refundable deposit collected on tool checkout (₹1,000 = 100000 paise)", 100000},
		{"service_hard_limit_hours_over", "Hours over next_service_hours before assignment is hard-blocked", 25},
		{"overdue_flag_threshold_paise", "Overdue farmer balance threshold to flag in queue (₹5,000)", 500000},
		{"inbox_aging_alert_hours", "Hours untouched before an inbox item is highlighted red", 2},
		{"straw_reaper_window_days", "Days after combine harvest for straw reaper suggestion expiry", 14},
		{"default_bill_due_days", "Default credit period in days on issued bills", 15},
		{"reminder_cadence_days", "Days between automated payment reminders", 7},
	}
	for _, c := range configs {
		b, _ := json.Marshal(c.v)
		_, _ = pool.Exec(ctx, `
			INSERT INTO app_config (key, value, description) VALUES ($1, $2::jsonb, $3)
			ON CONFLICT (key) DO NOTHING
		`, c.k, string(b), c.desc)
	}

	// 2. Villages (8 Indore-region villages with computed distance matrix)
	type villSeed struct {
		name, district string
		lat, lng       float64
	}
	vSeeds := []villSeed{
		{"Sanwer", "Indore", 22.9776, 75.8260},
		{"Depalpur", "Indore", 22.8492, 75.5453},
		{"Mhow", "Indore", 22.5524, 75.7565},
		{"Hatod", "Indore", 22.7963, 75.7418},
		{"Rau", "Indore", 22.6331, 75.8027},
		{"Betma", "Indore", 22.6889, 75.6161},
		{"Kshipra", "Indore", 22.8856, 75.9412},
		{"Kampel", "Indore", 22.6675, 75.9869},
	}
	vIDs := make([]string, len(vSeeds))
	for i, vs := range vSeeds {
		if err := pool.QueryRow(ctx, `
			INSERT INTO villages (name, district, lat, lng) VALUES ($1, $2, $3, $4) RETURNING id
		`, vs.name, vs.district, vs.lat, vs.lng).Scan(&vIDs[i]); err != nil {
			return fmt.Errorf("seed village %s: %w", vs.name, err)
		}
	}
	for i := range vSeeds {
		for j := range vSeeds {
			km := 0.0
			mins := 0
			if i != j {
				dLat := (vSeeds[i].lat - vSeeds[j].lat) * 111.0
				dLng := (vSeeds[i].lng - vSeeds[j].lng) * 102.0
				km = math.Round(math.Sqrt(dLat*dLat+dLng*dLng)*1.25*10) / 10
				mins = int(math.Ceil((km / 30.0) * 60.0))
				if mins < 10 {
					mins = 10
				}
			}
			_, _ = pool.Exec(ctx, `
				INSERT INTO village_distances (from_village_id, to_village_id, km, minutes)
				VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING
			`, vIDs[i], vIDs[j], km, mins)
		}
	}

	// 3. Users (Owner, Manager, Mechanic, 10 Operators)
	pwHash, err := auth.HashPassword("dharti123")
	if err != nil {
		return err
	}
	insertUser := func(name, phone, email, role, lang string) (string, error) {
		var id string
		err := pool.QueryRow(ctx, `
			INSERT INTO users (name, phone, email, password_hash, role, language)
			VALUES ($1, $2, $3, $4, $5, $6) RETURNING id
		`, name, phone, email, pwHash, role, lang).Scan(&id)
		return id, err
	}

	ownerID, err := insertUser("Rajesh Patidar (Owner)", "9826000001", "owner@dharti.agri", domain.RoleOwner, "en")
	if err != nil {
		return err
	}
	managerID, err := insertUser("Mahesh Verma (Manager)", "9826000002", "manager@dharti.agri", domain.RoleManager, "hi")
	if err != nil {
		return err
	}
	mechID, err := insertUser("Suresh Lohar (Mechanic)", "9826000004", "mechanic@dharti.agri", domain.RoleMechanic, "hi")
	if err != nil {
		return err
	}
	_ = ownerID

	// 4. Products
	type prodSeed struct {
		code, name, nameHi, unit string
		ratePaise                int64
		mType, iType             *string
		acresPerHr               float64
		buf                      int
	}
	strPtr := func(s string) *string { return &s }
	pSeeds := []prodSeed{
		{"TRACTOR_ROTAVATOR", "Tractor + Rotavator", "ट्रैक्टर + रोटावेटर", "HOUR", 100000, strPtr("TRACTOR"), strPtr("ROTAVATOR"), 1.0, 20},
		{"SEED_DRILL", "Seed Drill", "सीड ड्रिल (बुवाई)", "ACRE", 90000, strPtr("TRACTOR"), strPtr("SEED_DRILL"), 1.8, 20},
		{"COMBINE_HARVESTER", "Combine Harvester", "कंबाइन हार्वेस्टर", "ACRE", 200000, strPtr("COMBINE"), nil, 2.5, 30},
		{"STRAW_REAPER", "Straw Reaper", "स्ट्रॉ रीपर (भूसा मशीन)", "ACRE", 70000, strPtr("TRACTOR"), strPtr("STRAW_REAPER"), 2.0, 20},
	}
	pIDs := map[string]string{}
	for _, ps := range pSeeds {
		var id string
		if err := pool.QueryRow(ctx, `
			INSERT INTO products (code, name, name_hi, billing_unit, base_rate_paise, requires_machine_type, requires_implement_type, requires_operator, acres_per_hour, setup_buffer_minutes)
			VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8, $9) RETURNING id
		`, ps.code, ps.name, ps.nameHi, ps.unit, ps.ratePaise, ps.mType, ps.iType, ps.acresPerHr, ps.buf).Scan(&id); err != nil {
			return err
		}
		pIDs[ps.code] = id
	}

	// 5. Fleet: 8 Tractors, 2 Combines, 6 Rotavators, 5 Seed Drills, 2 Straw Reapers
	mIDs := make([]string, 0, 10)
	tractorNames := []struct {
		code, name, reg string
		hrs, next       float64
		status          string
		financed        bool
	}{
		{"T1", "Mahindra 575 DI #1", "MP09AB1001", 215, 250, "AVAILABLE", false},
		{"T2", "Mahindra 575 DI #2", "MP09AB1002", 242, 250, "SERVICE_DUE", true}, // near service!
		{"T3", "John Deere 5050D #3", "MP09AB1003", 148, 250, "AVAILABLE", true},
		{"T4", "Swaraj 744 FE #4", "MP09AB1004", 190, 250, "AVAILABLE", false},
		{"T5", "Sonalika DI 745 #5", "MP09AB1005", 112, 250, "AVAILABLE", false},
		{"T6", "Mahindra Arjun 555 #6", "MP09AB1006", 238, 250, "SERVICE_DUE", true}, // near service!
		{"T7", "John Deere 5310 #7", "MP09AB1007", 84, 250, "AVAILABLE", false},
		{"T8", "Swaraj 855 FE #8", "MP09AB1008", 62, 250, "AVAILABLE", false},
	}
	for idx, tr := range tractorNames {
		var id string
		if err := pool.QueryRow(ctx, `
			INSERT INTO machines (code, name, type, reg_no, engine_hours, status, service_interval_hours, last_service_hours, next_service_hours, last_service_date, home_village_id, purchase_cost_paise, financed, insurance_expiry, permit_expiry)
			VALUES ($1, $2, 'TRACTOR', $3, $4, $5, 250, 0, $6, CURRENT_DATE - 90, $7, 75000000, $8, CURRENT_DATE + 120, CURRENT_DATE + 200)
			RETURNING id
		`, tr.code, tr.name, tr.reg, tr.hrs, tr.status, tr.next, vIDs[idx%len(vIDs)], tr.financed).Scan(&id); err != nil {
			return err
		}
		mIDs = append(mIDs, id)
	}
	combines := []struct {
		code, name, reg string
		hrs, next       float64
	}{
		{"C1", "Preet 987 Combine #1", "MP09CM2001", 180, 250},
		{"C2", "Kartar 4000 Combine #2", "MP09CM2002", 95, 250},
	}
	cIDs := make([]string, 0, 2)
	for idx, cm := range combines {
		var id string
		if err := pool.QueryRow(ctx, `
			INSERT INTO machines (code, name, type, reg_no, engine_hours, status, service_interval_hours, last_service_hours, next_service_hours, last_service_date, home_village_id, purchase_cost_paise, financed, insurance_expiry, permit_expiry)
			VALUES ($1, $2, 'COMBINE', $3, $4, 'AVAILABLE', 250, 0, $5, CURRENT_DATE - 60, $6, 220000000, true, CURRENT_DATE + 90, CURRENT_DATE + 180)
			RETURNING id
		`, cm.code, cm.name, cm.reg, cm.hrs, cm.next, vIDs[idx]).Scan(&id); err != nil {
			return err
		}
		cIDs = append(cIDs, id)
	}

	// Subsidies & EMIs
	_, _ = pool.Exec(ctx, `
		INSERT INTO subsidies (machine_id, percent, claim_stage, claimed_amount_paise, received_amount_paise, notes)
		VALUES ($1, 40, 'INSPECTED', 88000000, 0, '40% SMAM subsidy claim for new Preet 987 harvester')
	`, cIDs[1])
	for i, mid := range []string{mIDs[1], mIDs[2], mIDs[5], cIDs[0], cIDs[1]} {
		amt := int64(2200000)
		if i >= 3 {
			amt = 4800000
		}
		_, _ = pool.Exec(ctx, `
			INSERT INTO loan_emis (machine_id, amount_paise, due_date, paid, lender)
			VALUES ($1, $2, CURRENT_DATE + $3, false, 'SBI Agri Finance')
		`, mid, amt, (i+1)*7)
	}

	// Implements
	rotIDs := make([]string, 0, 6)
	for i := 1; i <= 6; i++ {
		var id string
		_ = pool.QueryRow(ctx, `
			INSERT INTO implements (code, name, type, status, home_village_id)
			VALUES ($1, $2, 'ROTAVATOR', 'AVAILABLE', $3) RETURNING id
		`, fmt.Sprintf("ROT%d", i), fmt.Sprintf("Rotavator 7ft #%d", i), vIDs[(i-1)%len(vIDs)]).Scan(&id)
		rotIDs = append(rotIDs, id)
	}
	sdIDs := make([]string, 0, 5)
	for i := 1; i <= 5; i++ {
		var id string
		_ = pool.QueryRow(ctx, `
			INSERT INTO implements (code, name, type, status, home_village_id)
			VALUES ($1, $2, 'SEED_DRILL', 'AVAILABLE', $3) RETURNING id
		`, fmt.Sprintf("SD%d", i), fmt.Sprintf("Seed Drill 9-Tyne #%d", i), vIDs[(i-1)%len(vIDs)]).Scan(&id)
		sdIDs = append(sdIDs, id)
	}
	srIDs := make([]string, 0, 2)
	for i := 1; i <= 2; i++ {
		var id string
		_ = pool.QueryRow(ctx, `
			INSERT INTO implements (code, name, type, status, home_village_id)
			VALUES ($1, $2, 'STRAW_REAPER', 'AVAILABLE', $3) RETURNING id
		`, fmt.Sprintf("SR%d", i), fmt.Sprintf("Straw Reaper #%d", i), vIDs[i-1]).Scan(&id)
		srIDs = append(srIDs, id)
	}
	_ = srIDs

	// Spare Parts
	_, _ = pool.Exec(ctx, `
		INSERT INTO spare_parts (name, compatible_with, stock, min_stock, unit_cost_paise) VALUES
		('Oil Filter (Mahindra)', 'TRACTOR', 3, 5, 45000),
		('Rotavator Blade L-Type', 'ROTAVATOR', 18, 24, 32000),
		('Combine Cutter Bar Knife', 'COMBINE', 4, 6, 85000),
		('Seed Drill Pipe Set', 'SEED_DRILL', 8, 4, 15000),
		('Hydraulic Seal Kit', 'TRACTOR', 2, 3, 120000)
		ON CONFLICT DO NOTHING
	`)

	// 6. Operators (10 operators, 2 on leave)
	opNames := []string{
		"Ramesh Yadav", "Dinesh Patel", "Kamlesh Chouhan", "Vijay Solanki", "Ajay Malviya",
		"Prakash Parmar", "Santosh Rathore", "Babulal Joshi", "Harish Sharma", "Deepak Nagar",
	}
	opIDs := make([]string, len(opNames))
	for i, name := range opNames {
		phone := fmt.Sprintf("9826100%03d", i+1)
		email := fmt.Sprintf("op%d@dharti.agri", i+1)
		uid, err := insertUser(name, phone, email, domain.RoleOperator, "hi")
		if err != nil {
			return err
		}
		status := "AVAILABLE"
		if i >= 8 {
			status = "ON_LEAVE"
		}
		if err := pool.QueryRow(ctx, `
			INSERT INTO operators (user_id, name, phone, pay_rate_paise_per_hour, shift_start_hour, shift_end_hour, status, home_village_id)
			VALUES ($1, $2, $3, 12000, 6, 20, $4, $5) RETURNING id
		`, uid, name, phone, status, vIDs[i%len(vIDs)]).Scan(&opIDs[i]); err != nil {
			return err
		}
		if status == "ON_LEAVE" {
			_, _ = pool.Exec(ctx, `
				INSERT INTO operator_leaves (operator_id, leave_range, reason)
				VALUES ($1, tstzrange($2, $3, '[)'), 'Sowing own family field')
			`, opIDs[i], todayStartUTC, todayStartUTC.Add(48*time.Hour))
		}
	}

	// 7. Farmers (40 farmers across 8 villages + 1 Sarpanch with 20-family group & agreed rate card)
	firstNames := []string{
		"Mohan", "Rameshwar", "Kailash", "Govind", "Bhagwan", "Devendra", "Shankar", "Narayan",
		"Rajendra", "Omprakash", "Balram", "Suresh", "Jitendra", "Gajendra", "Mahesh", "Ratanlal",
		"Shivnarayan", "Bansilal", "Prahlad", "Mukesh", "Dilip", "Ashok", "Hemant", "Vinod",
		"Jagdish", "Satish", "Rakesh", "Lokesh", "Pankaj", "Subhash", "Kishore", "Giriraj",
		"Pradeep", "Umesh", "Anil", "Sanjay", "Manoj", "Vikram", "Raghav", "Karan",
	}
	surnames := []string{"Patidar", "Choudhary", "Solanki", "Yadav", "Prajapati", "Rajput", "Verma", "Sharma"}

	fIDs := make([]string, 40)
	flIDs := make([]string, 40)
	for i := 0; i < 40; i++ {
		name := fmt.Sprintf("%s %s", firstNames[i], surnames[i%len(surnames)])
		if i == 0 {
			name = "Bhanwar Singh Patidar (Sarpanch)"
		} else if i == 1 {
			name = "Ramlal Patidar"
		}
		phone := fmt.Sprintf("9425000%03d", i+1)
		vid := vIDs[i%len(vIDs)]
		status := "ACTIVE"
		if i == 3 || i == 7 || i == 11 {
			status = "FLAGGED"
		}
		if err := pool.QueryRow(ctx, `
			INSERT INTO farmers (name, phone, village_id, language, status, notes)
			VALUES ($1, $2, $3, 'hi', $4, $5) RETURNING id
		`, name, phone, vid, status, func() string {
			if i == 0 {
				return "Sarpanch of Sanwer group (20 families)"
			}
			return ""
		}()).Scan(&fIDs[i]); err != nil {
			return err
		}

		// Mix of bigha and acre inputs (BR-M-1, BR-M-2)
		var inputVal, areaAcres float64
		var inputUnit string
		var bighaFactor *float64
		if i%2 == 0 {
			inputUnit = "BIGHA"
			inputVal = float64(4 + (i % 8))
			if i == 1 {
				inputVal = 12
			}
			bf := 0.625
			bighaFactor = &bf
			areaAcres = domain.Round4(inputVal * bf)
		} else {
			inputUnit = "ACRE"
			inputVal = float64(2 + (i % 6))
			if i == 1 {
				inputVal = 3
			}
			areaAcres = inputVal
		}
		crop := "Soybean"
		if i%3 == 0 {
			crop = "Wheat"
		}
		label := fmt.Sprintf("Field #%d - %s", i+1, vSeeds[i%len(vSeeds)].name)
		if i == 1 {
			label = "Nali wala khet (Dispute demo)"
			inputVal = 12
			inputUnit = "BIGHA"
			bf := 0.625
			bighaFactor = &bf
			areaAcres = 7.5
		}
		if err := pool.QueryRow(ctx, `
			INSERT INTO fields (farmer_id, label, village_id, area_acres, input_value, input_unit, bigha_factor_used, lat, lng, last_crop)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id
		`, fIDs[i], label, vid, areaAcres, inputVal, inputUnit, bighaFactor, vSeeds[i%len(vSeeds)].lat+0.01, vSeeds[i%len(vSeeds)].lng+0.01, crop).Scan(&flIDs[i]); err != nil {
			return err
		}
	}

	// Rate Card + Sarpanch 20-family Group
	var rcID string
	_ = pool.QueryRow(ctx, `
		INSERT INTO rate_cards (name, description) VALUES ('Sanwer Sarpanch Group Rate', 'Agreed discounted seasonal rate for 20-family cluster')
		RETURNING id
	`).Scan(&rcID)
	_, _ = pool.Exec(ctx, `
		INSERT INTO rate_card_items (rate_card_id, product_id, rate_paise) VALUES
		($1, $2, 90000),
		($1, $3, 80000),
		($1, $4, 185000),
		($1, $5, 62000)
	`, rcID, pIDs["TRACTOR_ROTAVATOR"], pIDs["SEED_DRILL"], pIDs["COMBINE_HARVESTER"], pIDs["STRAW_REAPER"])

	var grpID string
	_ = pool.QueryRow(ctx, `
		INSERT INTO farmer_groups (name, leader_farmer_id, agreed_rate_card_id, valid_from, valid_to, notes)
		VALUES ('Sanwer 20-Family Cluster', $1, $2, CURRENT_DATE - 60, CURRENT_DATE + 180, 'Sarpanch collective rate card')
		RETURNING id
	`, fIDs[0], rcID).Scan(&grpID)
	for i := 0; i < 20; i++ {
		_, _ = pool.Exec(ctx, `INSERT INTO group_members (group_id, farmer_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, grpID, fIDs[i])
	}

	// 8. Small Tools Inventory (~15 tools, 1 overdue with cracked tank!)
	for i := 1; i <= 15; i++ {
		tType := "BATTERY_SPRAYER"
		tName := fmt.Sprintf("Battery Sprayer 16L #%d", i)
		if i > 10 {
			tType = "WATER_PUMP"
			tName = fmt.Sprintf("Water Pump 2HP #%d", i-10)
		}
		var tid string
		_ = pool.QueryRow(ctx, `
			INSERT INTO tools (tag, name, type, daily_rate_paise, deposit_paise, status, condition)
			VALUES ($1, $2, $3, 30000, 100000, 'AVAILABLE', 'GOOD') RETURNING id
		`, fmt.Sprintf("TL-%02d", i), tName, tType).Scan(&tid)

		if i == 1 {
			// Overdue sprayer with cracked tank (demo story!)
			_, _ = pool.Exec(ctx, `UPDATE tools SET status='ISSUED' WHERE id=$1`, tid)
			_, _ = pool.Exec(ctx, `
				INSERT INTO tool_rentals (
					tool_id, farmer_id, out_at, due_at, daily_rate_paise, late_fee_rate_paise, deposit_paise,
					condition_out, base_days, base_rental_paise, unpaid_rental_paise, status, handled_by, damage_note
				) VALUES ($1, $2, $3, $4, 30000, 30000, 100000, 'GOOD', 2, 60000, 60000, 'OVERDUE', $5, 'Farmer reported hairline crack on tank')
			`, tid, fIDs[5], now.AddDate(0, 0, -5), now.AddDate(0, 0, -3), managerID)
		} else if i == 2 {
			// Normal issued tool
			_, _ = pool.Exec(ctx, `UPDATE tools SET status='ISSUED' WHERE id=$1`, tid)
			_, _ = pool.Exec(ctx, `
				INSERT INTO tool_rentals (
					tool_id, farmer_id, out_at, due_at, daily_rate_paise, late_fee_rate_paise, deposit_paise,
					condition_out, base_days, base_rental_paise, unpaid_rental_paise, status, handled_by
				) VALUES ($1, $2, $3, $4, 30000, 30000, 100000, 'GOOD', 2, 60000, 0, 'ISSUED', $5)
			`, tid, fIDs[9], now.Add(-12*time.Hour), now.Add(36*time.Hour), managerID)
		}
	}

	// 9. Historical Completed Jobs, Bills, Payments, Ledger, Diesel & Service Records (fills dashboard richly!)
	prodOrder := []string{"TRACTOR_ROTAVATOR", "SEED_DRILL", "COMBINE_HARVESTER", "STRAW_REAPER"}
	for i := 0; i < 16; i++ {
		fIdx := (i + 2) % 24
		pCode := prodOrder[i%len(prodOrder)]
		daysAgo := 5 + (i * 4)
		jStart := todayStartUTC.AddDate(0, 0, -daysAgo).Add(time.Duration(i%4) * time.Hour)
		jEnd := jStart.Add(3 * time.Hour)

		var reqID, jobID, billID string
		_ = pool.QueryRow(ctx, `
			INSERT INTO booking_requests (farmer_id, field_id, product_id, crop, window_start, window_end, status, requested_at)
			VALUES ($1, $2, $3, 'Soybean', $4, $5, 'COMPLETED', $6) RETURNING id
		`, fIDs[fIdx], flIDs[fIdx], pIDs[pCode], jStart, jEnd, jStart.AddDate(0, 0, -2)).Scan(&reqID)

		var mID string
		var implPtr *string
		if pCode == "COMBINE_HARVESTER" {
			mID = cIDs[i%len(cIDs)]
		} else {
			mID = mIDs[i%len(mIDs)]
			if pCode == "TRACTOR_ROTAVATOR" {
				ip := rotIDs[i%len(rotIDs)]
				implPtr = &ip
			} else if pCode == "SEED_DRILL" {
				ip := sdIDs[i%len(sdIDs)]
				implPtr = &ip
			} else {
				ip := srIDs[i%len(srIDs)]
				implPtr = &ip
			}
		}
		opID := opIDs[i%8]

		_ = pool.QueryRow(ctx, `
			INSERT INTO jobs (request_id, machine_id, implement_id, operator_id, status, planned_start, planned_end, actual_start, actual_end)
			VALUES ($1, $2, $3, $4, 'BILLED', $5, $6, $5, $6) RETURNING id
		`, reqID, mID, implPtr, opID, jStart, jEnd).Scan(&jobID)

		// Reservations (historical non-overlapping)
		_, _ = pool.Exec(ctx, `INSERT INTO reservations (job_id, resource_type, resource_id, time_range, status) VALUES ($1, 'MACHINE', $2, tstzrange($3,$4,'[)'), 'ACTIVE')`, jobID, mID, jStart, jEnd)
		_, _ = pool.Exec(ctx, `INSERT INTO reservations (job_id, resource_type, resource_id, time_range, status) VALUES ($1, 'OPERATOR', $2, tstzrange($3,$4,'[)'), 'ACTIVE')`, jobID, opID, jStart, jEnd)
		if implPtr != nil {
			_, _ = pool.Exec(ctx, `INSERT INTO reservations (job_id, resource_type, resource_id, time_range, status) VALUES ($1, 'IMPLEMENT', $2, tstzrange($3,$4,'[)'), 'ACTIVE')`, jobID, *implPtr, jStart, jEnd)
		}

		sMeter := float64(100 + i*4)
		eMeter := sMeter + 3.0
		_, _ = pool.Exec(ctx, `INSERT INTO meter_readings (job_id, kind, value, recorded_by, recorded_at) VALUES ($1,'START',$2,$3,$4), ($1,'END',$5,$3,$6)`, jobID, sMeter, managerID, jStart, eMeter, jEnd)
		_, _ = pool.Exec(ctx, `INSERT INTO job_measurements (job_id, area_acres_recorded, farmer_confirmation, confirmed_at, confirmation_method) VALUES ($1, 4.0, 'CONFIRMED', $2, 'FARMER_TAP')`, jobID, jEnd)

		var total int64
		var rate int64
		var unit string
		var qty float64
		switch pCode {
		case "TRACTOR_ROTAVATOR":
			unit, qty, rate = "HOUR", 3.0, 100000
		case "SEED_DRILL":
			unit, qty, rate = "ACRE", 4.0, 90000
		case "COMBINE_HARVESTER":
			unit, qty, rate = "ACRE", 4.0, 200000
		default:
			unit, qty, rate = "ACRE", 4.0, 70000
		}
		total = domain.ComputeLineAmountPaise(qty, rate)
		if fIdx == 3 || fIdx == 7 || fIdx == 11 {
			total += 600000 // extra historical balance so these farmers cross overdue threshold
		}
		linesJSON, _ := json.Marshal([]domain.BillLine{{Description: fmt.Sprintf("%s job", pCode), Quantity: qty, Unit: unit, RatePaise: rate, AmountPaise: total}})
		billNo := fmt.Sprintf("DAR-%05d", i+1)

		// Partially pay or leave open on older items for village aging chart
		paidAmt := total
		bStatus := "PAID"
		if i%3 == 0 {
			paidAmt = 0
			bStatus = "ISSUED"
		} else if i%3 == 1 {
			paidAmt = total / 2
			bStatus = "PARTIALLY_PAID"
		}

		issuedAt := jEnd
		_ = pool.QueryRow(ctx, `
			INSERT INTO bills (bill_number, farmer_id, job_id, kind, lines, subtotal_paise, tax_rate_percent, tax_paise, total_paise, paid_paise, tax_note, rate_source, status, due_date, issued_at, issued_by)
			VALUES ($1, $2, $3, 'JOB', $4::jsonb, $5, 0, 0, $5, $6, $7, 'STANDARD', $8, $9, $10, $11)
			RETURNING id
		`, billNo, fIDs[fIdx], jobID, string(linesJSON), total, paidAmt, domain.NoGSTNote, bStatus, issuedAt.AddDate(0, 0, 15).Format("2006-01-02"), issuedAt, managerID).Scan(&billID)

		_, _ = pool.Exec(ctx, `INSERT INTO ledger_entries (farmer_id, bill_id, entry_kind, debit_paise, credit_paise, description, occurred_at) VALUES ($1,$2,'BILL',$3,0,$4,$5)`, fIDs[fIdx], billID, total, "Bill "+billNo, issuedAt)

		if bStatus == "PAID" {
			_, _ = pool.Exec(ctx, `UPDATE jobs SET status='PAID' WHERE id=$1`, jobID)
		}
		if paidAmt > 0 {
			var pID string
			mode := "UPI"
			if i%2 == 0 {
				mode = "CASH"
			}
			_ = pool.QueryRow(ctx, `
				INSERT INTO payments (farmer_id, bill_id, entry_type, mode, amount_paise, reference, recorded_by, paid_at)
				VALUES ($1, $2, 'PAYMENT', $3, $4, $5, $6, $7) RETURNING id
			`, fIDs[fIdx], billID, mode, paidAmt, fmt.Sprintf("UTR%06d", 1000+i), managerID, issuedAt.AddDate(0, 0, 2)).Scan(&pID)
			_, _ = pool.Exec(ctx, `INSERT INTO ledger_entries (farmer_id, bill_id, payment_id, entry_kind, debit_paise, credit_paise, description, occurred_at) VALUES ($1,$2,$3,'PAYMENT',0,$4,$5,$6)`, fIDs[fIdx], billID, pID, paidAmt, "Payment "+mode, issuedAt.AddDate(0, 0, 2))
		}

		// Diesel log (with T2 high consumption anomaly!)
		litres := 16.0
		if mID == mIDs[1] {
			litres = 42.0 // triggers diesel anomaly flag
		}
		_, _ = pool.Exec(ctx, `
			INSERT INTO diesel_logs (machine_id, job_id, litres, amount_paise, logged_at, recorded_by, note)
			VALUES ($1, $2, $3, $4, $5, $6, 'Field refill')
		`, mID, jobID, litres, int64(litres*9500), jStart, managerID)

		// Combine follow-up suggestion seeded on first combine
		if pCode == "COMBINE_HARVESTER" && i < 8 {
			_, _ = pool.Exec(ctx, `
				INSERT INTO seasonal_followups (source_job_id, farmer_id, field_id, suggested_product_id, reason, expires_at, status)
				VALUES ($1, $2, $3, $4, 'Avoid stubble burning to protect MSP sales & benefits', $5, 'SUGGESTED')
				ON CONFLICT DO NOTHING
			`, jobID, fIDs[fIdx], flIDs[fIdx], pIDs["STRAW_REAPER"], now.AddDate(0, 0, 10))
		}
	}

	// Historical service records
	_, _ = pool.Exec(ctx, `
		INSERT INTO service_records (machine_id, serviced_at, engine_hours, work_done, parts_used, cost_paise, mechanic_id)
		VALUES
		($1, now() - interval '45 days', 120, '250h oil & filter service', 'Oil Filter x1, Engine Oil 8L', 380000, $3),
		($2, now() - interval '25 days', 150, 'Blade tightening & hydraulic seal', 'Hydraulic Seal Kit', 620000, $3)
	`, mIDs[0], mIDs[3], mechID)

	// 10. Active Disputed Job (12 bigha vs 3 acres — demo scene!)
	{
		var reqID, jobID string
		jStart := todayStartUTC.Add(-4 * time.Hour)
		jEnd := todayStartUTC.Add(-1 * time.Hour)
		_ = pool.QueryRow(ctx, `
			INSERT INTO booking_requests (farmer_id, field_id, product_id, crop, window_start, window_end, status, requested_at, notes)
			VALUES ($1, $2, $3, 'Soybean', $4, $5, 'DISPUTED', $6, 'Disputed area: operator recorded 7.5 ac (12 bigha), farmer claimed 3 ac')
			RETURNING id
		`, fIDs[1], flIDs[1], pIDs["SEED_DRILL"], jStart, jEnd, jStart.AddDate(0, 0, -1)).Scan(&reqID)
		_ = pool.QueryRow(ctx, `
			INSERT INTO jobs (request_id, machine_id, implement_id, operator_id, status, planned_start, planned_end, actual_start, actual_end)
			VALUES ($1, $2, $3, $4, 'DISPUTED', $5, $6, $5, $6) RETURNING id
		`, reqID, mIDs[0], sdIDs[0], opIDs[0], jStart, jEnd).Scan(&jobID)
		_, _ = pool.Exec(ctx, `INSERT INTO meter_readings (job_id, kind, value, recorded_by, recorded_at) VALUES ($1,'START',212,$2,$3),($1,'END',215,$2,$4)`, jobID, managerID, jStart, jEnd)
		_, _ = pool.Exec(ctx, `
			INSERT INTO job_measurements (job_id, area_acres_recorded, farmer_claimed_acres, farmer_confirmation, dispute_reason)
			VALUES ($1, 7.5, 3.0, 'DISPUTED', 'Farmer says 12 bigha = 3 acres? Local factor in Indore is 0.625 ac/bigha (=7.5 ac)')
		`, jobID)
	}

	// 11. Today's active scheduled jobs (so Operator App & Schedule Board are immediately populated!)
	for i := 0; i < 3; i++ {
		jStart := todayStartUTC.Add(time.Duration(i*3+1) * time.Hour)
		jEnd := jStart.Add(2*time.Hour + 30*time.Minute)
		var reqID, jobID string
		_ = pool.QueryRow(ctx, `
			INSERT INTO booking_requests (farmer_id, field_id, product_id, crop, window_start, window_end, status, group_id, requested_at)
			VALUES ($1, $2, $3, 'Soybean', $4, $5, 'SCHEDULED', $6, $7) RETURNING id
		`, fIDs[i+12], flIDs[i+12], pIDs["SEED_DRILL"], jStart, jEnd, grpID, now.Add(-18*time.Hour)).Scan(&reqID)
		_ = pool.QueryRow(ctx, `
			INSERT INTO jobs (request_id, machine_id, implement_id, operator_id, status, planned_start, planned_end, travel_minutes, setup_buffer_minutes)
			VALUES ($1, $2, $3, $4, 'PLANNED', $5, $6, 15, 20) RETURNING id
		`, reqID, mIDs[i+1], sdIDs[i+1], opIDs[i], jStart, jEnd).Scan(&jobID)
		_, _ = pool.Exec(ctx, `INSERT INTO reservations (job_id, resource_type, resource_id, time_range, status) VALUES ($1,'MACHINE',$2,tstzrange($3,$4,'[)'),'ACTIVE')`, jobID, mIDs[i+1], jStart, jEnd)
		_, _ = pool.Exec(ctx, `INSERT INTO reservations (job_id, resource_type, resource_id, time_range, status) VALUES ($1,'IMPLEMENT',$2,tstzrange($3,$4,'[)'),'ACTIVE')`, jobID, sdIDs[i+1], jStart, jEnd)
		_, _ = pool.Exec(ctx, `INSERT INTO reservations (job_id, resource_type, resource_id, time_range, status) VALUES ($1,'OPERATOR',$2,tstzrange($3,$4,'[)'),'ACTIVE')`, jobID, opIDs[i], jStart, jEnd)
	}

	// 12. Sowing Rush: 20 pending Seed Drill requests competing for 8 tractors!
	var grID string
	_ = pool.QueryRow(ctx, `
		INSERT INTO group_requests (group_id, product_id, sow_by, notes, created_by)
		VALUES ($1, $2, CURRENT_DATE + 3, 'Post-rain 100mm soybean sowing rush (Sanwer cluster)', $3) RETURNING id
	`, grpID, pIDs["SEED_DRILL"], managerID).Scan(&grID)

	for i := 0; i < 20; i++ {
		fIdx := 18 + (i % 20)
		if i < 6 {
			fIdx = i // include Sarpanch group members
		}
		var gPtr, grPtr *string
		if fIdx < 20 {
			gPtr = &grpID
			grPtr = &grID
		}
		sowDays := 1 + (i % 8)
		sowDate := now.AddDate(0, 0, sowDays).Format("2006-01-02")
		reqAt := now.Add(-time.Duration((24-i)*45) * time.Minute)
		var reqID string
		_ = pool.QueryRow(ctx, `
			INSERT INTO booking_requests (farmer_id, field_id, product_id, crop, window_start, window_end, sow_by, status, group_id, group_request_id, requested_at, notes)
			VALUES ($1, $2, $3, 'Soybean', $4, $5, $6, 'QUEUED', $7, $8, $9, $10) RETURNING id
		`, fIDs[fIdx], flIDs[fIdx], pIDs["SEED_DRILL"], todayStartUTC.Add(24*time.Hour), todayStartUTC.Add(48*time.Hour), sowDate, gPtr, grPtr, reqAt, "Post-rain soybean sowing rush").Scan(&reqID)
		_, _ = pool.Exec(ctx, `INSERT INTO queue_events (request_id, event_type, reason, by_user) VALUES ($1, 'ENQUEUED', 'Initial post-rain queue', $2)`, reqID, managerID)
	}

	// 13. Intake Inbox (missed call aged >2h red, 2 voice notes, WhatsApp text, walk-in)
	_, _ = pool.Exec(ctx, `
		INSERT INTO inbox_items (channel, received_at, caller_phone, caller_name, raw_content, attachment_url, status)
		VALUES
		('MISSED_CALL', $1, '9425000001', 'Bhanwar Singh Patidar', 'Missed call during morning rush — needs callback', NULL, 'NEW'),
		('WHATSAPP_VOICE', $2, '9425000002', 'Ramlal Patidar', 'Voice note (0:34): "8 bigha soybean seed drill kal subah chahiye"', 'mock://voice-note-01.ogg', 'NEW'),
		('WHATSAPP_VOICE', $3, '9425000014', 'Mahesh Rajput', 'Voice note (0:19): "Rotavator ke liye tractor chahiye Depalpur"', 'mock://voice-note-02.ogg', 'NEW'),
		('WHATSAPP_TEXT', $4, '9425000019', 'Prahlad Yadav', 'Namaste ji, 4 acre khet ke liye seed drill book karni hai Rau me.', NULL, 'NEW'),
		('WALK_IN', $5, '9425000025', 'Jagdish Patidar', 'Walked into office requesting battery sprayer for whitefly tomorrow', NULL, 'TRIAGED')
	`, now.Add(-4*time.Hour), now.Add(-3*time.Hour), now.Add(-75*time.Minute), now.Add(-40*time.Minute), now.Add(-20*time.Minute))

	// 14. Seed a few notifications so message log is populated immediately
	_, _ = pool.Exec(ctx, `
		INSERT INTO notifications (recipient_phone, recipient_role, channel, template, language, body, status) VALUES
		('9425000001', 'FARMER', 'WHATSAPP', 'BOOKING_CONFIRMED', 'hi', 'धरती एग्री: आपकी बुकिंग कल सुबह 08:00 IST के लिए पक्की हुई। मशीन: T2, ऑपरेटर: Ramesh Yadav।', 'SENT'),
		('9826000004', 'MECHANIC', 'IN_APP', 'SERVICE_DUE', 'en', 'Service alert: Machine T2 is at 242.0 engine hours (due at 250.0 h).', 'SENT'),
		('9425000006', 'FARMER', 'SMS', 'TOOL_OVERDUE', 'hi', 'धरती एग्री: उपकरण TL-01 वापस करने की तारीख निकल चुकी है। विलंब शुल्क ₹300/दिन लागू है।', 'SENT')
	`)

	return nil
}
