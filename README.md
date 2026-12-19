# Dharti Agri Rentals — Agri Equipment Rental Management System

A full-stack hackathon implementation of [Dharti_Agri_Rentals_Project_Spec.md](./Dharti_Agri_Rentals_Project_Spec.md) built with **Go (`chi/v5` + `pgx/v5`) + PostgreSQL 16 (`btree_gist`) + React + Vite + Tailwind CSS v4**.

## Key Guarantees Enforced in Code & Database

- **Never Double-Book (BR-S-1, BR-S-5, T1–T5):** PostgreSQL `EXCLUDE USING gist (resource_type WITH =, resource_id WITH =, time_range WITH &&)` on `reservations` prevents overlapping bookings on any machine, implement, or operator — even under concurrent requests. Assignments commit the full resource bundle inside one ACID transaction; on violation (`23P01`), everything rolls back and the API returns `409 CONFLICT` with suggested alternatives.
- **Fair, Auditable Queue (BR-Q-1..BR-Q-4, T6):** Deterministic ordering (`priority_override` → `sow_by` urgency bucket → `requested_at` FIFO → group block). Priority overrides require a mandatory reason, append to `queue_events` and `audit_log`, and show an orange flag on the queue.
- **Canonical Acres (BR-M-1, BR-M-2, T7):** Configurable per-district bigha factor in `app_config` (`Indore = 0.625`). Original input value, unit, and factor used are preserved alongside `area_acres`.
- **Evidence-Based Billing & 0% GST (BR-B-1..BR-B-6, T8–T10, T15):** End meter `<` start meter is rejected; bills generate only from `CONFIRMED` or `RESOLVED` jobs using confirmed acres/hours, group rate cards when active, and **0% GST** (`"No GST applicable: agricultural machinery hire"`). A PostgreSQL trigger (`trg_prevent_bill_mutation`) makes posted bills immutable — adjustments create linked credit notes.
- **Small Tools Rental & Settlement (BR-T-1..BR-T-4, T11):** ₹300/day + ₹1,000 refundable deposit, separate late-day fee, damage deductions, settlement statement, and automatic extra-due billing when deductions exceed the deposit.
- **Maintenance, Breakdown & Seasonal Follow-up (BR-V-1..BR-V-3, BR-F-1, T13, T14):** Engine-hour tracking triggers service alerts; reporting a breakdown marks the machine `BROKEN`, flips future reservations to `AT_RISK`, and sends mechanic + farmer alerts; confirming a Combine Harvester job auto-creates a Straw Reaper follow-up suggestion.
- **Single-Source Ledger Reconciliation (§19.3, T12):** Append-only `ledger_entries` reconciled against `SUM(bills) - SUM(payments)` for every farmer via `/api/reports/reconcile`.

## Quick Start

### 1. Start PostgreSQL
```powershell
docker compose up -d
```

### 2. Run the Go Backend (auto-migrates & seeds demo data)
```powershell
cd backend
go run ./cmd/server
```
API listens on `http://localhost:8080`.

### 3. Run the React Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

## Demo Credentials (all passwords: `dharti123`)

| Role | Email | Focus |
|---|---|---|
| Owner | `owner@dharti.agri` | Dashboard, Fleet P&L, Reconciliation, Overrides, Admin |
| Manager | `manager@dharti.agri` | Intake, Fair Queue, Schedule Board, Farmers, Billing, Small Tools |
| Operator | `op1@dharti.agri` | Mobile-first Hindi/English field job screen, meters, photo, confirm/dispute |
| Mechanic | `mechanic@dharti.agri` | Breakdowns, engine-hour service alerts, spare parts |

## Running Automated Tests (T1–T15 + Reconciliation)

With PostgreSQL running:
```powershell
cd backend
go test -v ./internal/httpapi/...
```
Tests run against an isolated `dharti_test` database created automatically so the live demo database stays untouched.
