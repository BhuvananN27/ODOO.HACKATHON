CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Config (key-value JSONB for rates, bigha factors, tax rate, buffers, late fee rules, thresholds)
CREATE TABLE IF NOT EXISTS app_config (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  updated_by UUID,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Villages & Distance Matrix
CREATE TABLE IF NOT EXISTS villages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  district TEXT NOT NULL DEFAULT 'Indore',
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (name, district)
);

CREATE TABLE IF NOT EXISTS village_distances (
  from_village_id UUID NOT NULL REFERENCES villages(id) ON DELETE CASCADE,
  to_village_id UUID NOT NULL REFERENCES villages(id) ON DELETE CASCADE,
  km DOUBLE PRECISION NOT NULL CHECK (km >= 0),
  minutes INT NOT NULL CHECK (minutes >= 0),
  PRIMARY KEY (from_village_id, to_village_id)
);

-- 3. Users & RBAC
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('OWNER', 'MANAGER', 'OPERATOR', 'MECHANIC', 'FARMER', 'SARPANCH')),
  language TEXT NOT NULL DEFAULT 'hi' CHECK (language IN ('hi', 'en')),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Farmers, Groups & Fields
CREATE TABLE IF NOT EXISTS farmers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  village_id UUID NOT NULL REFERENCES villages(id),
  language TEXT NOT NULL DEFAULT 'hi' CHECK (language IN ('hi', 'en')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'FLAGGED', 'INACTIVE')),
  notes TEXT NOT NULL DEFAULT '',
  user_id UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_farmers_village ON farmers(village_id);
CREATE INDEX IF NOT EXISTS idx_farmers_name_lower ON farmers(lower(name));

CREATE TABLE IF NOT EXISTS rate_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  name_hi TEXT NOT NULL,
  billing_unit TEXT NOT NULL CHECK (billing_unit IN ('HOUR', 'ACRE', 'DAY')),
  base_rate_paise BIGINT NOT NULL CHECK (base_rate_paise >= 0),
  requires_machine_type TEXT,
  requires_implement_type TEXT,
  requires_operator BOOLEAN NOT NULL DEFAULT true,
  acres_per_hour DOUBLE PRECISION NOT NULL DEFAULT 1.5 CHECK (acres_per_hour > 0),
  setup_buffer_minutes INT NOT NULL DEFAULT 20 CHECK (setup_buffer_minutes >= 0),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rate_card_items (
  rate_card_id UUID NOT NULL REFERENCES rate_cards(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  rate_paise BIGINT NOT NULL CHECK (rate_paise >= 0),
  PRIMARY KEY (rate_card_id, product_id)
);

CREATE TABLE IF NOT EXISTS farmer_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  leader_farmer_id UUID NOT NULL REFERENCES farmers(id),
  agreed_rate_card_id UUID REFERENCES rate_cards(id),
  valid_from DATE NOT NULL,
  valid_to DATE NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (valid_to >= valid_from)
);

CREATE TABLE IF NOT EXISTS group_members (
  group_id UUID NOT NULL REFERENCES farmer_groups(id) ON DELETE CASCADE,
  farmer_id UUID NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, farmer_id)
);

CREATE TABLE IF NOT EXISTS fields (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES farmers(id),
  label TEXT NOT NULL,
  village_id UUID NOT NULL REFERENCES villages(id),
  area_acres NUMERIC(10, 4) NOT NULL CHECK (area_acres > 0),
  input_value NUMERIC(10, 4) NOT NULL CHECK (input_value > 0),
  input_unit TEXT NOT NULL CHECK (input_unit IN ('ACRE', 'BIGHA', 'HECTARE')),
  bigha_factor_used NUMERIC(10, 4),
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  last_crop TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fields_farmer ON fields(farmer_id);

-- 5. Fleet: Machines, Implements, Operators, Leaves, Engine Hours, Service, Breakdown, Spares
CREATE TABLE IF NOT EXISTS machines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('TRACTOR', 'COMBINE')),
  reg_no TEXT NOT NULL UNIQUE,
  engine_hours NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (engine_hours >= 0),
  status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'IN_USE', 'SERVICE_DUE', 'IN_SERVICE', 'BROKEN', 'IN_REPAIR', 'RETIRED')),
  service_interval_hours NUMERIC(10, 2) NOT NULL DEFAULT 250,
  last_service_hours NUMERIC(10, 2) NOT NULL DEFAULT 0,
  next_service_hours NUMERIC(10, 2) NOT NULL DEFAULT 250,
  last_service_date DATE,
  home_village_id UUID NOT NULL REFERENCES villages(id),
  purchase_cost_paise BIGINT NOT NULL DEFAULT 0,
  financed BOOLEAN NOT NULL DEFAULT false,
  insurance_expiry DATE,
  permit_expiry DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS engine_hour_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  machine_id UUID NOT NULL REFERENCES machines(id),
  job_id UUID,
  previous_hours NUMERIC(10, 2) NOT NULL,
  delta_hours NUMERIC(10, 2) NOT NULL,
  new_hours NUMERIC(10, 2) NOT NULL,
  source TEXT NOT NULL,
  recorded_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS implements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('ROTAVATOR', 'SEED_DRILL', 'STRAW_REAPER')),
  status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'IN_USE', 'IN_SERVICE', 'BROKEN', 'RETIRED')),
  home_village_id UUID NOT NULL REFERENCES villages(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS operators (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES users(id),
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  pay_rate_paise_per_hour BIGINT NOT NULL DEFAULT 10000 CHECK (pay_rate_paise_per_hour >= 0),
  shift_start_hour INT NOT NULL DEFAULT 6 CHECK (shift_start_hour BETWEEN 0 AND 23),
  shift_end_hour INT NOT NULL DEFAULT 20 CHECK (shift_end_hour BETWEEN 1 AND 24 AND shift_end_hour > shift_start_hour),
  status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'ON_LEAVE', 'INACTIVE')),
  home_village_id UUID NOT NULL REFERENCES villages(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS operator_leaves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id UUID NOT NULL REFERENCES operators(id) ON DELETE CASCADE,
  leave_range TSTZRANGE NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_operator_leaves_range ON operator_leaves USING gist (operator_id, leave_range);

-- 6. Unified Intake Inbox (never hard deleted)
CREATE TABLE IF NOT EXISTS inbox_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  channel TEXT NOT NULL CHECK (channel IN ('CALL', 'MISSED_CALL', 'WHATSAPP_TEXT', 'WHATSAPP_VOICE', 'WALK_IN', 'GROUP_REQUEST')),
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  caller_phone TEXT NOT NULL DEFAULT '',
  caller_name TEXT NOT NULL DEFAULT '',
  raw_content TEXT NOT NULL DEFAULT '',
  attachment_url TEXT,
  status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'CALLED_BACK', 'TRIAGED', 'CONVERTED', 'DUPLICATE', 'REJECTED', 'EXPIRED')),
  linked_request_id UUID,
  handled_by UUID REFERENCES users(id),
  handled_at TIMESTAMPTZ,
  resolution_reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inbox_status_received ON inbox_items(status, received_at);

-- 7. Booking Requests & Fair Queue
CREATE TABLE IF NOT EXISTS group_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES farmer_groups(id),
  product_id UUID NOT NULL REFERENCES products(id),
  sow_by DATE,
  notes TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS booking_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES farmers(id),
  field_id UUID NOT NULL REFERENCES fields(id),
  product_id UUID NOT NULL REFERENCES products(id),
  crop TEXT NOT NULL DEFAULT '',
  window_start TIMESTAMPTZ NOT NULL,
  window_end TIMESTAMPTZ NOT NULL,
  sow_by DATE,
  status TEXT NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('SUBMITTED', 'QUEUED', 'SCHEDULED', 'CONFIRMED', 'RESCHEDULED', 'IN_PROGRESS', 'DISPUTED', 'COMPLETED', 'CANCELLED')),
  group_id UUID REFERENCES farmer_groups(id),
  group_request_id UUID REFERENCES group_requests(id),
  priority_override INT NOT NULL DEFAULT 0,
  override_reason TEXT NOT NULL DEFAULT '',
  override_by UUID REFERENCES users(id),
  override_at TIMESTAMPTZ,
  overdue_flag BOOLEAN NOT NULL DEFAULT false,
  overdue_note TEXT NOT NULL DEFAULT '',
  queue_rank INT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  notes TEXT NOT NULL DEFAULT '',
  source_inbox_id UUID REFERENCES inbox_items(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (window_end > window_start)
);

CREATE INDEX IF NOT EXISTS idx_requests_status_sow ON booking_requests(status, sow_by, requested_at);
CREATE INDEX IF NOT EXISTS idx_requests_farmer ON booking_requests(farmer_id);

ALTER TABLE inbox_items
  ADD CONSTRAINT fk_inbox_linked_request
  FOREIGN KEY (linked_request_id) REFERENCES booking_requests(id)
  DEFERRABLE INITIALLY DEFERRED;

-- Append-only queue audit trail
CREATE TABLE IF NOT EXISTS queue_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES booking_requests(id),
  old_rank INT,
  new_rank INT,
  event_type TEXT NOT NULL CHECK (event_type IN ('ENQUEUED', 'NORMAL', 'OVERRIDE', 'STATUS_CHANGE')),
  reason TEXT NOT NULL DEFAULT '',
  by_user UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Jobs & Atomic Resource Reservations (DB-level exclusion constraint prevents double-booking)
CREATE TABLE IF NOT EXISTS jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES booking_requests(id),
  machine_id UUID REFERENCES machines(id),
  implement_id UUID REFERENCES implements(id),
  operator_id UUID REFERENCES operators(id),
  status TEXT NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('PLANNED', 'DISPATCHED', 'STARTED', 'PAUSED', 'ENDED', 'CONFIRMED', 'DISPUTED', 'RESOLVED', 'BILLED', 'PAID', 'AT_RISK', 'REASSIGNED', 'CANCELLED')),
  planned_start TIMESTAMPTZ NOT NULL,
  planned_end TIMESTAMPTZ NOT NULL,
  travel_minutes INT NOT NULL DEFAULT 0,
  setup_buffer_minutes INT NOT NULL DEFAULT 0,
  actual_start TIMESTAMPTZ,
  actual_end TIMESTAMPTZ,
  start_lat DOUBLE PRECISION,
  start_lng DOUBLE PRECISION,
  reschedule_reason TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (planned_end > planned_start)
);

CREATE INDEX IF NOT EXISTS idx_jobs_status_time ON jobs(status, planned_start);
CREATE INDEX IF NOT EXISTS idx_jobs_operator ON jobs(operator_id, planned_start);
CREATE INDEX IF NOT EXISTS idx_jobs_machine ON jobs(machine_id, planned_start);

CREATE TABLE IF NOT EXISTS reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES jobs(id),
  resource_type TEXT NOT NULL CHECK (resource_type IN ('MACHINE', 'IMPLEMENT', 'OPERATOR')),
  resource_id UUID NOT NULL,
  time_range TSTZRANGE NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'AT_RISK', 'RELEASED', 'CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT reservations_no_overlap EXCLUDE USING gist (
    resource_type WITH =,
    resource_id WITH =,
    time_range WITH &&
  ) WHERE (status IN ('ACTIVE', 'AT_RISK'))
);

CREATE INDEX IF NOT EXISTS idx_reservations_job ON reservations(job_id);
CREATE INDEX IF NOT EXISTS idx_reservations_resource ON reservations(resource_type, resource_id);

-- 9. Job Evidence: Meters, Measurements, Non-billable Events, Diesel, Confirmations
CREATE TABLE IF NOT EXISTS meter_readings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES jobs(id),
  kind TEXT NOT NULL CHECK (kind IN ('START', 'END')),
  value NUMERIC(10, 2) NOT NULL CHECK (value >= 0),
  flagged BOOLEAN NOT NULL DEFAULT false,
  flag_reason TEXT NOT NULL DEFAULT '',
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  photo_url TEXT,
  recorded_by UUID REFERENCES users(id),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (job_id, kind)
);

CREATE TABLE IF NOT EXISTS job_measurements (
  job_id UUID PRIMARY KEY REFERENCES jobs(id),
  area_acres_recorded NUMERIC(10, 4),
  farmer_claimed_acres NUMERIC(10, 4),
  photo_url TEXT,
  farmer_confirmation TEXT NOT NULL DEFAULT 'PENDING' CHECK (farmer_confirmation IN ('PENDING', 'CONFIRMED', 'DISPUTED')),
  confirmed_at TIMESTAMPTZ,
  confirmation_method TEXT NOT NULL DEFAULT '',
  dispute_reason TEXT NOT NULL DEFAULT '',
  resolved_area_acres NUMERIC(10, 4),
  resolved_hours NUMERIC(10, 2),
  resolution_note TEXT NOT NULL DEFAULT '',
  resolved_by UUID REFERENCES users(id),
  resolved_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS job_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES jobs(id),
  event_type TEXT NOT NULL CHECK (event_type IN ('STUCK', 'WAITING_FARMER', 'BREAKDOWN', 'WEATHER', 'NOTE')),
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ,
  billable BOOLEAN NOT NULL DEFAULT false,
  approved_by UUID REFERENCES users(id),
  evidence_url TEXT,
  note TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS diesel_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  machine_id UUID NOT NULL REFERENCES machines(id),
  job_id UUID REFERENCES jobs(id),
  litres NUMERIC(10, 2) NOT NULL CHECK (litres > 0),
  amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
  logged_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  recorded_by UUID REFERENCES users(id),
  note TEXT NOT NULL DEFAULT ''
);

-- 10. Maintenance, Breakdowns, Spare Parts
CREATE TABLE IF NOT EXISTS breakdowns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  machine_id UUID NOT NULL REFERENCES machines(id),
  job_id UUID REFERENCES jobs(id),
  reported_by UUID REFERENCES users(id),
  reported_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  description TEXT NOT NULL,
  photo_url TEXT,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_REPAIR', 'RESOLVED')),
  resolved_at TIMESTAMPTZ,
  resolution_note TEXT NOT NULL DEFAULT '',
  cost_paise BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS service_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  machine_id UUID NOT NULL REFERENCES machines(id),
  serviced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  engine_hours NUMERIC(10, 2) NOT NULL,
  work_done TEXT NOT NULL,
  parts_used TEXT NOT NULL DEFAULT '',
  cost_paise BIGINT NOT NULL DEFAULT 0 CHECK (cost_paise >= 0),
  mechanic_id UUID REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS spare_parts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  compatible_with TEXT NOT NULL,
  stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
  min_stock INT NOT NULL DEFAULT 2 CHECK (min_stock >= 0),
  unit_cost_paise BIGINT NOT NULL DEFAULT 0
);

-- 11. Small Tools Rental (₹300/day + ₹1,000 deposit, late fee, damage, settlement)
CREATE TABLE IF NOT EXISTS tools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tag TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('BATTERY_SPRAYER', 'WATER_PUMP', 'POWER_WEEDER', 'KNAPSACK_SPRAYER')),
  daily_rate_paise BIGINT NOT NULL DEFAULT 30000 CHECK (daily_rate_paise >= 0),
  deposit_paise BIGINT NOT NULL DEFAULT 100000 CHECK (deposit_paise >= 0),
  status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'ISSUED', 'IN_REPAIR', 'RETIRED')),
  condition TEXT NOT NULL DEFAULT 'GOOD',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tool_rentals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_id UUID NOT NULL REFERENCES tools(id),
  farmer_id UUID NOT NULL REFERENCES farmers(id),
  out_at TIMESTAMPTZ NOT NULL,
  due_at TIMESTAMPTZ NOT NULL,
  in_at TIMESTAMPTZ,
  daily_rate_paise BIGINT NOT NULL DEFAULT 30000,
  late_fee_rate_paise BIGINT NOT NULL DEFAULT 30000,
  deposit_paise BIGINT NOT NULL DEFAULT 100000,
  condition_out TEXT NOT NULL DEFAULT 'GOOD',
  condition_in TEXT NOT NULL DEFAULT '',
  photo_out_url TEXT,
  photo_in_url TEXT,
  base_days INT NOT NULL DEFAULT 1,
  base_rental_paise BIGINT NOT NULL DEFAULT 0,
  unpaid_rental_paise BIGINT NOT NULL DEFAULT 0,
  late_days INT NOT NULL DEFAULT 0,
  late_fee_paise BIGINT NOT NULL DEFAULT 0,
  damage_cost_paise BIGINT NOT NULL DEFAULT 0,
  damage_note TEXT NOT NULL DEFAULT '',
  settlement_amount_paise BIGINT, -- positive = refund to farmer, negative = extra due from farmer
  status TEXT NOT NULL DEFAULT 'ISSUED' CHECK (status IN ('ISSUED', 'OVERDUE', 'ESCALATED', 'RETURNED', 'SETTLED')),
  handled_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (due_at >= out_at)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tool_active_rental ON tool_rentals(tool_id) WHERE status IN ('ISSUED', 'OVERDUE', 'ESCALATED');

-- 12. Seasonal Follow-ups (Combine Harvester -> Straw Reaper)
CREATE TABLE IF NOT EXISTS seasonal_followups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_job_id UUID NOT NULL UNIQUE REFERENCES jobs(id),
  farmer_id UUID NOT NULL REFERENCES farmers(id),
  field_id UUID NOT NULL REFERENCES fields(id),
  suggested_product_id UUID NOT NULL REFERENCES products(id),
  reason TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'SUGGESTED' CHECK (status IN ('SUGGESTED', 'CONVERTED', 'DECLINED', 'EXPIRED')),
  converted_request_id UUID REFERENCES booking_requests(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 13. Billing, Immutable Bills, Append-only Payments & Ledger
CREATE TABLE IF NOT EXISTS bills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_number TEXT NOT NULL UNIQUE,
  farmer_id UUID NOT NULL REFERENCES farmers(id),
  job_id UUID UNIQUE REFERENCES jobs(id),
  tool_rental_id UUID UNIQUE REFERENCES tool_rentals(id),
  kind TEXT NOT NULL DEFAULT 'JOB' CHECK (kind IN ('JOB', 'TOOL_SETTLEMENT', 'ADJUSTMENT')),
  related_bill_id UUID REFERENCES bills(id),
  lines JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal_paise BIGINT NOT NULL,
  tax_rate_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
  tax_paise BIGINT NOT NULL DEFAULT 0,
  total_paise BIGINT NOT NULL, -- negative for credit note adjustment
  paid_paise BIGINT NOT NULL DEFAULT 0,
  tax_note TEXT NOT NULL DEFAULT 'No GST applicable: agricultural machinery hire',
  rate_source TEXT NOT NULL DEFAULT 'STANDARD' CHECK (rate_source IN ('STANDARD', 'GROUP', 'MANUAL')),
  evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'ISSUED' CHECK (status IN ('DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'ADJUSTED')),
  due_date DATE NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  issued_by UUID REFERENCES users(id),
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bills_farmer ON bills(farmer_id, issued_at);
CREATE INDEX IF NOT EXISTS idx_bills_status ON bills(status);

-- Trigger to enforce immutability of posted bills (financial figures & lines cannot be modified; only paid_paise & status updates allowed)
CREATE OR REPLACE FUNCTION prevent_bill_mutation() RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status <> 'DRAFT' THEN
    IF NEW.subtotal_paise <> OLD.subtotal_paise
       OR NEW.tax_paise <> OLD.tax_paise
       OR NEW.tax_rate_percent <> OLD.tax_rate_percent
       OR NEW.total_paise <> OLD.total_paise
       OR NEW.lines::text <> OLD.lines::text
       OR NEW.farmer_id <> OLD.farmer_id
       OR NEW.bill_number <> OLD.bill_number THEN
      RAISE EXCEPTION 'Posted bill % is immutable; create a credit note/adjustment instead', OLD.bill_number
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_bill_mutation ON bills;
CREATE TRIGGER trg_prevent_bill_mutation
BEFORE UPDATE ON bills
FOR EACH ROW EXECUTE FUNCTION prevent_bill_mutation();

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES farmers(id),
  bill_id UUID REFERENCES bills(id),
  entry_type TEXT NOT NULL DEFAULT 'PAYMENT' CHECK (entry_type IN ('PAYMENT', 'REVERSAL')),
  reverses_payment_id UUID UNIQUE REFERENCES payments(id),
  mode TEXT NOT NULL CHECK (mode IN ('CASH', 'UPI', 'BANK_TRANSFER', 'CREDIT', 'DEPOSIT_REFUND', 'ADJUSTMENT')),
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0), -- direction controlled by entry_type
  reference TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  recorded_by UUID REFERENCES users(id),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payments_farmer ON payments(farmer_id, paid_at);
CREATE INDEX IF NOT EXISTS idx_payments_bill ON payments(bill_id);

-- Append-only Ledger (single source of truth for dues, aging, village rollups, reconciliation)
CREATE TABLE IF NOT EXISTS ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES farmers(id),
  bill_id UUID REFERENCES bills(id),
  payment_id UUID REFERENCES payments(id),
  entry_kind TEXT NOT NULL CHECK (entry_kind IN ('BILL', 'ADJUSTMENT', 'PAYMENT', 'REVERSAL')),
  debit_paise BIGINT NOT NULL DEFAULT 0 CHECK (debit_paise >= 0),
  credit_paise BIGINT NOT NULL DEFAULT 0 CHECK (credit_paise >= 0),
  description TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ledger_farmer ON ledger_entries(farmer_id, occurred_at);

CREATE TABLE IF NOT EXISTS promise_to_pay (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES farmers(id),
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  promised_date DATE NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'FULFILLED', 'BROKEN', 'CANCELLED')),
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 14. Owner Finance Trackers (Subsidy & Loan EMI)
CREATE TABLE IF NOT EXISTS subsidies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  machine_id UUID NOT NULL REFERENCES machines(id),
  percent NUMERIC(5, 2) NOT NULL DEFAULT 40,
  claim_stage TEXT NOT NULL CHECK (claim_stage IN ('DOCUMENTS_PENDING', 'SUBMITTED', 'INSPECTED', 'APPROVED', 'DISBURSED')),
  claimed_amount_paise BIGINT NOT NULL,
  received_amount_paise BIGINT NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS loan_emis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  machine_id UUID NOT NULL REFERENCES machines(id),
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  due_date DATE NOT NULL,
  paid BOOLEAN NOT NULL DEFAULT false,
  paid_at TIMESTAMPTZ,
  lender TEXT NOT NULL DEFAULT 'SBI Agri Finance'
);

-- 15. Notifications, Idempotency Keys, Audit Log
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_phone TEXT NOT NULL DEFAULT '',
  recipient_role TEXT NOT NULL DEFAULT 'FARMER',
  channel TEXT NOT NULL CHECK (channel IN ('SMS', 'WHATSAPP', 'IN_APP', 'PUSH')),
  template TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'hi',
  body TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'SENT' CHECK (status IN ('QUEUED', 'SENT', 'FAILED')),
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  key TEXT PRIMARY KEY,
  endpoint TEXT NOT NULL,
  response_status INT NOT NULL,
  response_body JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  old_value JSONB,
  new_value JSONB,
  by_user UUID REFERENCES users(id),
  by_user_name TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_log(entity, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at DESC);
