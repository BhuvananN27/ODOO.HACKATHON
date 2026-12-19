package service

import (
	"context"
	"time"

	"dharti-agri-rentals/backend/internal/domain"
	"github.com/jackc/pgx/v5/pgxpool"
)

type DashboardData struct {
	Range             string              `json:"range"`
	KPIs              DashboardKPIs       `json:"kpis"`
	Machines          []MachinePL         `json:"machines"`
	ReceivablesByVill []VillageReceivable `json:"receivables_by_village"`
	ProductMix        []ProductMixRow     `json:"product_mix"`
	DieselEfficiency  []DieselRow         `json:"diesel_efficiency"`
	Overrides         []OverrideRow       `json:"overrides"`
	UpcomingEMIs      []EMIRow            `json:"upcoming_emis"`
	Subsidies         []SubsidyRow        `json:"subsidies"`
	ServiceAlerts     []ServiceAlertRow   `json:"service_alerts"`
	ToolSummary       ToolSummary         `json:"tool_summary"`
	ReaperConversion  ReaperConversion    `json:"reaper_conversion"`
}

type DashboardKPIs struct {
	BilledIncomePaise   int64 `json:"billed_income_paise"`
	CashCollectedPaise  int64 `json:"cash_collected_paise"`
	OutstandingDuesPaise int64 `json:"outstanding_dues_paise"`
	RunningCostPaise    int64 `json:"running_cost_paise"`
	NetProfitPaise      int64 `json:"net_profit_paise"`
	OpenQueueCount      int   `json:"open_queue_count"`
	DisputesCount       int   `json:"disputes_count"`
	OverridesCount      int   `json:"overrides_count"`
	IdleMachinesCount   int   `json:"idle_machines_count"`
	TotalJobsCompleted  int   `json:"total_jobs_completed"`
}

type MachinePL struct {
	MachineID        string  `json:"machine_id"`
	Code             string  `json:"code"`
	Name             string  `json:"name"`
	Type             string  `json:"type"`
	Status           string  `json:"status"`
	EngineHours      float64 `json:"engine_hours"`
	NextServiceHours float64 `json:"next_service_hours"`
	JobsCount        int     `json:"jobs_count"`
	IncomePaise      int64   `json:"income_paise"`
	DieselCostPaise  int64   `json:"diesel_cost_paise"`
	ServiceCostPaise int64   `json:"service_cost_paise"`
	OperatorPayPaise int64   `json:"operator_pay_paise"`
	RunningCostPaise int64   `json:"running_cost_paise"`
	NetPaise         int64   `json:"net_paise"`
	UtilizationPct   float64 `json:"utilization_pct"`
	IdleFlag         bool    `json:"idle_flag"`
	BreakdownsCount  int     `json:"breakdowns_count"`
}

type VillageReceivable struct {
	VillageName  string `json:"village_name"`
	FarmersCount int    `json:"farmers_count"`
	TotalDuePaise int64 `json:"total_due_paise"`
	Bucket0_30   int64  `json:"bucket_0_30"`
	Bucket31_60  int64  `json:"bucket_31_60"`
	Bucket61_90  int64  `json:"bucket_61_90"`
	Bucket90Plus int64  `json:"bucket_90_plus"`
}

type ProductMixRow struct {
	ProductName string `json:"product_name"`
	JobsCount   int    `json:"jobs_count"`
	IncomePaise int64  `json:"income_paise"`
}

type DieselRow struct {
	MachineCode   string  `json:"machine_code"`
	Litres        float64 `json:"litres"`
	AmountPaise   int64   `json:"amount_paise"`
	JobsCount     int     `json:"jobs_count"`
	LitresPerJob  float64 `json:"litres_per_job"`
	AnomalyFlag   bool    `json:"anomaly_flag"`
}

type OverrideRow struct {
	RequestID  string    `json:"request_id"`
	FarmerName string    `json:"farmer_name"`
	ByUser     string    `json:"by_user"`
	Reason     string    `json:"reason"`
	OldRank    *int      `json:"old_rank,omitempty"`
	NewRank    *int      `json:"new_rank,omitempty"`
	At         time.Time `json:"at"`
}

type EMIRow struct {
	MachineCode string `json:"machine_code"`
	Lender      string `json:"lender"`
	AmountPaise int64  `json:"amount_paise"`
	DueDate     string `json:"due_date"`
	Paid        bool   `json:"paid"`
}

type SubsidyRow struct {
	MachineCode         string  `json:"machine_code"`
	Percent             float64 `json:"percent"`
	ClaimStage          string  `json:"claim_stage"`
	ClaimedAmountPaise  int64   `json:"claimed_amount_paise"`
	ReceivedAmountPaise int64   `json:"received_amount_paise"`
}

type ServiceAlertRow struct {
	MachineID        string  `json:"machine_id"`
	Code             string  `json:"code"`
	Name             string  `json:"name"`
	Status           string  `json:"status"`
	EngineHours      float64 `json:"engine_hours"`
	NextServiceHours float64 `json:"next_service_hours"`
	HoursLeft        float64 `json:"hours_left"`
}

type ToolSummary struct {
	Total     int `json:"total"`
	Available int `json:"available"`
	Issued    int `json:"issued"`
	Overdue   int `json:"overdue"`
	InRepair  int `json:"in_repair"`
}

type ReaperConversion struct {
	Suggested int `json:"suggested"`
	Converted int `json:"converted"`
	Expired   int `json:"expired"`
}

func BuildDashboard(ctx context.Context, pool *pgxpool.Pool, rangeName string) (*DashboardData, error) {
	now := time.Now().UTC()
	var since time.Time
	switch rangeName {
	case "today":
		since = time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
	case "week":
		since = now.AddDate(0, 0, -7)
	default:
		rangeName = "season"
		since = now.AddDate(0, 0, -180)
	}

	out := &DashboardData{
		Range:             rangeName,
		Machines:          make([]MachinePL, 0),
		ReceivablesByVill: make([]VillageReceivable, 0),
		ProductMix:        make([]ProductMixRow, 0),
		DieselEfficiency:  make([]DieselRow, 0),
		Overrides:         make([]OverrideRow, 0),
		UpcomingEMIs:      make([]EMIRow, 0),
		Subsidies:         make([]SubsidyRow, 0),
		ServiceAlerts:     make([]ServiceAlertRow, 0),
	}

	_ = pool.QueryRow(ctx, `SELECT COALESCE(SUM(total_paise), 0) FROM bills WHERE issued_at >= $1`, since).Scan(&out.KPIs.BilledIncomePaise)
	_ = pool.QueryRow(ctx, `
		SELECT COALESCE(SUM(CASE WHEN entry_type='PAYMENT' THEN amount_paise ELSE -amount_paise END), 0)
		FROM payments WHERE paid_at >= $1
	`, since).Scan(&out.KPIs.CashCollectedPaise)
	_ = pool.QueryRow(ctx, `SELECT COALESCE(SUM(debit_paise - credit_paise), 0) FROM ledger_entries`).Scan(&out.KPIs.OutstandingDuesPaise)
	_ = pool.QueryRow(ctx, `SELECT COUNT(*) FROM booking_requests WHERE status IN ('SUBMITTED','QUEUED','RESCHEDULED')`).Scan(&out.KPIs.OpenQueueCount)
	_ = pool.QueryRow(ctx, `SELECT COUNT(*) FROM jobs WHERE status='DISPUTED'`).Scan(&out.KPIs.DisputesCount)
	_ = pool.QueryRow(ctx, `SELECT COUNT(*) FROM queue_events WHERE event_type='OVERRIDE' AND created_at >= $1`, since).Scan(&out.KPIs.OverridesCount)
	_ = pool.QueryRow(ctx, `SELECT COUNT(*) FROM jobs WHERE status IN ('CONFIRMED','RESOLVED','BILLED','PAID') AND updated_at >= $1`, since).Scan(&out.KPIs.TotalJobsCompleted)

	// Per-machine P&L
	mRows, err := pool.Query(ctx, `
		SELECT
			m.id, m.code, m.name, m.type, m.status, m.engine_hours::float8, m.next_service_hours::float8,
			(SELECT COUNT(*) FROM jobs j WHERE j.machine_id = m.id AND j.planned_start >= $1 AND j.status <> 'CANCELLED'),
			COALESCE((SELECT SUM(b.total_paise) FROM bills b JOIN jobs j ON j.id = b.job_id WHERE j.machine_id = m.id AND b.issued_at >= $1), 0),
			COALESCE((SELECT SUM(d.amount_paise) FROM diesel_logs d WHERE d.machine_id = m.id AND d.logged_at >= $1), 0),
			COALESCE((SELECT SUM(s.cost_paise) FROM service_records s WHERE s.machine_id = m.id AND s.serviced_at >= $1), 0),
			COALESCE((SELECT SUM(GREATEST(EXTRACT(EPOCH FROM (COALESCE(j.actual_end, j.planned_end) - COALESCE(j.actual_start, j.planned_start))) / 3600.0, 0) * op.pay_rate_paise_per_hour)::bigint
			          FROM jobs j JOIN operators op ON op.id = j.operator_id
			          WHERE j.machine_id = m.id AND j.status IN ('CONFIRMED','RESOLVED','BILLED','PAID') AND j.planned_start >= $1), 0),
			(SELECT COUNT(*) FROM breakdowns bd WHERE bd.machine_id = m.id AND bd.reported_at >= $1)
		FROM machines m
		ORDER BY m.type, m.code
	`, since)
	if err == nil {
		availHours := 240.0
		if rangeName == "today" {
			availHours = 10.0
		} else if rangeName == "week" {
			availHours = 60.0
		}
		for mRows.Next() {
			var mp MachinePL
			if err := mRows.Scan(
				&mp.MachineID, &mp.Code, &mp.Name, &mp.Type, &mp.Status, &mp.EngineHours, &mp.NextServiceHours,
				&mp.JobsCount, &mp.IncomePaise, &mp.DieselCostPaise, &mp.ServiceCostPaise, &mp.OperatorPayPaise, &mp.BreakdownsCount,
			); err == nil {
				mp.RunningCostPaise = mp.DieselCostPaise + mp.ServiceCostPaise + mp.OperatorPayPaise
				mp.NetPaise = mp.IncomePaise - mp.RunningCostPaise
				estHours := float64(mp.JobsCount) * 3.5
				util := (estHours / availHours) * 100.0
				if util > 100 {
					util = 100
				}
				mp.UtilizationPct = domain.Round2(util)
				if mp.UtilizationPct < 15 && mp.Status != "RETIRED" {
					mp.IdleFlag = true
					out.KPIs.IdleMachinesCount++
				}
				out.KPIs.RunningCostPaise += mp.RunningCostPaise
				out.Machines = append(out.Machines, mp)

				left := domain.Round2(mp.NextServiceHours - mp.EngineHours)
				if left <= mp.NextServiceHours*0.12 || mp.Status == "SERVICE_DUE" || mp.Status == "BROKEN" {
					out.ServiceAlerts = append(out.ServiceAlerts, ServiceAlertRow{
						MachineID:        mp.MachineID,
						Code:             mp.Code,
						Name:             mp.Name,
						Status:           mp.Status,
						EngineHours:      mp.EngineHours,
						NextServiceHours: mp.NextServiceHours,
						HoursLeft:        left,
					})
				}
			}
		}
		mRows.Close()
	}
	out.KPIs.NetProfitPaise = out.KPIs.BilledIncomePaise - out.KPIs.RunningCostPaise

	// Receivables by village with aging buckets computed directly from open bills/ledger
	vRows, err := pool.Query(ctx, `
		SELECT v.name, f.id, b.issued_at, (b.total_paise - b.paid_paise) AS balance
		FROM bills b
		JOIN farmers f ON f.id = b.farmer_id
		JOIN villages v ON v.id = f.village_id
		WHERE b.total_paise > b.paid_paise AND b.total_paise > 0
	`)
	if err == nil {
		villMap := map[string]*VillageReceivable{}
		seenFarmers := map[string]map[string]bool{}
		for vRows.Next() {
			var vName, fID string
			var issuedAt time.Time
			var bal int64
			if err := vRows.Scan(&vName, &fID, &issuedAt, &bal); err == nil {
				vr, ok := villMap[vName]
				if !ok {
					vr = &VillageReceivable{VillageName: vName}
					villMap[vName] = vr
					seenFarmers[vName] = map[string]bool{}
				}
				if !seenFarmers[vName][fID] {
					seenFarmers[vName][fID] = true
					vr.FarmersCount++
				}
				vr.TotalDuePaise += bal
				switch domain.AgingBucket(issuedAt, now) {
				case "0-30":
					vr.Bucket0_30 += bal
				case "31-60":
					vr.Bucket31_60 += bal
				case "61-90":
					vr.Bucket61_90 += bal
				default:
					vr.Bucket90Plus += bal
				}
			}
		}
		vRows.Close()
		for _, vr := range villMap {
			out.ReceivablesByVill = append(out.ReceivablesByVill, *vr)
		}
	}

	// Product mix
	pmRows, err := pool.Query(ctx, `
		SELECT p.name, COUNT(j.id), COALESCE(SUM(b.total_paise), 0)
		FROM products p
		LEFT JOIN booking_requests br ON br.product_id = p.id
		LEFT JOIN jobs j ON j.request_id = br.id AND j.planned_start >= $1
		LEFT JOIN bills b ON b.job_id = j.id
		GROUP BY p.name
		ORDER BY COALESCE(SUM(b.total_paise), 0) DESC
	`, since)
	if err == nil {
		for pmRows.Next() {
			var pm ProductMixRow
			if pmRows.Scan(&pm.ProductName, &pm.JobsCount, &pm.IncomePaise) == nil {
				out.ProductMix = append(out.ProductMix, pm)
			}
		}
		pmRows.Close()
	}

	// Diesel efficiency
	dRows, err := pool.Query(ctx, `
		SELECT m.code, COALESCE(SUM(d.litres)::float8, 0), COALESCE(SUM(d.amount_paise), 0),
		       (SELECT COUNT(*) FROM jobs j WHERE j.machine_id = m.id AND j.planned_start >= $1)
		FROM machines m
		LEFT JOIN diesel_logs d ON d.machine_id = m.id AND d.logged_at >= $1
		GROUP BY m.id, m.code
		HAVING COALESCE(SUM(d.litres), 0) > 0
		ORDER BY m.code
	`, since)
	if err == nil {
		for dRows.Next() {
			var dr DieselRow
			if dRows.Scan(&dr.MachineCode, &dr.Litres, &dr.AmountPaise, &dr.JobsCount) == nil {
				if dr.JobsCount > 0 {
					dr.LitresPerJob = domain.Round2(dr.Litres / float64(dr.JobsCount))
					if dr.LitresPerJob > 35 {
						dr.AnomalyFlag = true
					}
				}
				out.DieselEfficiency = append(out.DieselEfficiency, dr)
			}
		}
		dRows.Close()
	}

	// Recent overrides
	oRows, err := pool.Query(ctx, `
		SELECT qe.request_id, f.name, COALESCE(u.name, 'Manager'), qe.reason, qe.old_rank, qe.new_rank, qe.created_at
		FROM queue_events qe
		JOIN booking_requests br ON br.id = qe.request_id
		JOIN farmers f ON f.id = br.farmer_id
		LEFT JOIN users u ON u.id = qe.by_user
		WHERE qe.event_type = 'OVERRIDE'
		ORDER BY qe.created_at DESC
		LIMIT 15
	`)
	if err == nil {
		for oRows.Next() {
			var ov OverrideRow
			if oRows.Scan(&ov.RequestID, &ov.FarmerName, &ov.ByUser, &ov.Reason, &ov.OldRank, &ov.NewRank, &ov.At) == nil {
				out.Overrides = append(out.Overrides, ov)
			}
		}
		oRows.Close()
	}

	// Upcoming EMIs
	eRows, err := pool.Query(ctx, `
		SELECT m.code, e.lender, e.amount_paise, e.due_date, e.paid
		FROM loan_emis e JOIN machines m ON m.id = e.machine_id
		ORDER BY e.paid ASC, e.due_date ASC LIMIT 10
	`)
	if err == nil {
		for eRows.Next() {
			var er EMIRow
			var dd time.Time
			if eRows.Scan(&er.MachineCode, &er.Lender, &er.AmountPaise, &dd, &er.Paid) == nil {
				er.DueDate = dd.Format("2006-01-02")
				out.UpcomingEMIs = append(out.UpcomingEMIs, er)
			}
		}
		eRows.Close()
	}

	// Subsidies
	sRows, err := pool.Query(ctx, `
		SELECT m.code, s.percent::float8, s.claim_stage, s.claimed_amount_paise, s.received_amount_paise
		FROM subsidies s JOIN machines m ON m.id = s.machine_id
	`)
	if err == nil {
		for sRows.Next() {
			var sr SubsidyRow
			if sRows.Scan(&sr.MachineCode, &sr.Percent, &sr.ClaimStage, &sr.ClaimedAmountPaise, &sr.ReceivedAmountPaise) == nil {
				out.Subsidies = append(out.Subsidies, sr)
			}
		}
		sRows.Close()
	}

	// Tool summary
	_ = pool.QueryRow(ctx, `SELECT COUNT(*) FROM tools`).Scan(&out.ToolSummary.Total)
	_ = pool.QueryRow(ctx, `SELECT COUNT(*) FROM tools WHERE status='AVAILABLE'`).Scan(&out.ToolSummary.Available)
	_ = pool.QueryRow(ctx, `SELECT COUNT(*) FROM tools WHERE status='ISSUED'`).Scan(&out.ToolSummary.Issued)
	_ = pool.QueryRow(ctx, `SELECT COUNT(*) FROM tools WHERE status='IN_REPAIR'`).Scan(&out.ToolSummary.InRepair)
	_ = pool.QueryRow(ctx, `SELECT COUNT(*) FROM tool_rentals WHERE status IN ('ISSUED','OVERDUE','ESCALATED') AND due_at < now()`).Scan(&out.ToolSummary.Overdue)

	// Straw reaper follow-ups
	_ = pool.QueryRow(ctx, `SELECT COUNT(*) FROM seasonal_followups WHERE status='SUGGESTED'`).Scan(&out.ReaperConversion.Suggested)
	_ = pool.QueryRow(ctx, `SELECT COUNT(*) FROM seasonal_followups WHERE status='CONVERTED'`).Scan(&out.ReaperConversion.Converted)
	_ = pool.QueryRow(ctx, `SELECT COUNT(*) FROM seasonal_followups WHERE status='EXPIRED'`).Scan(&out.ReaperConversion.Expired)

	return out, nil
}
