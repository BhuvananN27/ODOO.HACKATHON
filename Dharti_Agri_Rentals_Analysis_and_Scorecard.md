# Dharti Agri Rentals — Project Analysis, Scorecard and Improvement Plan

> Review of `dharti-agri-rentals.zip` against `Dharti_Agri_Rentals_Project_Spec.md`.
> Written as a mentor review: what is strong, what will hurt you, and what to do next. Fixes are described as **hints and approaches**, not pasted code, so you can build them yourselves.

---

## 0. TL;DR

| | |
|---|---|
| **Overall score (as submitted)** | **62 / 100** |
| **Projected after the 8-hour fix plan** | **≈ 73 / 100** |
| **Projected after the 16-hour plan** | **≈ 78 / 100** (≈ 84 with the top features) |
| **Verdict** | Very strong foundation and unusually deep for a one-day build. The *hard* promises (no double-booking, immutable bills, acres as canonical unit, audited queue overrides) are really enforced in the database. But several *trust* claims in the demo story are **not actually true in the code yet**, and access control is mostly missing. |

**The five things to fix first**

1. **"Farmer confirms" is a button the operator taps.** The central anti-dispute story is self-attested (C1).
2. **A job can be confirmed before it is ended, producing a ₹0 bill marked `BILLED`** (C2).
3. **Breakdown during a started job locks the job** so it can never be ended or billed, which is exactly the "harvester stops mid-field" scene (C3).
4. **Most routes have no role or ownership check.** An operator login can read the owner dashboard, pay rates, the audit log, and confirm or bill any job (C4, C6).
5. **"Signed" farmer links work without the token**, and `/uploads/` lists every file (C5).

**What not to claim in the demo yet:** see [§7 Claims vs reality](#7-claims-vs-reality).

---

## 1. What I reviewed, and how

| Item | Detail |
|---|---|
| Archive | 59 files: Go backend, React frontend, SQL migration, docker-compose, README, copy of the spec |
| Size | Backend **7,236** lines of Go; **627** lines of SQL (**41** tables); **~78** routes; frontend **3,283** lines of TS/TSX |
| Stack | Go (`chi`, `pgx`) + PostgreSQL 16 (`btree_gist`) + React 18 + Vite 6 + Tailwind 4 |

**Verification status (be honest with yourselves about this):**

| Check | Result |
|---|---|
| Read all backend services, handlers, schema, seed, tests | ✅ Done (static review) |
| Frontend `npm install` + `npm run build` (strict TypeScript) | ✅ Passes cleanly |
| Read key frontend pages (operator, schedule, intake, farmers, dashboard, login) | ✅ Done |
| Run the Go backend or the Go test suite | ❌ **Not run.** Go and PostgreSQL are not available in my sandbox |
| Concluding "T1–T15 pass" | ❌ I can't confirm it. Run `go vet ./... && go test ./...` yourselves before demo |

Every finding below cites a file or function you can open and verify. Where I describe behaviour, I traced it through the code rather than running it.

---

## 2. What you built (snapshot)

```
React (Vite) ──HTTP/JSON──▶ chi router ──▶ handlers_{core,intake,ops,finance}.go
                                              │
                                              ▼
                       service/{scheduler,queue,jobs,billing,tools,fleet,reports,...}.go
                                              │
                                              ▼
                       domain/rules.go (pure rules)   PostgreSQL 16
                                                      ├─ EXCLUDE USING gist (no overlap)
                                                      ├─ trigger: posted bills immutable
                                                      └─ partial unique index: one active tool rental
```

- **Layering is good:** `domain` (pure rules) → `service` (transactions) → `httpapi` (transport).
- **Migrations embedded**, idempotent seed, config in `app_config`, request IDs, consistent error codes.
- **Roles:** Owner, Manager, Operator, Mechanic with a role-aware quick-login screen.
- **UI:** Intake inbox, fair queue, schedule board with conflict alternatives, farmers/fields, billing, fleet, tools, operator mobile screen, admin/audit, public bill page, dashboard with CSV/print.

---

## 3. Scorecard

### 3.1 Dimension scores

| Dimension | Weight | Score | Why |
|---|---:|---:|---|
| Spec coverage | 25 | **19.0** | All 8 P0 capabilities exist; 4 of 10 P1 are complete and 6 partial; P2 is mostly missing or read-only |
| Rule correctness and data integrity | 25 | **16.0** | Excellent DB-level guarantees, undermined by state-machine holes (confirm before end, AT_RISK on started job, payment reversal, no cancel path) |
| Security and access control | 15 | **5.0** | bcrypt and JWT are fine, but most routes lack role/ownership checks; public-link token optional; directory listing; demo defaults |
| Architecture and code quality | 10 | **6.5** | Clean layers and good naming; offset by 989-line handler files, duplicated logic, string-prefix errors, many swallowed errors (`_ =`), an N+1 query hot spot |
| Testing | 10 | **6.0** | 15 integration tests including a real concurrency test; but one monolithic ordered test, no RBAC/negative tests, no domain unit tests, no frontend tests |
| UX and demo readiness | 10 | **7.0** | Polished, bilingual operator screen, camera capture, CSV/print; state-based navigation, no offline/PWA, fabricated values in operator actions |
| Operability / DevEx | 5 | **3.0** | docker-compose for Postgres only; README paths don't match the zip layout; no backend container, CI or `.gitignore` |
| **Total** | **100** | **62.5** | |

> **Reading the number:** 62 is "very good hackathon build with real engineering depth, not yet trustworthy." Judges who probe the *trust* claims (farmer confirmation, signed links, utilization) will find the gaps. Judges who only click the happy path will be impressed.

### 3.2 Projected score as you fix things (estimates)

| After | Cumulative effort | Main gains | Projected |
|---|---:|---|---:|
| Tier 0, quick wins (C6, C2, C9, C17) | ≈ 2 h | integrity +2, security +1, ops +0.5 | **≈ 66** |
| Tier 1, trust and security (+ C4, C5, C7, C10) | ≈ 8 h | security +5, integrity +1.5, UX +0.5 | **≈ 73** |
| Tier 2, core promises (+ C1, C3, C11) | ≈ 16 h | integrity +2.5, coverage +2, UX +0.5, code +0.5 | **≈ 78** |
| Tier 3, features (F1 group booking, F2 rain reschedule, F4 background worker, F6 PWA) | ≈ 26 h | coverage +2, UX +1 | **≈ 84** |

These are estimates for someone who already knows the code. They are directional, not guarantees.

---

## 4. Spec coverage matrix

Legend: ✅ done · ⚠️ partial · ❌ missing.

| Module | Status | What exists | Gaps |
|---|:---:|---|---|
| **A. Farmers / fields / groups** | ✅ | Acres canonical; original value, unit and bigha factor retained; returning-farmer lookup; groups with leader and members | No phone normalisation or duplicate detection (FR-A-7); groups can't be assigned a rate card via the API (seed only); field edits overwrite area with no history |
| **B. Intake** | ✅ | Inbox with 6 channels; callback, convert, close (never deleted); aging highlight; Hindi "request received" | Convert isn't idempotent; no voice recording or webhook (attachment URL only); **group request (FR-B-7) has a table but no API** |
| **C. Scheduling** | ⚠️ | Board, suggestions, atomic bundle assign, DB overlap constraint, 409 with alternatives, reschedule with reason | Travel time not reserved on commit; shift hours skipped on manual assign; no type matching; **no rain bulk reschedule (FR-C-9)**; **no leave API (FR-C-10)** |
| **D. Fair queue** | ✅ | Deterministic order, mandatory override reason, flag, override report, public queue position | `PATCH /requests/{id}` bypasses the queue audit; group blocks only a tiebreak; `sow_by` is self-reported |
| **E. Job execution** | ⚠️ | Start/end meters, area, photo, events, diesel, breakdown, dispute, resolve | **Confirmation is operator-attested**; no ownership check; fabricated dispute/stuck values; no offline (FR-E-10) |
| **F. Small tools** | ✅ | Checkout with `FOR UPDATE` and partial unique index, settlement arithmetic, damage and late fee, extra-dues bill | Deposit and rental never reach ledger/revenue; client-supplied return time; no `OVERDUE`/`ESCALATED` transitions; no waitlist (FR-F-8) |
| **G. Maintenance** | ⚠️ | Engine-hour log, service log, breakdown → BROKEN + AT_RISK, mechanic alert | Alert threshold drifts; flagged readings skipped; started-job breakdown bug; no reassign proposals; spares read-only; papers have no expiry reminders |
| **H. Billing / ledger** | ⚠️ | Evidence-based bills, 0% GST note, group rate, immutable bills, credit notes, append-only payments with reversal, aging, promise-to-pay, manual reminders | No allocation table → reversal bug; bill-number race; zero-quantity bills possible; reminders are a manual button; payroll is an estimate only |
| **I. Seasonal follow-up** | ✅ | Combine → straw reaper suggestion, convert to booking, conversion counts | Expiry never applied; campaign lists (FR-I-4) missing |
| **J. Dashboard** | ⚠️ | KPIs, per-machine P&L, receivables by village, product mix, EMI/subsidy panels, CSV and print | **Utilization is estimated, not measured**; costs omit EMI/breakdown; errors swallowed; no share link |
| **K. Admin** | ⚠️ | Config editor, audit viewer, role-based login | **No master-data CRUD** (machines, operators, villages, leaves, rate cards); RBAC mostly absent |

**Priority totals:** P0 8/8 present (quality varies) · P1 4 complete / 6 partial · P2 0 complete / 3 partial / 3 missing.

---

## 5. What is genuinely strong (lead with these)

1. **No double-booking is enforced by the database**, not the UI: a Postgres exclusion constraint on `(resource_type, resource_id, time_range)` plus an atomic bundle commit that rolls back everything on violation (`scheduler.go: AssignJob`). Your concurrency test (T4) is exactly the right proof.
2. **Immutable financial records:** a trigger blocks edits to posted bills, and corrections go through credit notes; payments are append-only with reversal entries.
3. **Billing from evidence:** bill quantity comes from confirmed or resolved acres, or meter-minus-non-billable hours, never from the farmer's unconfirmed claim (BR-M-3).
4. **Acres as the canonical unit** with the original input, the unit and the factor used all retained, so a disputed "12 bigha vs 3 acres" can be traced.
5. **Auditable fairness:** override requires a reason, writes both `queue_events` and `audit_log`, and shows on the queue and an owner report.
6. **Tool settlement is a clear statement**, not a single number, and checkout is concurrency-safe (`FOR UPDATE` and a partial unique index).
7. **Operator UX:** big targets, Hindi/English labels, camera capture, meter and area entry.
8. **Engineering hygiene:** strict TypeScript compiles clean, embedded migrations, idempotent seed, config over code, consistent error shape.

---

## 6. Findings

Severity: 🔴 Critical (breaks a core promise) · 🟠 High · 🟡 Medium · ⚪ Low.
Each finding has an ID that matches the fix list in [§8](#8-scored-improvement-backlog).

### 🔴 C1. Farmer confirmation is attested by the operator

- **Evidence:** `OperatorPage.tsx` "Farmer Confirm" button posts `/api/jobs/{id}/confirm` with method `FARMER_TAP`. `handleConfirmJob` has no role or identity check. `service.ConfirmJob` marks the measurement `CONFIRMED`.
- **Why it matters:** The whole dispute story rests on "the farmer confirmed acres, hours and amount on screen." Today the operator can confirm his own numbers; the farmer never sees them.
- **Hint:** Ask who should hold the proof. You already have the signed-link pattern (`FARMER_LINK` token). Think about (a) an OTP sent to the farmer's phone and typed on the operator's phone, or (b) a link on the farmer's phone showing acres, hours and amount with Confirm/Dispute. Store the method and a timestamp as evidence, and provide a manager override that requires a reason.

### 🔴 C2. A job can be confirmed before it is ended, giving a ₹0 bill

- **Evidence:** `ConfirmJob` accepts status `STARTED`. A started job has no `job_measurements` row, so the update touches zero rows without error and the job becomes `CONFIRMED`. `GenerateBillForJob` then computes quantity 0, inserts a ₹0 bill and sets the job `BILLED`. `EndJob` also accepts area 0 and no photo.
- **Why it matters:** Silent revenue loss and a "billed" job with no evidence.
- **Hint:** Write the allowed transitions as a table (from → to, who may do it). Reject confirm unless the job is `ENDED` and a measurement exists. Add a minimum-quantity guard in billing. Require area > 0 and the end photo, as the spec says.

### 🔴 C3. Breakdown during a started job makes it impossible to end or bill

- **Evidence:** `fleet.go: ReportBreakdown` selects jobs in `PLANNED/DISPATCHED/STARTED/PAUSED` and sets them `AT_RISK`. `StartJob` accepts only `PLANNED/DISPATCHED/PAUSED`; `EndJob` accepts only `STARTED/PAUSED`. The operator's own breakdown report therefore traps the job. The operator and implement reservations also stay active, and there is no reassign endpoint or use of `REASSIGNED`.
- **Why it matters:** This is the harvester-snaps-a-belt scene in the brief.
- **Hint:** Treat the **current** job (pause, bill partial work) differently from **future** jobs (at risk). Build one "reassign" action that releases and re-books the bundle atomically (you already have the pattern in `RescheduleJob`) and notifies waiting farmers in queue order.

### 🔴 C4. Authorization is mostly missing

- **Evidence (`server.go`):** only 7 routes have `RequireRoles`. Open to any logged-in role, including operator and mechanic: `POST /farmers`, `/requests`, `PATCH /requests/{id}`, `/jobs/{id}/start|end|events|confirm|dispute|bill`, `PATCH /machines/{id}/status`, diesel, service, tool checkout and **check-in**, `/promises`, `/reminders/send`, all `/reports/*`, `/audit`, `/users`, `GET /config`, and `/meta` (which returns every operator's pay rate and phone). `PATCH /config` is open to managers, so a manager can change the tax rate or late-fee rate. Nothing checks that an operator is assigned to the job they start, end or confirm. The frontend hides pages by role, but the API doesn't enforce it.
- **Hint:** Start from a one-page permission matrix (role × action), reusing §4 of the spec. Enforce it in router groups. Add one "is this my job?" helper for operator routes. Decide what a deactivated user's old token should do (the middleware ignores `active`).

### 🟠 C5. Public links and uploads

- **Evidence:** `handlePublicBill` only verifies the token `if tok != ""`, so omitting `?token=` returns the bill. `handlePublicQueue` has no token at all. `/uploads/` uses `http.FileServer`, which serves a **directory listing** of every photo and voice note; filenames are timestamp-based and the type check is extension-only.
- **Hint:** A "signed" link must fail closed. Decide the scope and expiry of each link. Serve uploads behind auth or with unguessable names, and disable listing.

### 🟠 C6. `GET /operators/me/jobs` fails open

- **Evidence:** `handleMyJobs` leaves `opID` empty for non-operators (and for operators without an `operators` row), and the query uses `($1 = '' OR operator_id = $1)`, which returns **all** jobs with farmer phone numbers.
- **Hint:** Fail closed: no operator identity means an empty list or a 403.

### 🟠 C7. `PATCH /requests/{id}` bypasses the auditable queue

- **Evidence:** `handleUpdateRequest` sets any status from any role, with no transition check and no audit. A request can be hidden by setting `CANCELLED`, or re-queued while it already has a job.
- **Hint:** Reuse the state-machine table from C2 and audit every change. Treat cancel as its own action (C14).

### 🟠 C8. Payment allocation and reversal can diverge from the ledger

- **Evidence:** `RecordPayment` allocates to the named bill and then oldest-first across other bills, but stores no allocation. `ReversePayment` only reduces the bill in `payments.bill_id`. Reversing a payment that spread over several bills leaves those bills `PAID` while the ledger shows money due. Credit notes don't reduce the original bill's balance, so receivables-by-village (bills-based) differs from the dashboard "outstanding" KPI (ledger-based). The `/reports/reconcile` check compares only ledger with bills minus payments, so it can't catch this.
- **Hint:** Think about a `payment_allocations` table as the single source for "how much of this payment went to which bill," and derive paid/balance from it. Make credit notes allocate too.

### 🟡 C9. Bill numbers can collide

- **Evidence:** `NextBillNumber` uses `COUNT(*)+1`. Two concurrent bills get the same number and one fails with a raw database error. Credit-note and tool bills share the count, causing gaps.
- **Hint:** Let the database hand out numbers (a sequence per series), and map unique violations to a friendly error.

### 🟠 C10. The operator UI writes invented data

- **Evidence (`OperatorPage.tsx`):**
  - Dispute sends a fixed reason and `farmer_claimed_acres = max(1, recorded − 1)`.
  - "Stuck" always logs **30 minutes, non-billable**; each tap stacks another deduction.
  - Diesel cost is fixed at ₹95/L in both the UI and the API.
  - Confirm and dispute calls have no error handling.
- **Why it matters:** Your evidence trail contains numbers nobody measured, and your revenue is reduced by taps.
- **Hint:** Ask the operator for the real duration or claimed value, with sensible bounds; require a note or photo for non-billable time; record who approved it (BR-M-5).

### 🟠 C11. Dashboard numbers are partly invented

- **Evidence (`reports.go`):**
  - **Utilization** = jobs × 3.5 h ÷ hard-coded 240/60/10 available hours, so "idle machine" flags aren't measured.
  - "Season" is the last 180 days.
  - Running cost excludes EMIs, breakdown repair cost (`breakdowns.cost_paise` is unused), spares and insurance, so "net per machine" looks better than it is. Income is accrual, costs are cash.
  - Diesel "efficiency" is litres per *planned job*, with a hard-coded 35 L threshold.
  - Tool revenue (rental, late fees) never appears (C12).
  - Every query ignores its error (`_ =`), so a failed query silently shows 0.
  - Each report endpoint rebuilds the whole dashboard.
  - "Today" uses UTC midnight, which is 05:30 IST.
- **Hint:** Measure utilization from recorded meter hours against shift hours. Include every cost you actually have. Return an error instead of a silent zero.

### 🟡 C12. Tool deposit and rental accounting

- **Evidence:** `CheckoutTool`/`CheckinTool` never write a payment or ledger entry for the ₹1,000 deposit, the base rental or the refund (`DEPOSIT_REFUND` mode is never used). A bill exists only when charges exceed the deposit. So base rental and late-fee income are invisible to revenue, and cash collected misses deposits. `handleCheckinTool` accepts `in_at` from the client, so anyone can **backdate a return to avoid late fees**. `OVERDUE`/`ESCALATED` are never written (only computed on read), and the `TOOL_OVERDUE` template is unused.
- **Hint:** Decide what the deposit is (a liability) and what income is. Take the return time from the server unless a manager overrides with a reason.

### 🟠 C13. Scheduler gaps

- **Evidence (`scheduler.go`):**
  - The reservation covers `planned_start..planned_end` only; travel (BR-S-2) is considered in suggestions but **not enforced** at commit, and only for the machine, not the operator.
  - Manual assign skips the shift-hours check (BR-S-4).
  - No check that the machine/implement type matches the product.
  - Nothing prevents two active jobs for one request.
  - `RescheduleJob` doesn't check the job's status, the operator's leave or shift, or the implement's status.
  - Planned start in the past is accepted.
- **Hint:** List every rule in §7.1 of the spec and check each is enforced on the *commit* path, not only in the suggestion path.

### 🟡 C14. No cancel / no-show flow

- **Evidence:** No code ever sets a job to `CANCELLED`. Cancelling a request leaves its reservations `ACTIVE`, so the machine and operator stay blocked forever.
- **Hint:** One cancel action that releases the reservations, updates the request and notifies the farmer, with an optional no-show reason.

### 🟡 C15. Maintenance details

- **Evidence:** The soft threshold is `0.9 × next_service_hours` (an absolute number), so as the machine ages the alert fires earlier and earlier relative to the last service. Flagged meter readings skip the engine-hour update with no review queue, so hours are silently under-counted. `LogService` trusts the mechanic's typed hours without comparing them to the counter; `parts_used` is free text and doesn't reduce spare stock. The **mechanic's phone (9826000004) is hard-coded** in two places.
- **Hint:** Base the threshold on last service plus a fraction of the interval. Give flagged readings a review state. Look the mechanic up from users.

### 🟡 C16. No idempotency on POSTs

- **Evidence:** CORS allows an `Idempotency-Key` header and a table exists, but nothing uses it. A double-tap on a payment creates two payments.
- **Hint:** One small middleware for the write endpoints that matter (payments, start, end, checkout).

### ⚪ C17. Unsafe defaults

- **Evidence:** `AUTO_SEED` defaults to true and seeds users with the known password `dharti123`; JWT secret has a default in code and in `.env.example`; CORS falls back to `*`; the login page pre-fills owner credentials; no login rate limiting; a 500 response returns the raw error text; duplicate-farmer errors return `err.Error()`.
- **Hint:** Make production fail to start on a default secret. Keep demo conveniences behind a flag.

### 🟡 C18. N+1 query hot spot

- **Evidence:** `SuggestSlots` calls `villageTravelMinutes` (a database query) inside nested loops over machines × implements × operators × up to 48 time steps. Each 409 conflict runs up to three of these suggestion searches.
- **Hint:** Load the distance matrix once per request into a map. Your spec promised under 3 s, so measure it.

### Other observations

- **Notifications are database rows marked `SENT`.** No provider, no delivery state. Fine as a mock, but label it that way (the `QUEUED`/`FAILED` states exist and are unused).
- **Group rate** takes the cheapest rate across a farmer's groups and is checked on the *billing* date, not the job date.
- `tax_note` always says "No GST applicable" even if someone sets a non-zero GST rate.
- **Field area updates overwrite history** with no audit; area is the root of your disputes.
- **Phone numbers aren't normalised** (`+91`, spaces), so duplicates slip through.
- **Inbox convert** doesn't check the item's status or that the field belongs to the farmer.
- **Queue:** `sow_by` is farmer-supplied, so it can be gamed; requests with no `sow_by` always rank last; override priority is unbounded; the minimum reason length is 3 characters; `queue_events` inserts happen outside the transaction and ignore errors.
- **Config PATCH** accepts any key and value with no validation and logs only the new value. Two seeded keys are never read (`tool_default_deposit_paise`, `reminder_cadence_days`).
- **Append-only isn't enforced** on `ledger_entries`, `payments`, `audit_log`; only bills have a trigger.
- **No background worker:** reminders, overdue tools, follow-up expiry and service alerts all depend on someone clicking.
- **Frontend:** state-based navigation (no URLs or back button except the farmer bill page), token in `localStorage`, no global 401 handling, no manifest or service worker despite "PWA" in the spec, no tests.
- **Seed** swallows errors and never retries if it fails halfway (it skips once any village exists).
- **Repo hygiene:** README says `cd frontend`, but `package.json` and `src/` are at the root; no `.gitignore`; spec file copied into the repo; empty `backend/uploads`.
- **Assumption to verify:** the Indore bigha factor `0.625` is presented as fact. The brief says bigha varies by district, so confirm the local value with real data before you show it as authoritative.

---

## 7. Claims vs reality

| Where the claim appears | Claim | Reality today | Say instead (until fixed) |
|---|---|---|---|
| README / UI | "Signed farmer links" | Token is optional on the bill link; queue link has none | "Bill link is shareable" (then fix C5) |
| Operator screen | "Farmer confirms" | Operator taps the button | "Operator records; farmer confirmation is the next step" (then fix C1) |
| Dashboard | "Utilization / idle machines" | Estimated from job count with fixed hours | "Indicative utilization" (then fix C11) |
| README | "T1–T15 pass" | Not verified by me; tests cover happy paths | Run them and show the output |
| README | "Never double-book" | True for planned windows; travel isn't reserved at commit | "No overlapping bookings" (accurate) |
| Notifications | "Sent" | Rows in a table | "Message log (mock gateway)" |
| README | "Reconciliation" | Checks ledger vs bills minus payments, not allocations | "Ledger consistency check" |
| Spec | "Offline-first operator app" | No manifest, service worker or queue | Leave it out of the pitch |

---

## 8. Scored improvement backlog

**How scores work:** *Impact* (1–5, how much it improves correctness, trust or security) and *Demo value* (1–5, how visible it is to a judge). *Effort* is an estimate in hours for someone who knows the code. **Value per hour = (Impact × 3 + Demo × 2) ÷ Effort.**

> Two exceptions to the ranking: **C1** and **C4** score lower per hour because they take longer, but I would do them regardless because they protect your core claims and your users' data.

### 8.1 Fixes (C-series)

| ID | Change | Impact | Demo | Effort (h) | Value/h |
|---|---|:---:|:---:|:---:|---:|
| C6 | Fix fail-open operator jobs list | 4 | 2 | 0.25 | 64.0 |
| C2 | State guards; refuse zero-quantity bills; require area and end photo | 5 | 3 | 0.75 | 28.0 |
| C9 | Bill numbers from a database sequence | 3 | 1 | 0.5 | 22.0 |
| C17 | Safe defaults (seed off, refuse default secret, no prefilled creds) | 3 | 1 | 0.5 | 22.0 |
| C5 | Require token on public links; remove upload listing | 4 | 2 | 0.75 | 21.3 |
| C7 | Close the request-status bypass | 4 | 3 | 1.0 | 18.0 |
| C10 | Remove fabricated values in the operator UI | 4 | 4 | 1.5 | 13.3 |
| C11 | Measured utilization, full costs, no silent zeros | 4 | 5 | 2.0 | 11.0 |
| C3 | Breakdown mid-job plus reassign flow | 5 | 5 | 2.5 | 10.0 |
| C14 | Cancel / no-show that releases reservations | 3 | 3 | 1.5 | 10.0 |
| C18 | Preload the distance matrix | 3 | 3 | 1.5 | 10.0 |
| C15 | Service threshold, flagged-meter review, mechanic lookup | 3 | 2 | 1.5 | 8.7 |
| C1 | Real farmer confirmation (OTP or link) | 5 | 5 | 3.0 | 8.3 |
| C13 | Scheduler rules enforced on commit | 4 | 4 | 2.5 | 8.0 |
| C12 | Tool deposit and rental accounting; server-side return time | 4 | 3 | 2.5 | 7.2 |
| C16 | Idempotency keys on key POSTs | 3 | 2 | 2.0 | 6.5 |
| C4 | Role and ownership checks everywhere | 5 | 2 | 3.0 | 6.3 |
| C8 | Payment allocation table and correct reversal | 4 | 2 | 3.0 | 5.3 |

### 8.2 Features worth adding (F-series)

| ID | Feature | Impact | Demo | Effort (h) | Value/h |
|---|---|:---:|:---:|:---:|---:|
| F11 | Append-only triggers on ledger, payments, audit | 3 | 3 | 1.0 | 15.0 |
| F7 | Dispute evidence view (photos, meters, geo side by side) | 3 | 5 | 1.5 | 12.7 |
| F16 | Backend Dockerfile, one-command start, README fix | 2 | 3 | 1.0 | 12.0 |
| F1 | **Group (sarpanch) bulk booking**: one request becomes N bookings | 4 | 5 | 2.0 | 11.0 |
| F2 | **Rain-day bulk reschedule** with farmer notices | 4 | 5 | 2.0 | 11.0 |
| F5 | Operator payroll summary and export | 3 | 3 | 1.5 | 10.0 |
| F8 | Geofence check: start/end must be near the field pin | 4 | 4 | 2.0 | 10.0 |
| F10 | Diesel litres-per-hour anomaly using meter hours | 3 | 3 | 1.5 | 10.0 |
| F4 | Background worker: reminders cadence, tool overdue/escalation, follow-up expiry, service alerts | 4 | 3 | 2.0 | 9.0 |
| F9 | Farmer queue ETA page | 3 | 4 | 2.0 | 8.5 |
| F13 | Spare parts linked to service, plus pre-season stocking list | 3 | 4 | 2.0 | 8.5 |
| F14 | URL router, global 401 handling, error boundaries | 2 | 3 | 1.5 | 8.0 |
| F12 | Subsidy and EMI management, cash-flow view | 3 | 3 | 2.0 | 7.5 |
| F6 | **PWA manifest, installable, offline queue for operator actions** | 4 | 5 | 4.0 | 5.5 |
| F15 | Domain unit tests, RBAC negative tests, CI | 3 | 2 | 2.5 | 5.2 |
| F3 | Operator leave API and master-data CRUD | 3 | 2 | 3.0 | 4.3 |
| F17 | Real SMS/WhatsApp adapter with delivery status | 3 | 2 | 3.0 | 4.3 |

### 8.3 Feature ideas in a bit more detail (guided, not prescribed)

**Fairness and trust**
- **F1 Group booking:** the table (`group_requests`) and seed data exist, but no API creates one. Think about how one sarpanch request should expand into per-family bookings that stay together in the queue and use the group rate.
- **F9 Queue ETA:** you can already compute a rank; think about estimating a slot from the durations of the jobs ahead, and tell the farmer when it changes.
- **F8 Geofence:** fields have optional lat/lng; a start or end far from the pin should be flagged (not blocked) for review. This makes the photo and meter evidence much harder to fake.

**Field operations**
- **F2 Rain-day reschedule:** mark a date as a rain day; move outdoor jobs to the next feasible slots in queue order, in one transaction per job, and notify each farmer once.
- **F7 Dispute viewer:** put the two meter photos, field photo, recorded vs claimed acres, geo and timeline on one screen so the manager resolves in a minute.
- **F6 PWA/offline:** start with the manifest (cheap, visible) and queue only start/end/diesel actions locally; this is where the idempotency keys (C16) pay off.

**Money**
- **C8 + F11:** one allocation table plus append-only triggers gives you a ledger you can defend.
- **F5 Payroll:** hours from recorded work, with a clear rule for travel and waiting time.
- **F12 EMI and subsidy:** include EMIs in cash-flow, not in per-machine P&L unless you allocate them deliberately.

**Fleet**
- **F4 Worker:** a single ticker goroutine that runs reminder, overdue and expiry jobs is enough for a hackathon.
- **F13 Spares:** link service records to parts so stock decreases and a pre-season list falls out of the data.
- **F10 Diesel:** compare litres against meter hours, not job counts.

**Platform**
- **F3 Master data:** at least leave and operator shifts, since the scheduler depends on them but they can only be seeded today.
- **F14 Router:** deep links matter for sharing and for the back button on a phone.

---

## 9. Time-boxed plan

Estimates are for someone who already knows the code.

| If you have | Do this | Done when |
|---|---|---|
| **≈ 2 h** (Tier 0) | C6, C2, C9, C17 | Operator list is closed; no ₹0 bills; no default secret in production mode; concurrent billing doesn't collide |
| **≈ 8 h** (Tier 1) | + C4, C5, C7, C10 | Permission matrix enforced; public links fail closed; request status can't be edited freely; operator inputs are real |
| **≈ 16 h** (Tier 2) | + C1, C3, C11 | Farmer proof is real; harvester breakdown scene works end to end; dashboard numbers are measured |
| **≈ 26 h** (Tier 3) | + F1, F2, F4, F6 | Sarpanch booking, rain reschedule, background reminders, installable operator app |

**If it is hackathon day and time is short:** do Tier 0 now, then choose **either** C1 **or** C3, because they are the two scenes judges are most likely to test. Pre-script your demo around paths that already work (see §10).

---

## 10. Demo hardening

### 10.1 Paths that currently work (safe to demo)

1. Missed call → inbox → convert for a returning farmer (bigha → acres shown).
2. Fair queue → override attempt with no reason (rejected) → override with reason (flag and audit).
3. Assign a busy tractor → **409 with alternatives**.
4. Operator: start meter → end meter, area and photo → confirm → bill (0% GST note, evidence attached).
5. Tool: checkout → late return with damage → settlement statement.
6. Combine job confirmed → straw reaper suggestion → convert.
7. Owner view: income, payments, receivables by village, override report.

### 10.2 Traps to avoid until fixed

- Don't confirm a job from `STARTED`; always End first (C2).
- Don't report a breakdown on a job that has already started; use a future-job breakdown (C3).
- Don't call the confirmation "farmer-verified" (C1).
- Don't present the utilization figure as measured (C11).
- Don't open `/uploads/` or a bill link in front of a judge who might drop the token (C5).
- Pre-run `GET /api/reports/reconcile` and the Go test suite before you present.

### 10.3 Pitch lines that are true today

- "Overlap is rejected by the **database**, even under concurrent clicks."
- "Posted bills can't be edited; corrections are credit notes."
- "Every bill is built from recorded meters, acres and photos."
- "Queue overrides require a reason and show up in an owner report."

---

## 11. Tests to add (T16 onward)

Keep each test small and independent; the current suite is one long ordered test.

| # | Test | Expected |
|---|---|---|
| T16 | Confirm a job that hasn't ended | Rejected |
| T17 | Generate a bill with quantity 0 | Rejected |
| T18 | Operator ends or confirms another operator's job | 403 |
| T19 | Operator calls `/reports/dashboard`, `/audit`, `/config` | 403 |
| T20 | Public bill without token | 401 |
| T21 | `GET /operators/me/jobs` as manager with no filter / as a farmer user | No cross-operator data |
| T22 | Breakdown during a started job | Job can still be ended and billed for partial work |
| T23 | Cancel a booked job | Reservations released; machine bookable again |
| T24 | Assign a combine to a seed-drill job | Rejected |
| T25 | Manual assign outside operator shift hours | Rejected |
| T26 | Reserve travel: back-to-back jobs in distant villages | Rejected or pushed |
| T27 | Two concurrent bills | Distinct numbers, no 500 |
| T28 | Reverse a payment that spread over 3 bills | All three bills restored and the ledger matches |
| T29 | Tool return with a backdated `in_at` from a non-manager | Ignored or rejected |
| T30 | Duplicate payment POST with the same idempotency key | Single payment |
| T31 | Unit tests for `domain/rules.go` (conversion, billable hours, urgency, settlement edges) | Pass |
| T32 | Dashboard query failure | Error, not silent zeros |

---

## 12. Repo and deployment checklist

- [ ] Fix README paths (`frontend/` vs root `package.json`/`src/`), or move the frontend into `frontend/`.
- [ ] Add `.gitignore` (`node_modules`, `dist`, `.env`, `backend/uploads/*`).
- [ ] Remove the spec copy or move it to `docs/`.
- [ ] Add a backend Dockerfile and a compose service so one command starts everything.
- [ ] Production profile: `AUTO_SEED=false`, strong `JWT_SECRET` (fail on default), restricted `CORS_ORIGIN`.
- [ ] Remove pre-filled credentials from the login page outside demo mode.
- [ ] Add a CI job: `go vet`, `go test`, `npm run build`.
- [ ] Add request logging (the request ID exists but isn't logged) and a rate limit on login.
- [ ] Document the assumptions you made: bigha factor, late-fee rate, who pays for stuck time, service interval.

---

## 13. Questions to think through (mentor prompts)

1. **Proof:** If the operator and the farmer disagree tomorrow, which single piece of evidence would you show a stranger, and who created it?
2. **State machine:** Can you write every allowed job transition on one page, with who may trigger it? What happens in the transitions you didn't list?
3. **Breakdown:** When a harvester stops mid-field, what must be true for the farmer to be billed fairly for partial work, and for the next farmer in line to be told?
4. **Ledger:** Where do you store "which payment paid which bill"? What breaks if you don't?
5. **Utilization:** What is the denominator for "how busy was this machine"? Where does that number come from today?
6. **Fairness:** `sow_by` comes from the farmer. How could that be gamed, and what would you check?
7. **Access:** For each role, what is the *smallest* set of screens and API calls it needs?
8. **Thin slice:** With three hours left, which end-to-end path (request → schedule → job → confirm → bill → dashboard) would you make *fully* trustworthy?

---

## 14. Appendix: how I scored

- **Coverage (25):** P0 items weighted 60%, P1 30%, P2 10%, each credited fully, partially or not at all, based on what I could trace in the code.
- **Correctness and integrity (25):** strength of enforced invariants (DB constraints, triggers, transactions) minus state-machine holes and data-integrity bugs found.
- **Security (15):** authentication quality, role/ownership enforcement, public surface, secrets and defaults.
- **Code quality (10):** layering, duplication, error handling, performance hot spots.
- **Testing (10):** what the tests prove, independence, negative cases, and the fact that I could not execute them.
- **UX and demo (10):** operator usability, localisation, visible polish, how many demo paths are trustworthy.
- **Operability (5):** setup friction, documentation accuracy, deploy readiness.

Projected scores in §3.2 are my estimates of the gains from each tier and are not guaranteed.
