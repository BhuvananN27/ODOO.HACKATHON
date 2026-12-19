package domain

import (
	"fmt"
	"math"
	"strings"
	"time"
)

// Round4 rounds a float to 4 decimal places for area storage.
func Round4(v float64) float64 {
	return math.Round(v*10000) / 10000
}

// Round2 rounds a float to 2 decimal places for hours/meters.
func Round2(v float64) float64 {
	return math.Round(v*100) / 100
}

// ConvertToAcres implements BR-M-1 and BR-M-2.
// Bigha factor is configurable per district and passed in from app_config.
func ConvertToAcres(value float64, unit string, bighaFactor float64) (float64, *float64, error) {
	if value <= 0 {
		return 0, nil, fmt.Errorf("area value must be positive")
	}
	u := strings.ToUpper(strings.TrimSpace(unit))
	switch u {
	case UnitAcre:
		return Round4(value), nil, nil
	case UnitBigha:
		if bighaFactor <= 0 {
			return 0, nil, fmt.Errorf("invalid bigha factor")
		}
		f := Round4(bighaFactor)
		return Round4(value * f), &f, nil
	case UnitHectare:
		return Round4(value * HectareToAcreFactor), nil, nil
	default:
		return 0, nil, fmt.Errorf("unsupported area unit: %s (expected ACRE, BIGHA, or HECTARE)", unit)
	}
}

// EstimateJobDurationMinutes implements BR-S-6: area / acres_per_hour + setup buffer.
func EstimateJobDurationMinutes(areaAcres, acresPerHour float64, setupBufferMinutes int) int {
	if acresPerHour <= 0 {
		acresPerHour = 1.5
	}
	if areaAcres <= 0 {
		areaAcres = 1.0
	}
	workMins := int(math.Ceil((areaAcres / acresPerHour) * 60.0))
	if workMins < 30 {
		workMins = 30
	}
	// Round up to 15-minute slots for tidy schedule board alignment
	if rem := workMins % 15; rem != 0 {
		workMins += 15 - rem
	}
	return workMins + setupBufferMinutes
}

// UrgencyBucket implements §10.3: bucketed days remaining to sow_by date so small differences don't cause unfair jumps.
func UrgencyBucket(sowBy *time.Time, now time.Time) int {
	if sowBy == nil {
		return 4
	}
	nowDate := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
	sowDate := time.Date(sowBy.Year(), sowBy.Month(), sowBy.Day(), 0, 0, 0, 0, time.UTC)
	days := int(sowDate.Sub(nowDate).Hours() / 24)
	switch {
	case days <= 2:
		return 0 // Critical
	case days <= 5:
		return 1 // High
	case days <= 10:
		return 2 // Medium
	default:
		return 3 // Normal
	}
}

// CalculateBillableHours implements BR-M-4: (end - start) - non_billable_hours, floored at 0.
func CalculateBillableHours(startMeter, endMeter, nonBillableHours float64) float64 {
	raw := endMeter - startMeter
	billable := raw - nonBillableHours
	if billable < 0 {
		return 0
	}
	return Round2(billable)
}

// CalculateMeterSanity checks BR-E-8: end must be >= start, and jump must be realistic vs elapsed wall time.
func CalculateMeterSanity(startMeter, endMeter float64, actualStart, actualEnd time.Time) (valid bool, flagged bool, reason string) {
	if endMeter < startMeter {
		return false, true, fmt.Sprintf("End meter (%.2f) cannot be lower than start meter (%.2f)", endMeter, startMeter)
	}
	delta := endMeter - startMeter
	if !actualStart.IsZero() && actualEnd.After(actualStart) {
		elapsedHours := actualEnd.Sub(actualStart).Hours()
		maxExpected := elapsedHours*1.5 + 1.0
		if delta > maxExpected && elapsedHours > 0.2 {
			return true, true, fmt.Sprintf("Meter jump %.2f h exceeds elapsed %.2f h significantly; review recommended", delta, elapsedHours)
		}
	}
	if delta > 24 {
		return true, true, fmt.Sprintf("Large meter jump (%.2f h) in a single job; review recommended", delta)
	}
	return true, false, ""
}

// ComputeLineAmountPaise calculates rounded paise from qty * ratePaise.
func ComputeLineAmountPaise(qty float64, ratePaise int64) int64 {
	return int64(math.Round(qty * float64(ratePaise)))
}

// ComputeToolSettlement implements §11.4 and BR-T-1..BR-T-4.
func ComputeToolSettlement(
	outAt, dueAt, inAt time.Time,
	dailyRatePaise, lateFeeRatePaise, depositPaise int64,
	unpaidRentalPaise, damageCostPaise int64,
	damageNote, rentalID, toolTag, farmerName string,
) ToolSettlement {
	baseHours := dueAt.Sub(outAt).Hours()
	baseDays := int(math.Ceil(baseHours / 24.0))
	if baseDays < 1 {
		baseDays = 1
	}
	baseRentalPaise := int64(baseDays) * dailyRatePaise

	lateDays := 0
	if inAt.After(dueAt) {
		// Any partial day beyond grace (1 hour) counts as a late day.
		overdueHours := inAt.Sub(dueAt).Hours()
		if overdueHours > 1.0 {
			lateDays = int(math.Ceil(overdueHours / 24.0))
		}
	}
	lateFeePaise := int64(lateDays) * lateFeeRatePaise
	if unpaidRentalPaise < 0 {
		unpaidRentalPaise = 0
	}
	if damageCostPaise < 0 {
		damageCostPaise = 0
	}

	deductions := lateFeePaise + damageCostPaise + unpaidRentalPaise
	settlement := depositPaise - deductions

	refund := int64(0)
	due := int64(0)
	if settlement >= 0 {
		refund = settlement
	} else {
		due = -settlement
	}

	lines := []BillLine{
		{Description: "Deposit collected", Quantity: 1, Unit: "DEPOSIT", RatePaise: depositPaise, AmountPaise: depositPaise},
	}
	if lateDays > 0 {
		lines = append(lines, BillLine{
			Description: fmt.Sprintf("Late fee (%d day%s)", lateDays, plural(lateDays)),
			Quantity:    float64(lateDays),
			Unit:        "DAY",
			RatePaise:   lateFeeRatePaise,
			AmountPaise: -lateFeePaise,
		})
	}
	if damageCostPaise > 0 {
		desc := "Damage deduction"
		if strings.TrimSpace(damageNote) != "" {
			desc = "Damage deduction: " + strings.TrimSpace(damageNote)
		}
		lines = append(lines, BillLine{
			Description: desc,
			Quantity:    1,
			Unit:        "DAMAGE",
			RatePaise:   damageCostPaise,
			AmountPaise: -damageCostPaise,
		})
	}
	if unpaidRentalPaise > 0 {
		lines = append(lines, BillLine{
			Description: fmt.Sprintf("Unpaid rental (%d base day%s)", baseDays, plural(baseDays)),
			Quantity:    float64(baseDays),
			Unit:        "DAY",
			RatePaise:   dailyRatePaise,
			AmountPaise: -unpaidRentalPaise,
		})
	}

	return ToolSettlement{
		RentalID:              rentalID,
		ToolTag:               toolTag,
		FarmerName:            farmerName,
		BaseDays:              baseDays,
		LateDays:              lateDays,
		DepositPaise:          depositPaise,
		BaseRentalPaise:       baseRentalPaise,
		UnpaidRentalPaise:     unpaidRentalPaise,
		LateFeeRatePaise:      lateFeeRatePaise,
		LateFeePaise:          lateFeePaise,
		DamageCostPaise:       damageCostPaise,
		DamageNote:            damageNote,
		SettlementAmountPaise: settlement,
		RefundToFarmerPaise:   refund,
		AmountDueFromFarmer:   due,
		Lines:                 lines,
	}
}

func plural(n int) string {
	if n == 1 {
		return ""
	}
	return "s"
}

// AgingBucket returns the receivable aging bucket name per FR-H-5.
func AgingBucket(issuedAt, now time.Time) string {
	days := int(now.Sub(issuedAt).Hours() / 24)
	switch {
	case days <= 30:
		return "0-30"
	case days <= 60:
		return "31-60"
	case days <= 90:
		return "61-90"
	default:
		return "90+"
	}
}
