-- 002_hardening.sql: Addresses Claude audit findings C1, C3, C8, C9, C14

-- C9: Concurrency-safe PostgreSQL sequences for bill numbering (no COUNT(*)+1 race)
CREATE SEQUENCE IF NOT EXISTS bill_seq_dar START WITH 1000;
CREATE SEQUENCE IF NOT EXISTS bill_seq_cn  START WITH 1000;
CREATE SEQUENCE IF NOT EXISTS bill_seq_tl  START WITH 1000;

-- C1: OTP and signed-link farmer confirmation evidence columns
ALTER TABLE job_measurements
  ADD COLUMN IF NOT EXISTS confirm_otp TEXT,
  ADD COLUMN IF NOT EXISTS confirm_otp_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS confirm_token_used BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS confirmed_by_role TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS override_reason TEXT NOT NULL DEFAULT '';

-- C15: Review state on flagged meter readings
ALTER TABLE meter_readings
  ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

-- F11: Append-only protection trigger on ledger_entries and audit_log (no UPDATE/DELETE)
CREATE OR REPLACE FUNCTION prevent_append_only_mutation() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION '% table is append-only; % is not allowed', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'check_violation';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_ledger_append_only ON ledger_entries;
CREATE TRIGGER trg_ledger_append_only
BEFORE UPDATE OR DELETE ON ledger_entries
FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();

DROP TRIGGER IF EXISTS trg_audit_append_only ON audit_log;
CREATE TRIGGER trg_audit_append_only
BEFORE UPDATE OR DELETE ON audit_log
FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();

DROP TRIGGER IF EXISTS trg_payments_append_only ON payments;
CREATE TRIGGER trg_payments_append_only
BEFORE UPDATE OR DELETE ON payments
FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();
