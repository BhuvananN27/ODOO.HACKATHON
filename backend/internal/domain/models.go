package domain

import "time"

// Roles
const (
	RoleOwner    = "OWNER"
	RoleManager  = "MANAGER"
	RoleOperator = "OPERATOR"
	RoleMechanic = "MECHANIC"
	RoleFarmer   = "FARMER"
	RoleSarpanch = "SARPANCH"
)

// Area units
const (
	UnitAcre    = "ACRE"
	UnitBigha   = "BIGHA"
	UnitHectare = "HECTARE"
)

// Default Indore/MP bigha factor (1 Indore bigha = 0.625 acre; configurable per district in app_config)
const (
	DefaultBighaFactorIndore = 0.625
	HectareToAcreFactor      = 2.47105
)

// Default tax note per BR-B-2
const NoGSTNote = "No GST applicable: agricultural machinery hire"

// Tool defaults per BR-T-1
const (
	DefaultToolDailyRatePaise int64 = 30000  // ₹300
	DefaultToolDepositPaise   int64 = 100000 // ₹1,000
)

type User struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Phone    string `json:"phone"`
	Email    string `json:"email,omitempty"`
	Role     string `json:"role"`
	Language string `json:"language"`
}

type BillLine struct {
	Description string  `json:"description"`
	Quantity    float64 `json:"quantity"`
	Unit        string  `json:"unit"`
	RatePaise   int64   `json:"rate_paise"`
	AmountPaise int64   `json:"amount_paise"`
}

type ToolSettlement struct {
	RentalID              string `json:"rental_id"`
	ToolTag               string `json:"tool_tag"`
	FarmerName            string `json:"farmer_name"`
	BaseDays              int    `json:"base_days"`
	LateDays              int    `json:"late_days"`
	DepositPaise          int64  `json:"deposit_paise"`
	BaseRentalPaise       int64  `json:"base_rental_paise"`
	UnpaidRentalPaise     int64  `json:"unpaid_rental_paise"`
	LateFeeRatePaise      int64  `json:"late_fee_rate_paise"`
	LateFeePaise          int64  `json:"late_fee_paise"`
	DamageCostPaise       int64  `json:"damage_cost_paise"`
	DamageNote            string `json:"damage_note"`
	SettlementAmountPaise int64  `json:"settlement_amount_paise"` // +refund / -due
	RefundToFarmerPaise   int64  `json:"refund_to_farmer_paise"`
	AmountDueFromFarmer   int64  `json:"amount_due_from_farmer_paise"`
	Lines                 []BillLine `json:"lines"`
}

type SuggestedSlot struct {
	MachineID      string    `json:"machine_id"`
	MachineCode    string    `json:"machine_code"`
	MachineName    string    `json:"machine_name"`
	ImplementID    *string   `json:"implement_id,omitempty"`
	ImplementCode  string    `json:"implement_code,omitempty"`
	ImplementName  string    `json:"implement_name,omitempty"`
	OperatorID     *string   `json:"operator_id,omitempty"`
	OperatorName   string    `json:"operator_name,omitempty"`
	PlannedStart   time.Time `json:"planned_start"`
	PlannedEnd     time.Time `json:"planned_end"`
	DurationMins   int       `json:"duration_minutes"`
	TravelMinutes  int       `json:"travel_minutes"`
	BufferMinutes  int       `json:"buffer_minutes"`
	Score          float64   `json:"score"`
	Reason         string    `json:"reason"`
	FromVillage    string    `json:"from_village,omitempty"`
	ToVillage      string    `json:"to_village,omitempty"`
}

type APIError struct {
	Code    string `json:"code"`
	Message string `json:"message"`
	Details any    `json:"details,omitempty"`
}
