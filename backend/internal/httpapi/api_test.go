package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"sync"
	"testing"
	"time"

	"dharti-agri-rentals/backend/internal/auth"
	"dharti-agri-rentals/backend/internal/config"
	"dharti-agri-rentals/backend/internal/db"
	"dharti-agri-rentals/backend/internal/domain"
	"dharti-agri-rentals/backend/internal/seed"
	"github.com/jackc/pgx/v5/pgxpool"
)

type testEnv struct {
	pool       *pgxpool.Pool
	srv        *Server
	ownerToken string
	mgrToken   string
}

func setupTestEnv(t *testing.T) *testEnv {
	t.Helper()
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		dsn = "postgres://dharti:dharti_dev_pw@localhost:5432/dharti_test?sslmode=disable"
	}
	adminDSN := os.Getenv("DATABASE_URL")
	if adminDSN == "" {
		adminDSN = "postgres://dharti:dharti_dev_pw@localhost:5432/dharti?sslmode=disable"
	}

	ctx := context.Background()
	// Recreate isolated dharti_test database so demo DB is untouched and every run is deterministic
	adminPool, err := pgxpool.New(ctx, adminDSN)
	if err != nil {
		t.Fatalf("connect admin db: %v", err)
	}
	defer adminPool.Close()
	_, _ = adminPool.Exec(ctx, `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='dharti_test' AND pid <> pg_backend_pid()`)
	_, _ = adminPool.Exec(ctx, `DROP DATABASE IF EXISTS dharti_test`)
	if _, err := adminPool.Exec(ctx, `CREATE DATABASE dharti_test`); err != nil {
		t.Fatalf("create dharti_test: %v", err)
	}

	pool, err := db.Connect(ctx, dsn)
	if err != nil {
		t.Fatalf("connect test db: %v", err)
	}
	t.Cleanup(func() { pool.Close() })

	if err := db.Migrate(ctx, pool); err != nil {
		t.Fatalf("migrate test db: %v", err)
	}
	if err := seed.SeedDemo(ctx, pool); err != nil {
		t.Fatalf("seed test db: %v", err)
	}

	cfg := config.Config{
		Port:      "0",
		JWTSecret: "test-secret",
		UploadDir: t.TempDir(),
		CORSOrigin: "*",
	}
	srv := NewServer(pool, cfg)

	var ownerID, mgrID string
	_ = pool.QueryRow(ctx, `SELECT id FROM users WHERE role='OWNER' LIMIT 1`).Scan(&ownerID)
	_ = pool.QueryRow(ctx, `SELECT id FROM users WHERE role='MANAGER' LIMIT 1`).Scan(&mgrID)

	ownerTok, _ := auth.SignToken(cfg.JWTSecret, auth.Claims{UserID: ownerID, Name: "Owner", Role: domain.RoleOwner}, time.Hour)
	mgrTok, _ := auth.SignToken(cfg.JWTSecret, auth.Claims{UserID: mgrID, Name: "Manager", Role: domain.RoleManager}, time.Hour)

	return &testEnv{pool: pool, srv: srv, ownerToken: ownerTok, mgrToken: mgrTok}
}

func (e *testEnv) doJSON(t *testing.T, method, path, token string, body any) *httptest.ResponseRecorder {
	t.Helper()
	var buf bytes.Buffer
	if body != nil {
		if err := json.NewEncoder(&buf).Encode(body); err != nil {
			t.Fatalf("marshal body: %v", err)
		}
	}
	req := httptest.NewRequest(method, path, &buf)
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	e.srv.ServeHTTP(rec, req)
	return rec
}

func mustID(t *testing.T, env *testEnv, q string, args ...any) string {
	t.Helper()
	var id string
	if err := env.pool.QueryRow(context.Background(), q, args...).Scan(&id); err != nil {
		t.Fatalf("query id (%s): %v", q, err)
	}
	return id
}

func createTestRequest(t *testing.T, env *testEnv, farmerID, fieldID, productCode string) string {
	t.Helper()
	prodID := mustID(t, env, `SELECT id FROM products WHERE code=$1`, productCode)
	rec := env.doJSON(t, "POST", "/api/requests", env.mgrToken, map[string]any{
		"farmer_id":    farmerID,
		"field_id":     fieldID,
		"product_id":   prodID,
		"crop":         "Soybean",
		"window_start": time.Now().UTC().Add(48 * time.Hour).Format(time.RFC3339),
		"window_end":   time.Now().UTC().Add(72 * time.Hour).Format(time.RFC3339),
	})
	if rec.Code != http.StatusCreated {
		t.Fatalf("create request failed (%d): %s", rec.Code, rec.Body.String())
	}
	var out struct {
		ID string `json:"id"`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &out)
	return out.ID
}

// TestSuite_T1_to_T15 verifies every core promise from SPEC §19.1 + §19.3 reconciliation in one fast run.
func TestSuite_T1_to_T15_And_Reconciliation(t *testing.T) {
	env := setupTestEnv(t)
	ctx := context.Background()

	farmerID := mustID(t, env, `SELECT id FROM farmers LIMIT 1`)
	fieldID := mustID(t, env, `SELECT id FROM fields WHERE farmer_id=$1 LIMIT 1`, farmerID)
	t4ID := mustID(t, env, `SELECT id FROM machines WHERE code='T4'`)
	t5ID := mustID(t, env, `SELECT id FROM machines WHERE code='T5'`)
	t7ID := mustID(t, env, `SELECT id FROM machines WHERE code='T7'`)
	t8ID := mustID(t, env, `SELECT id FROM machines WHERE code='T8'`)
	c1ID := mustID(t, env, `SELECT id FROM machines WHERE code='C1'`)
	sd1ID := mustID(t, env, `SELECT id FROM implements WHERE code='SD1'`)
	sd2ID := mustID(t, env, `SELECT id FROM implements WHERE code='SD2'`)
	sd3ID := mustID(t, env, `SELECT id FROM implements WHERE code='SD3'`)
	sd4ID := mustID(t, env, `SELECT id FROM implements WHERE code='SD4'`)
	sd5ID := mustID(t, env, `SELECT id FROM implements WHERE code='SD5'`)
	op1ID := mustID(t, env, `SELECT id FROM operators WHERE status='AVAILABLE' ORDER BY name OFFSET 0 LIMIT 1`)
	op2ID := mustID(t, env, `SELECT id FROM operators WHERE status='AVAILABLE' ORDER BY name OFFSET 1 LIMIT 1`)
	op3ID := mustID(t, env, `SELECT id FROM operators WHERE status='AVAILABLE' ORDER BY name OFFSET 2 LIMIT 1`)
	op4ID := mustID(t, env, `SELECT id FROM operators WHERE status='AVAILABLE' ORDER BY name OFFSET 3 LIMIT 1`)
	op5ID := mustID(t, env, `SELECT id FROM operators WHERE status='AVAILABLE' ORDER BY name OFFSET 4 LIMIT 1`)

	baseStart := time.Now().UTC().AddDate(0, 0, 5).Truncate(time.Hour)
	baseEnd := baseStart.Add(3 * time.Hour)

	// T1: Assign two jobs to the same tractor with overlapping times -> second rejected with 409
	t.Run("T1_OverlappingTractorRejected409", func(t *testing.T) {
		r1 := createTestRequest(t, env, farmerID, fieldID, "SEED_DRILL")
		r2 := createTestRequest(t, env, farmerID, fieldID, "SEED_DRILL")
		rec1 := env.doJSON(t, "POST", "/api/jobs", env.mgrToken, map[string]any{
			"request_id": r1, "machine_id": t4ID, "implement_id": sd1ID, "operator_id": op1ID,
			"planned_start": baseStart.Format(time.RFC3339), "planned_end": baseEnd.Format(time.RFC3339),
		})
		if rec1.Code != http.StatusCreated {
			t.Fatalf("expected 201, got %d: %s", rec1.Code, rec1.Body.String())
		}
		rec2 := env.doJSON(t, "POST", "/api/jobs", env.mgrToken, map[string]any{
			"request_id": r2, "machine_id": t4ID, "implement_id": sd2ID, "operator_id": op2ID,
			"planned_start": baseStart.Add(time.Hour).Format(time.RFC3339), "planned_end": baseEnd.Add(time.Hour).Format(time.RFC3339),
		})
		if rec2.Code != http.StatusConflict {
			t.Fatalf("T1 expected 409 CONFLICT, got %d: %s", rec2.Code, rec2.Body.String())
		}
	})

	// T2: Assign two jobs to the same operator with overlapping times -> rejected
	t.Run("T2_OverlappingOperatorRejected409", func(t *testing.T) {
		r := createTestRequest(t, env, farmerID, fieldID, "SEED_DRILL")
		rec := env.doJSON(t, "POST", "/api/jobs", env.mgrToken, map[string]any{
			"request_id": r, "machine_id": t5ID, "implement_id": sd2ID, "operator_id": op1ID,
			"planned_start": baseStart.Add(30 * time.Minute).Format(time.RFC3339), "planned_end": baseEnd.Add(30 * time.Minute).Format(time.RFC3339),
		})
		if rec.Code != http.StatusConflict {
			t.Fatalf("T2 expected 409 CONFLICT, got %d: %s", rec.Code, rec.Body.String())
		}
	})

	// T3: Seed drill job when tractor is free but operator is busy -> rejected AND bundle is atomic (no orphan reservations/job)
	t.Run("T3_BundleAtomicNoOrphanReservations", func(t *testing.T) {
		var beforeJobs, beforeRes int
		_ = env.pool.QueryRow(ctx, `SELECT COUNT(*) FROM jobs`).Scan(&beforeJobs)
		_ = env.pool.QueryRow(ctx, `SELECT COUNT(*) FROM reservations`).Scan(&beforeRes)

		r := createTestRequest(t, env, farmerID, fieldID, "SEED_DRILL")
		rec := env.doJSON(t, "POST", "/api/jobs", env.mgrToken, map[string]any{
			"request_id": r, "machine_id": t7ID, "implement_id": sd3ID, "operator_id": op1ID,
			"planned_start": baseStart.Format(time.RFC3339), "planned_end": baseEnd.Format(time.RFC3339),
		})
		if rec.Code != http.StatusConflict {
			t.Fatalf("T3 expected 409, got %d: %s", rec.Code, rec.Body.String())
		}
		var afterJobs, afterRes int
		_ = env.pool.QueryRow(ctx, `SELECT COUNT(*) FROM jobs`).Scan(&afterJobs)
		_ = env.pool.QueryRow(ctx, `SELECT COUNT(*) FROM reservations`).Scan(&afterRes)
		if afterJobs != beforeJobs || afterRes != beforeRes {
			t.Fatalf("T3 atomicity violated: jobs %d->%d, reservations %d->%d", beforeJobs, afterJobs, beforeRes, afterRes)
		}
	})

	// T4: Two concurrent assignment requests for the same slot -> exactly ONE succeeds
	t.Run("T4_ConcurrentAssignmentsExactlyOneSucceeds", func(t *testing.T) {
		slotStart := baseStart.AddDate(0, 0, 2)
		slotEnd := slotStart.Add(2 * time.Hour)
		r1 := createTestRequest(t, env, farmerID, fieldID, "SEED_DRILL")
		r2 := createTestRequest(t, env, farmerID, fieldID, "SEED_DRILL")

		var wg sync.WaitGroup
		codes := make([]int, 2)
		reqs := []string{r1, r2}
		for i := 0; i < 2; i++ {
			wg.Add(1)
			go func(idx int) {
				defer wg.Done()
				im := sd4ID
				op := op4ID
				if idx == 1 {
					im = sd5ID
					op = op5ID
				}
				rec := env.doJSON(t, "POST", "/api/jobs", env.mgrToken, map[string]any{
					"request_id": reqs[idx], "machine_id": t8ID, "implement_id": im, "operator_id": op,
					"planned_start": slotStart.Format(time.RFC3339), "planned_end": slotEnd.Format(time.RFC3339),
				})
				codes[idx] = rec.Code
			}(i)
		}
		wg.Wait()
		okCount, conflictCount := 0, 0
		for _, c := range codes {
			if c == http.StatusCreated {
				okCount++
			} else if c == http.StatusConflict {
				conflictCount++
			}
		}
		if okCount != 1 || conflictCount != 1 {
			t.Fatalf("T4 expected exactly one 201 and one 409, got codes=%v", codes)
		}
	})

	// T5: Assign a machine with status BROKEN -> rejected
	t.Run("T5_BrokenMachineRejected", func(t *testing.T) {
		t3ID := mustID(t, env, `SELECT id FROM machines WHERE code='T3'`)
		_, _ = env.pool.Exec(ctx, `UPDATE machines SET status='BROKEN' WHERE id=$1`, t3ID)
		r := createTestRequest(t, env, farmerID, fieldID, "SEED_DRILL")
		rec := env.doJSON(t, "POST", "/api/jobs", env.mgrToken, map[string]any{
			"request_id": r, "machine_id": t3ID, "implement_id": sd3ID, "operator_id": op3ID,
			"planned_start": baseStart.AddDate(0, 0, 3).Format(time.RFC3339),
			"planned_end":   baseStart.AddDate(0, 0, 3).Add(2 * time.Hour).Format(time.RFC3339),
		})
		if rec.Code != http.StatusConflict {
			t.Fatalf("T5 expected 409 for BROKEN machine, got %d: %s", rec.Code, rec.Body.String())
		}
	})

	// T6: Queue override without a reason -> rejected
	t.Run("T6_QueueOverrideWithoutReasonRejected", func(t *testing.T) {
		reqID := mustID(t, env, `SELECT id FROM booking_requests WHERE status='QUEUED' LIMIT 1`)
		rec := env.doJSON(t, "POST", "/api/queue/"+reqID+"/override", env.mgrToken, map[string]any{
			"priority_override": 100, "reason": "",
		})
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("T6 expected 400 when reason missing, got %d: %s", rec.Code, rec.Body.String())
		}
		recOK := env.doJSON(t, "POST", "/api/queue/"+reqID+"/override", env.mgrToken, map[string]any{
			"priority_override": 100, "reason": "Emergency rain sowing risk",
		})
		if recOK.Code != http.StatusOK {
			t.Fatalf("T6 expected 200 with reason, got %d: %s", recOK.Code, recOK.Body.String())
		}
	})

	// T7: Bigha input converts to acres using district factor, retaining original value & unit
	t.Run("T7_BighaConversionRetainsOriginal", func(t *testing.T) {
		rec := env.doJSON(t, "POST", "/api/farmers/"+farmerID+"/fields", env.mgrToken, map[string]any{
			"label": "Test Bigha Plot", "input_value": 12, "input_unit": "BIGHA", "last_crop": "Wheat",
		})
		if rec.Code != http.StatusCreated {
			t.Fatalf("T7 expected 201, got %d: %s", rec.Code, rec.Body.String())
		}
		var out struct {
			AreaAcres       float64 `json:"area_acres"`
			InputValue      float64 `json:"input_value"`
			InputUnit       string  `json:"input_unit"`
			BighaFactorUsed float64 `json:"bigha_factor_used"`
		}
		_ = json.Unmarshal(rec.Body.Bytes(), &out)
		if out.AreaAcres != 7.5 || out.InputValue != 12 || out.InputUnit != "BIGHA" || out.BighaFactorUsed != 0.625 {
			t.Fatalf("T7 mismatch: %+v", out)
		}
	})

	// T8, T9, T10, T15: End meter < start meter rejected; per-acre bill uses confirmed acres (not claimed); no GST; posted bill immutable
	t.Run("T8_T9_T10_T15_JobMeterBillingAndImmutability", func(t *testing.T) {
		nonGrpFarmer := mustID(t, env, `SELECT id FROM farmers f WHERE NOT EXISTS (SELECT 1 FROM group_members gm WHERE gm.farmer_id=f.id) LIMIT 1`)
		nonGrpField := mustID(t, env, `SELECT id FROM fields WHERE farmer_id=$1 LIMIT 1`, nonGrpFarmer)
		reqID := createTestRequest(t, env, nonGrpFarmer, nonGrpField, "SEED_DRILL")
		slotStart := baseStart.AddDate(0, 0, 10)
		jRec := env.doJSON(t, "POST", "/api/jobs", env.mgrToken, map[string]any{
			"request_id": reqID, "machine_id": t5ID, "implement_id": sd2ID, "operator_id": op2ID,
			"planned_start": slotStart.Format(time.RFC3339), "planned_end": slotStart.Add(2 * time.Hour).Format(time.RFC3339),
		})
		if jRec.Code != http.StatusCreated {
			t.Fatalf("create job failed: %s", jRec.Body.String())
		}
		var jOut struct {
			ID string `json:"id"`
		}
		_ = json.Unmarshal(jRec.Body.Bytes(), &jOut)

		// Start at 150.0
		if r := env.doJSON(t, "POST", "/api/jobs/"+jOut.ID+"/start", env.mgrToken, map[string]any{"meter_value": 150.0}); r.Code != http.StatusOK {
			t.Fatalf("start failed: %s", r.Body.String())
		}
		// T8: End meter 140 < start meter 150 -> rejected
		if r := env.doJSON(t, "POST", "/api/jobs/"+jOut.ID+"/end", env.mgrToken, map[string]any{"end_meter": 140.0, "area_acres": 5.0}); r.Code != http.StatusBadRequest {
			t.Fatalf("T8 expected 400 when end_meter < start_meter, got %d: %s", r.Code, r.Body.String())
		}
		// End properly: 152.0 h, recorded 5.0 acres, farmer claimed 3.0 acres
		if r := env.doJSON(t, "POST", "/api/jobs/"+jOut.ID+"/end", env.mgrToken, map[string]any{"end_meter": 152.0, "area_acres": 5.0, "farmer_claimed_acres": 3.0}); r.Code != http.StatusOK {
			t.Fatalf("end failed: %s", r.Body.String())
		}
		// Confirm
		if r := env.doJSON(t, "POST", "/api/jobs/"+jOut.ID+"/confirm", env.mgrToken, map[string]any{"method": "FARMER_TAP"}); r.Code != http.StatusOK {
			t.Fatalf("confirm failed: %s", r.Body.String())
		}
		// T9 & T10: Generate bill -> 5.0 acres * ₹900 = ₹4,500 (450000 paise), tax = 0, no GST
		bRec := env.doJSON(t, "POST", "/api/jobs/"+jOut.ID+"/bill", env.mgrToken, nil)
		if bRec.Code != http.StatusCreated {
			t.Fatalf("bill generation failed: %d %s", bRec.Code, bRec.Body.String())
		}
		var bill struct {
			ID         string `json:"id"`
			TotalPaise int64  `json:"total_paise"`
			TaxPaise   int64  `json:"tax_paise"`
			TaxNote    string `json:"tax_note"`
		}
		_ = json.Unmarshal(bRec.Body.Bytes(), &bill)
		if bill.TotalPaise != 450000 {
			t.Fatalf("T9 expected confirmed 5 ac * 900 = 450000 paise, got %d", bill.TotalPaise)
		}
		if bill.TaxPaise != 0 || bill.TaxNote != domain.NoGSTNote {
			t.Fatalf("T10 expected 0 GST and exemption note, got tax=%d note=%q", bill.TaxPaise, bill.TaxNote)
		}

		// T15: Direct SQL mutation of posted bill must fail via trigger; adjustment credit note succeeds
		if _, err := env.pool.Exec(ctx, `UPDATE bills SET total_paise = 100 WHERE id=$1`, bill.ID); err == nil {
			t.Fatalf("T15 expected DB trigger to reject mutating posted bill")
		}
		adjRec := env.doJSON(t, "POST", "/api/bills/"+bill.ID+"/adjust", env.mgrToken, map[string]any{
			"adjustment_paise": -50000, "reason": "Goodwill rebate for field corner",
		})
		if adjRec.Code != http.StatusCreated {
			t.Fatalf("T15 expected adjustment credit note 201, got %d: %s", adjRec.Code, adjRec.Body.String())
		}
	})

	// T11: Tool late-fee and deposit settlement arithmetic
	t.Run("T11_ToolLateFeeAndDepositSettlement", func(t *testing.T) {
		toolID := mustID(t, env, `SELECT id FROM tools WHERE status='AVAILABLE' LIMIT 1`)
		outRec := env.doJSON(t, "POST", "/api/tools/"+toolID+"/checkout", env.mgrToken, map[string]any{
			"farmer_id": farmerID, "days": 2, "condition_out": "GOOD", "rental_paid_upfront": true,
		})
		if outRec.Code != http.StatusCreated {
			t.Fatalf("checkout failed: %d %s", outRec.Code, outRec.Body.String())
		}
		var out struct {
			RentalID string `json:"rental_id"`
			DueAt    string `json:"due_at"`
		}
		_ = json.Unmarshal(outRec.Body.Bytes(), &out)
		dueAt, _ := time.Parse(time.RFC3339, out.DueAt)
		// Return 1 day late (20h after due -> ceil(20/24)=1 day) with ₹500 (50000 paise) cracked tank damage
		// Expected: Deposit ₹1,000 - Late ₹300 - Damage ₹500 = Refund ₹200 (20000 paise)
		inRec := env.doJSON(t, "POST", "/api/tool-rentals/"+out.RentalID+"/checkin", env.mgrToken, map[string]any{
			"in_at":             dueAt.Add(20 * time.Hour).Format(time.RFC3339),
			"condition_in":      "CRACKED",
			"damage_cost_paise": 50000,
			"damage_note":       "Cracked tank",
		})
		if inRec.Code != http.StatusOK {
			t.Fatalf("checkin failed: %d %s", inRec.Code, inRec.Body.String())
		}
		var res struct {
			Settlement domain.ToolSettlement `json:"settlement"`
		}
		_ = json.Unmarshal(inRec.Body.Bytes(), &res)
		st := res.Settlement
		if st.LateDays != 1 || st.LateFeePaise != 30000 || st.DamageCostPaise != 50000 || st.RefundToFarmerPaise != 20000 {
			t.Fatalf("T11 unexpected settlement: %+v", st)
		}
	})

	// T12: Partial payment updates ledger and aging
	t.Run("T12_PartialPaymentUpdatesLedger", func(t *testing.T) {
		var fID string
		var balBefore int64
		_ = env.pool.QueryRow(ctx, `
			SELECT farmer_id, SUM(debit_paise - credit_paise) FROM ledger_entries
			GROUP BY farmer_id HAVING SUM(debit_paise - credit_paise) > 200000 LIMIT 1
		`).Scan(&fID, &balBefore)
		pRec := env.doJSON(t, "POST", "/api/payments", env.mgrToken, map[string]any{
			"farmer_id": fID, "mode": "UPI", "amount_paise": 100000, "reference": "UTRTEST12",
		})
		if pRec.Code != http.StatusCreated {
			t.Fatalf("T12 payment failed: %d %s", pRec.Code, pRec.Body.String())
		}
		lRec := env.doJSON(t, "GET", "/api/farmers/"+fID+"/ledger", env.mgrToken, nil)
		var lOut struct {
			BalancePaise int64 `json:"balance_paise"`
		}
		_ = json.Unmarshal(lRec.Body.Bytes(), &lOut)
		if lOut.BalancePaise != balBefore-100000 {
			t.Fatalf("T12 expected balance %d, got %d", balBefore-100000, lOut.BalancePaise)
		}
	})

	// T13: Breakdown flags future reservations AT_RISK and triggers notifications
	t.Run("T13_BreakdownFlagsAtRiskAndNotifies", func(t *testing.T) {
		var notifBefore int
		_ = env.pool.QueryRow(ctx, `SELECT COUNT(*) FROM notifications`).Scan(&notifBefore)

		// t4ID has a future ACTIVE reservation from T1
		rec := env.doJSON(t, "POST", "/api/machines/"+t4ID+"/breakdown", env.mgrToken, map[string]any{
			"description": "Engine coolant pipe burst in field",
		})
		if rec.Code != http.StatusCreated {
			t.Fatalf("T13 breakdown failed: %d %s", rec.Code, rec.Body.String())
		}
		var out struct {
			AffectedJobIDs    []string `json:"affected_job_ids"`
			NotificationsSent int      `json:"notifications_sent"`
		}
		_ = json.Unmarshal(rec.Body.Bytes(), &out)
		if len(out.AffectedJobIDs) == 0 {
			t.Fatalf("T13 expected future reservations on T4 to be flagged AT_RISK")
		}
		var status string
		_ = env.pool.QueryRow(ctx, `SELECT status FROM jobs WHERE id=$1`, out.AffectedJobIDs[0]).Scan(&status)
		if status != "AT_RISK" {
			t.Fatalf("T13 expected job status AT_RISK, got %s", status)
		}
		var notifAfter int
		_ = env.pool.QueryRow(ctx, `SELECT COUNT(*) FROM notifications`).Scan(&notifAfter)
		if notifAfter <= notifBefore {
			t.Fatalf("T13 expected notifications to be sent (%d -> %d)", notifBefore, notifAfter)
		}
	})

	// T14: Combine Harvester completion auto-creates a Straw Reaper suggestion
	t.Run("T14_CombineCreatesStrawReaperSuggestion", func(t *testing.T) {
		reqID := createTestRequest(t, env, farmerID, fieldID, "COMBINE_HARVESTER")
		slotStart := baseStart.AddDate(0, 0, 12)
		jRec := env.doJSON(t, "POST", "/api/jobs", env.mgrToken, map[string]any{
			"request_id": reqID, "machine_id": c1ID, "operator_id": op3ID,
			"planned_start": slotStart.Format(time.RFC3339), "planned_end": slotStart.Add(2 * time.Hour).Format(time.RFC3339),
		})
		if jRec.Code != http.StatusCreated {
			t.Fatalf("T14 create combine job failed: %d %s", jRec.Code, jRec.Body.String())
		}
		var jOut struct {
			ID string `json:"id"`
		}
		_ = json.Unmarshal(jRec.Body.Bytes(), &jOut)
		_ = env.doJSON(t, "POST", "/api/jobs/"+jOut.ID+"/start", env.mgrToken, map[string]any{"meter_value": 180.0})
		_ = env.doJSON(t, "POST", "/api/jobs/"+jOut.ID+"/end", env.mgrToken, map[string]any{"end_meter": 182.0, "area_acres": 4.0})
		cRec := env.doJSON(t, "POST", "/api/jobs/"+jOut.ID+"/confirm", env.mgrToken, map[string]any{"method": "FARMER_TAP"})
		if cRec.Code != http.StatusOK {
			t.Fatalf("T14 confirm failed: %d %s", cRec.Code, cRec.Body.String())
		}
		var count int
		_ = env.pool.QueryRow(ctx, `SELECT COUNT(*) FROM seasonal_followups WHERE source_job_id=$1 AND status='SUGGESTED'`, jOut.ID).Scan(&count)
		if count != 1 {
			t.Fatalf("T14 expected 1 Straw Reaper follow-up suggestion, got %d", count)
		}
	})

	// §19.3 Reconciliation check across ALL farmers
	t.Run("Reconciliation_LedgerMatchesBillsMinusPayments", func(t *testing.T) {
		rec := env.doJSON(t, "GET", "/api/reports/reconcile", env.ownerToken, nil)
		if rec.Code != http.StatusOK {
			t.Fatalf("reconcile endpoint failed: %d %s", rec.Code, rec.Body.String())
		}
		var out struct {
			OK         bool             `json:"ok"`
			Checked    int              `json:"checked"`
			Mismatches []map[string]any `json:"mismatches"`
		}
		_ = json.Unmarshal(rec.Body.Bytes(), &out)
		if !out.OK || len(out.Mismatches) > 0 {
			t.Fatalf("reconciliation mismatch (checked %d): %s", out.Checked, fmt.Sprint(out.Mismatches))
		}
	})
}
