# Dharti Agri Rentals — Agri Equipment Rental Management System

> **Hackathon Project Specification (v1.0)**
> A unified platform that takes a farmer from the first call to the last payment after harvest.

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Business Context](#2-business-context)
3. [Goals, Non-Goals and Success Metrics](#3-goals-non-goals-and-success-metrics)
4. [Users and Roles](#4-users-and-roles)
5. [Scope and Priority Tiers](#5-scope-and-priority-tiers)
6. [Functional Requirements](#6-functional-requirements)
7. [Business Rules Catalogue](#7-business-rules-catalogue)
8. [Domain Model and Data Design](#8-domain-model-and-data-design)
9. [State Machines](#9-state-machines)
10. [Scheduling Engine Design](#10-scheduling-engine-design)
11. [Billing Engine Design](#11-billing-engine-design)
12. [System Architecture](#12-system-architecture)
13. [API Surface](#13-api-surface)
14. [UX and Screen Inventory](#14-ux-and-screen-inventory)
15. [Notifications](#15-notifications)
16. [Owner Dashboard and Reports](#16-owner-dashboard-and-reports)
17. [Non-Functional Requirements](#17-non-functional-requirements)
18. [Security, Privacy and Audit](#18-security-privacy-and-audit)
19. [Testing Strategy](#19-testing-strategy)
20. [Seed Data for the Demo](#20-seed-data-for-the-demo)
21. [Hackathon Build Plan](#21-hackathon-build-plan)
22. [Demo Script](#22-demo-script)
23. [Risks and Mitigations](#23-risks-and-mitigations)
24. [Future Roadmap](#24-future-roadmap)
25. [Mentor Notes: Questions to Think Through](#25-mentor-notes-questions-to-think-through)
26. [Glossary](#26-glossary)

---

## 1. Executive Summary

Dharti Agri Rentals hires farm machines to about **1,200 small farmers across 40 villages near Indore**, who grow soybean in the monsoon and wheat in winter. Today bookings live in missed calls and WhatsApp voice notes, the schedule lives in a diary only the manager can read, areas are argued over at payment time, and dues sit in a khata.

**The product:** one platform with four faces.

| Face | Who | What it does |
|---|---|---|
| **Office Console** (web) | Manager / Owner | Intake, scheduling, fleet, billing, dashboard |
| **Operator App** (mobile PWA) | 10 operators | Today's jobs, meter and area capture, photo proof, farmer confirmation, diesel log |
| **Mechanic View** | Mechanic | Breakdown alerts, service due list, spare parts |
| **Farmer Touchpoint** (SMS/WhatsApp + light web link) | Farmers, sarpanch | Booking confirmation in Hindi, queue position, bill, payment reminders |

**The core idea:** recorded facts (hour meter, acres, photo, diesel, check-in/out) are captured once at the source, and everything else (the bill, the dashboard, the service reminder, the dispute resolution) is *derived* from them.

---

## 2. Business Context

### 2.1 Fleet and Catalogue

| Asset | Count | Rental product | Rate | Billing unit |
|---|---|---|---|---|
| Tractor | 8 | Tractor + Rotavator (with operator and diesel) | ₹1,000 | per hour |
| Seed drill | 5 | Seed Drill (towed by our tractor, with operator) | ₹900 | per acre |
| Combine harvester | 2 | Combine Harvester (with operator) | ₹2,000 | per acre |
| Straw reaper | 2 | Straw Reaper (follow-up after harvest) | *configurable* | per acre |
| Small tools (battery sprayers, water pumps) | store | Small Tools (taken home) | ₹300 | per day + ₹1,000 deposit |
| Operators | 10 | n/a | n/a | paid per hour worked |

> **Important modelling insight:** a *Seed Drill* job is not one resource. It consumes **a seed drill + a tractor + an operator** simultaneously. A *Tractor + Rotavator* job consumes **a tractor + a rotavator implement + an operator**. The scheduler must book *bundles*, not single assets.

### 2.2 Seasonal Rhythm

| Period | Demand | Pressure point |
|---|---|---|
| Early June | Pre-monsoon calls | Intake chaos, bulk requests from sarpanch |
| After 100 mm rain | 5-day sowing rush | 20 bookings vs 8 tractors, queue-jumping |
| August | Whitefly spraying | 40 farmers want sprayers the same morning |
| Nov to Dec | Wheat sowing | Same as soybean rush |
| March | Wheat harvest | Breakdowns, outside competition (Punjab crews), stubble rules |
| After harvest | Money collection | Dues, EMIs, subsidy claim |

### 2.3 Pain Points Mapped to Features

| Pain point (from brief) | Root cause | Feature that fixes it |
|---|---|---|
| Requests forgotten | No single inbox | Unified Intake Inbox including missed calls and voice notes |
| Only manager can read diary | Paper | Shared live schedule board |
| Bigha vs acre arguments | Unit ambiguity, no proof | Field saved once in acres, plus operator-recorded area and farmer confirmation |
| Khata chasing | No ledger or reminders | Farmer ledger, partial payments, automated reminders |
| Machine stuck, nobody pays | No time or cause record | Job timeline with non-billable event (stuck/breakdown) |
| Diesel disappears | No tracking | Diesel log per machine per job, with efficiency report |
| Tools overdue or damaged | No check-in/out | Tool ledger with condition notes, late fee, deposit settlement |
| Missed servicing | Calendar based, not usage based | Engine-hour service tracker |
| Queue-jumping | Opaque order | Public, auditable queue with override audit trail |
| Owner has no picture | Scattered data | Dashboard: per machine P&L, utilization, dues by village |

---

## 3. Goals, Non-Goals and Success Metrics

### 3.1 Goals

- **G1.** No booking request is ever lost (including missed calls).
- **G2.** A machine, operator or implement is **never double-booked**.
- **G3.** Every job produces an **evidence-based bill** (meter, area, photo, confirmation).
- **G4.** Every rupee owed is visible by farmer and by village.
- **G5.** Every machine's cost and income are visible, and servicing is usage-driven.
- **G6.** The queue is **fair, visible and auditable**.

### 3.2 Non-Goals (for the hackathon)

- Real payment gateway settlement (simulate UPI/cash recording).
- Real GPS fleet hardware integration.
- Full accounting software (we produce a simple ledger, not a GL).
- Real IVR or telephony integration (we simulate missed-call and voice-note ingestion).

### 3.3 Success Metrics (how we would judge the product)

| Metric | Target |
|---|---|
| Lost requests | 0 (every inbound has a status) |
| Double bookings | 0 (enforced by system, not by people) |
| Billing disputes | down 80% (evidence attached to every bill) |
| Time to create a booking | under 60 seconds for a returning farmer |
| Machines serviced on time | 100% flagged before due hours |
| Receivable visibility | per farmer, per village, aging buckets |

---

## 4. Users and Roles

| Role | Device | Needs | Key permissions |
|---|---|---|---|
| **Owner** | Laptop / phone | Profitability, dues, subsidy, EMIs | Everything, including financial reports and overrides |
| **Manager / Dispatcher** | Laptop | Intake, schedule, queue, billing | Create/edit bookings, assign, reschedule, bill, record payments |
| **Operator** | Low-end Android, patchy network | Today's jobs, simple capture | View own jobs, record meter/area/photo/diesel, report breakdown |
| **Mechanic** | Phone | Breakdown alerts, service list, spares | Update machine status, log service, manage spares |
| **Farmer** | Basic phone (SMS) / WhatsApp | Confirmation, status, bill, pay | Confirm completion, view own bill (read-only link) |
| **Group Leader (Sarpanch)** | Phone | Bulk booking for village families | Create group booking, see group queue and group rate |

> **Design constraint:** Operators and farmers have low digital literacy. Large buttons, Hindi labels, minimal typing, icons, and voice or photo inputs wherever possible.

---

## 5. Scope and Priority Tiers

Priorities: **P0 = must be in today's demo**, **P1 = strong differentiator if time permits**, **P2 = stretch / roadmap**.

| # | Capability | Tier |
|---|---|---|
| 1 | Farmer and field registry (acres canonical) | P0 |
| 2 | Booking intake inbox (call, missed call, WhatsApp, walk-in) | P0 |
| 3 | Conflict-free scheduler (machine, implement, operator) | P0 |
| 4 | Fair visible queue with audited override | P0 |
| 5 | Operator job screen (meter, area, photo, farmer confirm) | P0 |
| 6 | Auto-generated bill from recorded data | P0 |
| 7 | Payments and farmer ledger (cash/UPI/credit) | P0 |
| 8 | Owner dashboard (income, per machine, dues by village) | P0 |
| 9 | Diesel log per machine per job | P1 |
| 10 | Small tools check-out/in, late fee, deposit settlement | P1 |
| 11 | Engine-hour service tracker and alerts | P1 |
| 12 | Breakdown workflow (reassign + notify waiting farmers) | P1 |
| 13 | Group booking and group rates | P1 |
| 14 | Travel time between villages in scheduling | P1 |
| 15 | Hindi confirmation messages (templated) | P1 |
| 16 | Bill reminders until paid | P1 |
| 17 | Straw reaper follow-up after harvest | P1 |
| 18 | Operator pay by hours | P1 |
| 19 | Spare parts inventory with pre-season stocking list | P2 |
| 20 | Subsidy (40%) claim tracker, loan EMI tracker | P2 |
| 21 | Rain-day bulk reschedule | P2 |
| 22 | Offline-first operator app with sync | P2 |
| 23 | Voice note transcription for intake | P2 |
| 24 | Shareable dashboard (PDF / link) | P2 |

---

## 6. Functional Requirements

IDs use the pattern `FR-<module>-<n>`.

### 6.1 Module A: Farmer, Field and Group Registry

| ID | Requirement | Tier |
|---|---|---|
| FR-A-1 | Register a farmer with name, phone (unique), village, preferred language (default Hindi). | P0 |
| FR-A-2 | A farmer can have multiple fields; each field stores name/label, village, **area in acres (canonical)**, crop history, and optional location pin. | P0 |
| FR-A-3 | Accept area input in bigha, acre or hectare; convert to acres at entry using a **configurable per-district bigha factor**; store both the original input and the converted value. | P0 |
| FR-A-4 | Returning farmer lookup by phone or name must pre-fill village, fields and last crop. | P0 |
| FR-A-5 | Farmer groups: a group has a leader (sarpanch), members, an agreed rate card, and validity dates. | P1 |
| FR-A-6 | Farmer profile shows booking history, dues, ledger and disputes. | P0 |
| FR-A-7 | Duplicate detection on phone number and fuzzy name+village. | P1 |

### 6.2 Module B: Booking Intake

| ID | Requirement | Tier |
|---|---|---|
| FR-B-1 | A unified **Intake Inbox** with source channels: `CALL`, `MISSED_CALL`, `WHATSAPP_TEXT`, `WHATSAPP_VOICE`, `WALK_IN`, `GROUP_REQUEST`. | P0 |
| FR-B-2 | A **missed call** creates an inbox item automatically (simulated by an endpoint or button). It must appear as "Needs callback" until actioned. | P0 |
| FR-B-3 | A voice note is stored as an attachment with a "Needs listening" status; staff convert it to a structured request. | P0 |
| FR-B-4 | Convert an inbox item into a **Booking Request** capturing: farmer, field, product, crop, preferred window, notes. | P0 |
| FR-B-5 | **No inbox item may be deleted**; it can only be `CONVERTED`, `DUPLICATE`, `REJECTED` (with reason) or `EXPIRED`. | P0 |
| FR-B-6 | Aging: items untouched for a configured time (e.g., 2 hours) are highlighted red. | P1 |
| FR-B-7 | Group request creates one booking per member field under a parent group request. | P1 |
| FR-B-8 | Confirmation message sent in simple Hindi on booking confirmation (templated). | P1 |
| FR-B-9 | Voice note transcription to suggest fields. | P2 |

### 6.3 Module C: Scheduling and Dispatch

| ID | Requirement | Tier |
|---|---|---|
| FR-C-1 | A **Schedule Board** (day/week) showing resources (machines, operators) vs time, colour-coded by status. | P0 |
| FR-C-2 | Assigning a job reserves a **resource bundle** (primary machine + implement if any + operator) for a time window. | P0 |
| FR-C-3 | **Hard rule:** no two reservations may overlap on the same machine, implement or operator. Violations are rejected by the system (not by UI alone). | P0 |
| FR-C-4 | Estimate job duration from `area / machine_rate` (e.g., acres per hour per product) plus a configurable buffer. | P0 |
| FR-C-5 | Include **travel time** between village locations when sequencing a resource's day. | P1 |
| FR-C-6 | Show only resources that are **available**: not under maintenance, not broken down, operator on shift and not on leave. | P0 |
| FR-C-7 | **Auto-suggest** the best slot and bundle for a request (earliest feasible, minimal travel). Staff can accept or override. | P1 |
| FR-C-8 | Reschedule a job (rain, breakdown) with reason; farmer is notified. | P0 |
| FR-C-9 | Bulk reschedule: "It is raining: shift all outdoor jobs on date X". | P2 |
| FR-C-10 | Operator availability calendar (shifts, leave, going to sow own field). | P1 |

### 6.4 Module D: Fair Queue

| ID | Requirement | Tier |
|---|---|---|
| FR-D-1 | A **public-to-staff queue** ordered by a deterministic rule (see §10.3). | P0 |
| FR-D-2 | Every queue position change is recorded (who, when, why). | P0 |
| FR-D-3 | **Priority override** requires manager role, a **mandatory reason**, and is visible on the queue with a flag. The owner can review all overrides. | P0 |
| FR-D-4 | Farmers can see their own queue position and estimated slot via a link or message. | P1 |
| FR-D-5 | Sowing-window awareness: a request carries a "sow by" date; the queue rule weighs urgency fairly. | P1 |
| FR-D-6 | Group rate is applied automatically to members of an active group. | P1 |

### 6.5 Module E: Job Execution (Operator App)

| ID | Requirement | Tier |
|---|---|---|
| FR-E-1 | Operator sees **Today's Jobs** in order with farmer name, village, field, product, navigation link and phone. | P0 |
| FR-E-2 | **Start job:** record start hour meter reading and timestamp (and geo-tag if available). | P0 |
| FR-E-3 | **End job:** record end hour meter reading, **area covered (acres)**, and a **photo of the finished field**. | P0 |
| FR-E-4 | **Farmer confirmation** on the operator's phone (OTP to farmer phone, or farmer taps confirm/dispute). | P0 |
| FR-E-5 | Record **non-billable events** during a job (stuck, waiting for farmer, breakdown) with start/end and photo. | P1 |
| FR-E-6 | **Dispute flow:** if the farmer disputes the area or hours, the job moves to `DISPUTED`, and a manager resolves with a recorded decision and final billable figures. | P1 |
| FR-E-7 | **Diesel log:** record litre and amount at each fill, linked to machine and (optionally) job. | P1 |
| FR-E-8 | Meter sanity checks: end > start, jump not unrealistic for the time elapsed, else flag for review. | P1 |
| FR-E-9 | Report breakdown in two taps; photo optional. | P1 |
| FR-E-10 | Works with poor connectivity: queue actions locally and sync later. | P2 |

### 6.6 Module F: Small Tools Rental

| ID | Requirement | Tier |
|---|---|---|
| FR-F-1 | Tool inventory: each tool has an ID/tag, type, condition, status (`AVAILABLE`, `ISSUED`, `IN_REPAIR`, `RETIRED`). | P1 |
| FR-F-2 | **Check-out:** link tool to farmer, record condition and photo, collect **₹1,000 deposit**, set due date. | P1 |
| FR-F-3 | **Check-in:** record condition and photo; compare against check-out condition. | P1 |
| FR-F-4 | **Late fee:** days beyond due date are charged separately (see §11.4). | P1 |
| FR-F-5 | **Deposit settlement:** deduct damage cost and late fees; refund the remainder; output a settlement statement. | P1 |
| FR-F-6 | "Who has which tool, who is late" board for staff. | P1 |
| FR-F-7 | Overdue and unreachable flag: after N days overdue, escalate to the manager and notify the farmer and group leader. | P1 |
| FR-F-8 | Surge handling: show remaining available tools and a waitlist during peak. | P1 |

### 6.7 Module G: Maintenance and Spares

| ID | Requirement | Tier |
|---|---|---|
| FR-G-1 | Each machine has an **engine hour counter**, updated from job meter readings. | P1 |
| FR-G-2 | Service plan per machine type: interval in engine hours (e.g., every 250 h) plus optional calendar interval. | P1 |
| FR-G-3 | **Service due alerts** at a threshold (e.g., 90% of interval) and **block or warn** assignment if overdue. | P1 |
| FR-G-4 | Log a service: date, hours, work done, parts used, cost, mechanic. | P1 |
| FR-G-5 | **Breakdown workflow:** report, notify the mechanic immediately, mark machine `BROKEN`, find affected upcoming jobs, propose reassignments, and notify waiting farmers. | P1 |
| FR-G-6 | Spare parts inventory with minimum stock level; a **pre-season stocking list** based on the machine and the season. | P2 |
| FR-G-7 | Machine papers: insurance, permits, with expiry reminders. | P2 |
| FR-G-8 | Breakdown history to show which machines are unreliable. | P1 |

### 6.8 Module H: Billing, Payments and Ledger

| ID | Requirement | Tier |
|---|---|---|
| FR-H-1 | Generate a **bill per job** from recorded values (meter hours or acres, rate, discounts, tool charges). | P0 |
| FR-H-2 | Consolidated **farmer statement** listing each job, acre and hour with its evidence link. | P0 |
| FR-H-3 | **No GST** on farm machine hire: tax rate is a configurable field defaulting to 0%, and the bill displays "No GST applicable: agricultural machinery hire". | P0 |
| FR-H-4 | Payments: cash, UPI, bank transfer, and **credit (pay after harvest)**. Support part payments. | P0 |
| FR-H-5 | **Farmer ledger:** running balance, ageing buckets (0-30, 31-60, 61-90, 90+). | P0 |
| FR-H-6 | Reminders until paid at configurable intervals (SMS/WhatsApp template). | P1 |
| FR-H-7 | Promise-to-pay: record "will pay after mandi sale on date X", and exclude it from reminders until that date. | P1 |
| FR-H-8 | Payment allocation to oldest bills by default, with manual override. | P1 |
| FR-H-9 | Operator pay: hours worked (from job records) × rate, per period; payroll export. | P1 |
| FR-H-10 | Loan EMI schedule per financed machine; show on the owner view with due dates. | P2 |
| FR-H-11 | Subsidy claim tracker (40% on the new harvester): stages, documents, amounts. | P2 |

### 6.9 Module I: Seasonal Follow-ups

| ID | Requirement | Tier |
|---|---|---|
| FR-I-1 | When a **Combine Harvester** job completes, **auto-create a Straw Reaper booking suggestion** for the same field within a configurable window. | P1 |
| FR-I-2 | Message includes the reason (stubble burning can cost benefits and MSP sales). | P1 |
| FR-I-3 | Track the **conversion** of suggestions into bookings. | P1 |
| FR-I-4 | Campaign list by crop and village for each season (pre-monsoon, sowing, whitefly spray, harvest). | P2 |

### 6.10 Module J: Owner Dashboard and Reports

See [§16](#16-owner-dashboard-and-reports).

### 6.11 Module K: Administration

| ID | Requirement | Tier |
|---|---|---|
| FR-K-1 | Role-based access control and user management. | P0 |
| FR-K-2 | Configuration: rates, bigha factor per district, tax rate, buffers, late-fee rules, reminder cadence. | P0 |
| FR-K-3 | Full **audit log** of sensitive changes (overrides, bill edits, payment edits, dispute resolutions). | P0 |
| FR-K-4 | Master data: villages (with coordinates and distance matrix), machines, implements, operators. | P0 |

---

## 7. Business Rules Catalogue

> Every rule has an ID so it can be traced to code and to a test.

### 7.1 Scheduling

| ID | Rule |
|---|---|
| BR-S-1 | A machine, an implement, or an operator may not hold two overlapping reservations. |
| BR-S-2 | A reservation includes travel time to the job location and a buffer after the job. |
| BR-S-3 | A machine with status `BROKEN` or `IN_SERVICE`, or overdue for service beyond the hard limit, cannot be assigned. |
| BR-S-4 | An operator on leave or outside shift cannot be assigned. |
| BR-S-5 | A Seed Drill job needs a tractor, a seed drill and an operator, all free in the same window. |
| BR-S-6 | A job's planned duration = `area_acres / acres_per_hour(product, machine)` + setup buffer. |

### 7.2 Queue Fairness

| ID | Rule |
|---|---|
| BR-Q-1 | Default order: urgency window first (sow-by date), then request timestamp (first come, first served). |
| BR-Q-2 | Any deviation from the default order is an **override**: it requires a manager, a reason, and is permanently logged and visible. |
| BR-Q-3 | A group request is queued as a block, and its members keep the group's agreed order. |
| BR-Q-4 | A farmer with a large overdue balance is **flagged** (not silently blocked); the manager decides with a recorded note. *(Configurable policy.)* |

### 7.3 Measurement and Units

| ID | Rule |
|---|---|
| BR-M-1 | All areas are stored in **acres**. Original input unit and value are kept for audit. |
| BR-M-2 | Bigha-to-acre factor is configured per district and applied at entry. It is never hardcoded. |
| BR-M-3 | For per-acre products, the **billable area = operator-recorded area, confirmed by the farmer** (or the manager's resolution if disputed). |
| BR-M-4 | For per-hour products, **billable hours = (end meter − start meter) − approved non-billable hours**. |
| BR-M-5 | Non-billable event time (for example, stuck in wet soil) requires evidence (photo or note) and is approved by a manager if the farmer contests it. *(Policy decision: who bears the cost; make it configurable.)* |

### 7.4 Tools

| ID | Rule |
|---|---|
| BR-T-1 | Rate is ₹300 per day, and deposit is ₹1,000 per tool. |
| BR-T-2 | Late days (beyond the agreed return date) are charged **separately** from the base rental days. |
| BR-T-3 | Damage cost is deducted from the deposit; if it exceeds the deposit, the remainder is added to the farmer's dues. |
| BR-T-4 | Refund = deposit − (damage + late fees + unpaid rental). The settlement statement must show each line. |

### 7.5 Maintenance

| ID | Rule |
|---|---|
| BR-V-1 | Service is due by **engine hours**, with an optional calendar limit; whichever comes first. |
| BR-V-2 | Alert at the soft threshold; block new assignments beyond the hard threshold unless the owner overrides with a reason. |
| BR-V-3 | Breakdown immediately sets the machine to `BROKEN` and flags all of its future reservations as `AT_RISK`. |

### 7.6 Billing and Tax

| ID | Rule |
|---|---|
| BR-B-1 | A bill is generated only from a **completed and confirmed (or manager-resolved) job**. |
| BR-B-2 | Farm machine hire carries **0% GST**; the bill must not show a GST line. |
| BR-B-3 | A group rate overrides the standard rate during the group's validity period. |
| BR-B-4 | A posted bill is immutable; corrections are made through a **credit note or adjustment** entry with a reason (audit trail). |
| BR-B-5 | Payments are append-only entries; reversals are separate entries. |
| BR-B-6 | Operator pay = sum of approved job hours × operator rate for the pay period. |

### 7.7 Seasonal

| ID | Rule |
|---|---|
| BR-F-1 | A completed Combine Harvester job triggers a Straw Reaper suggestion for that field. |
| BR-F-2 | A suggestion expires after a configured number of days. |

---

## 8. Domain Model and Data Design

### 8.1 Entity Overview

```
Village ─┬─< Farmer ─┬─< Field
         │           ├─< BookingRequest >── Product
         │           ├─< Bill >─< Payment
         │           └─>> FarmerGroup (via GroupMember)
         │
Machine ─┬─< EngineHourLog
         ├─< ServiceRecord >─< SparePartUsage >── SparePart
         ├─< Breakdown
         └─< Reservation >── Job >── (Operator, Implement, Field)
                                 ├─< MeterReading
                                 ├─< JobEvent (stuck, waiting, breakdown)
                                 ├─< DieselLog
                                 └─< JobConfirmation

Tool ─< ToolRental >── Farmer   (deposit, condition in/out, late fee, settlement)
InboxItem ──> BookingRequest
User/Role, AuditLog, Notification, Config
```

### 8.2 Key Entities and Attributes

| Entity | Key attributes |
|---|---|
| **Village** | id, name, district, lat, lng |
| **VillageDistance** | from_village, to_village, minutes (or km) |
| **Farmer** | id, name, phone (unique), village_id, language, status, notes |
| **FarmerGroup** | id, name, leader_farmer_id, agreed_rate_card_id, valid_from, valid_to |
| **Field** | id, farmer_id, label, village_id, area_acres, input_value, input_unit, lat, lng, last_crop |
| **Product** | id, name, billing_unit (`HOUR`/`ACRE`/`DAY`), base_rate, requires (machine types), acres_per_hour |
| **Machine** | id, type, reg_no, engine_hours, status, last_service_hours, next_service_hours, purchase_cost, financed |
| **Implement** | id, type (rotavator, seed drill, reaper), status |
| **Operator** | id, name, phone, pay_rate, shift_start, shift_end, status |
| **OperatorLeave** | operator_id, from, to, reason |
| **InboxItem** | id, channel, received_at, raw_content, attachment_url, caller_phone, status, linked_request_id, handled_by, resolution_reason |
| **BookingRequest** | id, farmer_id, field_id, product_id, crop, window_start, window_end, sow_by, status, queue_rank, group_request_id |
| **QueueEvent** | id, request_id, old_rank, new_rank, type (`NORMAL`/`OVERRIDE`), reason, by_user, at |
| **Job** | id, request_id, status, planned_start, planned_end, actual_start, actual_end |
| **Reservation** | id, job_id, resource_type (`MACHINE`/`IMPLEMENT`/`OPERATOR`), resource_id, time_range |
| **MeterReading** | id, job_id, kind (`START`/`END`), value, at, recorded_by, lat, lng |
| **JobMeasurement** | job_id, area_acres_recorded, photo_url, farmer_confirmation (`CONFIRMED`/`DISPUTED`), confirmed_at, resolved_area, resolved_hours, resolution_note |
| **JobEvent** | id, job_id, type, start, end, billable (bool), evidence_url, note |
| **DieselLog** | id, machine_id, job_id (nullable), litres, amount, at, recorded_by |
| **Tool** | id, tag, type, status, condition |
| **ToolRental** | id, tool_id, farmer_id, out_at, due_at, in_at, deposit, condition_out, condition_in, damage_cost, late_days, late_fee, settlement_amount |
| **ServiceRecord** | id, machine_id, at, engine_hours, work_done, cost, mechanic |
| **Breakdown** | id, machine_id, reported_by, at, description, status, resolved_at |
| **SparePart** | id, name, compatible_with, stock, min_stock |
| **Bill** | id, farmer_id, job_id / tool_rental_id, lines, subtotal, tax (0), total, status, issued_at |
| **Payment** | id, farmer_id, bill_id (nullable), mode, amount, at, reference, type (`PAYMENT`/`REVERSAL`) |
| **PromiseToPay** | id, farmer_id, amount, date, note |
| **Subsidy** | id, machine_id, percent, claim_stage, claimed_amount, received_amount |
| **LoanEMI** | id, machine_id, amount, due_date, paid |
| **AuditLog** | id, entity, entity_id, action, old, new, by_user, at, reason |
| **Notification** | id, to, channel, template, payload, status, sent_at |

### 8.3 Data Integrity Principles

- **Time ranges as a first-class type** for reservations, so that overlaps can be prevented at the database level (exclusion on `(resource_id, time_range)` where the database supports it) rather than only in application code.
- **Append-only ledgers** for payments, engine hours and queue events.
- **Soft state, never hard delete** for inbox items, bills and payments.
- Money stored as **integer paise** (or fixed-point decimal), never floating point.
- All timestamps in UTC, displayed in IST.

---

## 9. State Machines

### 9.1 Inbox Item

```
NEW → TRIAGED → CONVERTED
        │
        ├→ DUPLICATE
        ├→ REJECTED (reason required)
        └→ EXPIRED
MISSED_CALL: NEW → CALLED_BACK → CONVERTED/REJECTED
```

### 9.2 Booking Request

```
SUBMITTED → QUEUED → SCHEDULED → CONFIRMED → IN_PROGRESS → COMPLETED
     │          │          │                       │
     └→ CANCELLED          └→ RESCHEDULED          └→ DISPUTED → (resolved) → COMPLETED
```

### 9.3 Job

```
PLANNED → DISPATCHED → STARTED → ENDED → CONFIRMED → BILLED → PAID
                          │         │
                          │         └→ DISPUTED → RESOLVED → BILLED
                          └→ PAUSED (stuck / breakdown) → STARTED
AT_RISK (machine breakdown) → REASSIGNED → PLANNED
```

### 9.4 Machine

```
AVAILABLE ⇄ IN_USE
AVAILABLE → SERVICE_DUE → IN_SERVICE → AVAILABLE
ANY → BROKEN → IN_REPAIR → AVAILABLE
```

### 9.5 Tool Rental

```
AVAILABLE → ISSUED → RETURNED → SETTLED
               │
               └→ OVERDUE → ESCALATED → RETURNED → SETTLED
RETURNED (damaged) → IN_REPAIR / RETIRED
```

### 9.6 Bill

```
DRAFT → ISSUED → PARTIALLY_PAID → PAID
            │
            └→ OVERDUE → (reminders) → PAID
ISSUED → ADJUSTED (credit note)
```

---

## 10. Scheduling Engine Design

### 10.1 Inputs

- Booking request (product, area, window, village, sow-by).
- Resource availability (machines, implements, operators, shifts, leave, maintenance).
- Existing reservations.
- Village distance matrix.
- Product productivity table (acres per hour).

### 10.2 Algorithm Outline (conceptual, to be implemented by the team)

1. **Estimate duration** from area and productivity, then add a setup buffer.
2. **Find candidate bundles** that satisfy the product's requirements (for example, tractor + seed drill + operator).
3. **For each candidate**, compute the **earliest feasible start** such that:
   - Travel from its previous job location fits.
   - No overlapping reservation exists for any member of the bundle.
   - Shift and leave constraints hold.
   - Service-due constraints hold.
4. **Score** candidates (earliest finish, least travel, balanced utilization).
5. **Return top N** suggestions to the dispatcher, who confirms.
6. **Commit atomically**: all reservations in the bundle are inserted in one transaction. If any one conflicts, **none** is created.

### 10.3 Fair Queue Ordering

Default ordering key (lower is served first):

1. Urgency bucket (derived from days left until the sow-by date, bucketed so small differences do not cause unfair jumps).
2. Request timestamp.
3. Tie-breakers: group block cohesion, then request ID.

Any manual change produces a `QueueEvent` of type `OVERRIDE` with reason, visible in the queue UI (an "override" badge) and in the owner's weekly override report.

### 10.4 Concurrency

Two dispatchers may try to assign the same machine at once. The system must serialize them through **a database-level constraint or transaction lock**, so that one succeeds and the other receives a clear conflict message with alternatives.

### 10.5 Disruption Handling

| Event | System response |
|---|---|
| Breakdown | Machine to `BROKEN`; its future reservations to `AT_RISK`; propose substitutes; notify mechanic and affected farmers |
| Operator unavailable | Same as above for operator reservations |
| Rain | Manager marks a date as rain day; outdoor jobs move to the queue front for the next feasible slot with farmer notices |
| Overrun | If a job runs long, downstream jobs are flagged with a revised ETA and farmers are notified |

---

## 11. Billing Engine Design

### 11.1 Inputs per Product

| Product | Quantity source | Rate | Extras |
|---|---|---|---|
| Tractor + Rotavator | Billable hours from meters minus approved non-billable | ₹1,000 / h | Diesel included in price (cost tracked internally) |
| Seed Drill | Confirmed acres | ₹900 / acre | |
| Combine Harvester | Confirmed acres | ₹2,000 / acre | |
| Straw Reaper | Confirmed acres | *configurable* | |
| Small Tools | Rental days | ₹300 / day | Late days, damage, deposit settlement |

### 11.2 Calculation Steps

1. Pull **confirmed measurements** (or manager-resolved values).
2. Compute quantity × rate (use the **group rate** if the farmer is in an active group).
3. Apply discounts or adjustments (with reason).
4. Add other lines (tool late fees, damage).
5. Tax: configured rate (default 0%).
6. Round per the money rule; store in paise.
7. Attach **evidence links** (meter photos, field photo, confirmation).

### 11.3 Bill Presentation

- One clear bill per farmer statement period, listing **each job, acre and hour**.
- Header: farmer, village, field, product, operator, date.
- Footer: "No GST applicable: agricultural machinery hire", payment status, UPI QR or payment instructions.
- Language: Hindi/English toggle.

### 11.4 Tool Settlement Statement

```
Deposit collected                 ₹1,000
− Late fee (N days × rate)        − ₹XXX
− Damage deduction                − ₹XXX
− Unpaid rental                   − ₹XXX
= Refund to farmer                ₹XXX   (or amount due from farmer if negative)
```

*Policy question for the team:* what is the late-day rate? Suggested default: same as the daily rate, configurable.

### 11.5 Ledger and Receivables

- Each bill creates a **debit**, each payment a **credit**.
- Ageing buckets and per-village aggregation come from the same ledger table (single source of truth).
- Promise-to-pay entries pause reminders until the promised date.

---

## 12. System Architecture

### 12.1 Logical Architecture

```
┌────────────────────────── Clients ──────────────────────────┐
│ Office Console (React)   Operator PWA   Mechanic View   Farmer link/SMS │
└───────────────┬──────────────────────────────────────────────┘
                │ HTTPS / JSON
┌───────────────▼──────────────── API Layer ───────────────────┐
│ Auth + RBAC │ Validation │ Rate limiting │ Audit middleware     │
├───────────────────────────────────────────────────────────────┤
│ Domain services: Intake │ Scheduling │ Queue │ Jobs │ Tools    │
│                  Maintenance │ Billing │ Ledger │ Reporting     │
├───────────────────────────────────────────────────────────────┤
│ Background workers: Reminders │ Service alerts │ Follow-ups     │
├───────────────────────────────────────────────────────────────┤
│ Integrations (mock for hackathon): SMS/WhatsApp, Storage, Maps │
└───────────────┬───────────────────────────────────────────────┘
                │
┌───────────────▼───────────────┐   ┌────────────────────────┐
│ Relational DB (transactions)  │   │ Object storage (photos, │
│ constraints, time ranges      │   │ voice notes)            │
└───────────────────────────────┘   └────────────────────────┘
```

### 12.2 Suggested Stack (adjust to your team's strengths)

| Layer | Suggestion | Why |
|---|---|---|
| Frontend | React + Vite + Tailwind, installable as a PWA | Fast to build; PWA suits the operator app |
| Backend | Node.js (Express/Fastify) or Python (FastAPI) | Quick REST APIs |
| Database | **PostgreSQL** (or Supabase on top of it) | Time-range exclusion constraints make "never double-book" enforceable at the data layer |
| Storage | Supabase Storage / S3-compatible bucket | Photos and voice notes |
| Jobs | Cron or a simple scheduler / queue | Reminders and alerts |
| Messaging | Mock adapter with templates (Twilio or WhatsApp API later) | Demo without paid integrations |
| Hosting | Vercel (frontend) + Railway/Render (backend + DB) | Quick deploy |
| Maps | Static village distance matrix for the demo | Avoids API keys |

### 12.3 Design Principles

- **Single source of truth** for each fact (meter reading → hours → bill → ledger → dashboard).
- **Rules in the backend**, not only in the UI.
- **Idempotent** endpoints for operator actions (retries on poor networks must not duplicate).
- **Configuration over code** for rates, factors, thresholds.
- **Event log** for everything that changes state.

---

## 13. API Surface

Indicative REST resources (names are suggestions):

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/login`, `GET /me` |
| Farmers | `GET/POST /farmers`, `GET /farmers/:id`, `GET /farmers/:id/ledger` |
| Fields | `POST /farmers/:id/fields`, `PATCH /fields/:id` |
| Groups | `GET/POST /groups`, `POST /groups/:id/members` |
| Intake | `GET /inbox`, `POST /inbox` (simulate missed call/voice), `POST /inbox/:id/convert`, `POST /inbox/:id/close` |
| Requests | `GET/POST /requests`, `PATCH /requests/:id` |
| Queue | `GET /queue`, `POST /queue/:id/override` (reason required) |
| Scheduling | `GET /schedule?from&to`, `POST /requests/:id/suggest`, `POST /jobs` (assign), `POST /jobs/:id/reschedule` |
| Jobs | `GET /operators/me/jobs`, `POST /jobs/:id/start`, `POST /jobs/:id/end`, `POST /jobs/:id/events`, `POST /jobs/:id/confirm`, `POST /jobs/:id/dispute`, `POST /jobs/:id/resolve` |
| Diesel | `POST /machines/:id/diesel`, `GET /machines/:id/diesel` |
| Machines | `GET /machines`, `PATCH /machines/:id/status`, `POST /machines/:id/breakdown`, `POST /machines/:id/service` |
| Tools | `GET /tools`, `POST /tools/:id/checkout`, `POST /tool-rentals/:id/checkin`, `GET /tool-rentals/overdue` |
| Billing | `POST /jobs/:id/bill`, `GET /bills/:id`, `POST /bills/:id/adjust` |
| Payments | `POST /payments`, `POST /payments/:id/reverse`, `POST /promises` |
| Reports | `GET /reports/dashboard?range`, `GET /reports/machines`, `GET /reports/receivables?by=village`, `GET /reports/overrides` |
| Admin | `GET/PATCH /config`, `GET /audit` |

Conventions: JSON, ISO-8601 timestamps, consistent error shape `{code, message, details}`, and a distinct `409 CONFLICT` for scheduling collisions with suggested alternatives.

---

## 14. UX and Screen Inventory

### 14.1 Office Console (Manager / Owner)

| Screen | Purpose |
|---|---|
| **Intake Inbox** | All inbound requests with channel icons, aging colours, quick convert |
| **New Booking** | Phone lookup → prefilled farmer and fields → product → window |
| **Queue** | Ranked list with override badges and reasons |
| **Schedule Board** | Resource × time grid, drag to reassign, conflict highlighted |
| **Dispatch Suggestions** | Top bundle/slot options for a request |
| **Fleet** | Machines with status, hours, next service, breakdown history |
| **Tools Board** | Issued, overdue, available |
| **Farmer Profile** | History, fields, ledger, disputes |
| **Billing and Payments** | Bills, record payment, reminders, promise-to-pay |
| **Dashboard** | See §16 |
| **Admin** | Rates, factors, thresholds, users, audit log |

### 14.2 Operator App (mobile-first)

| Screen | Details |
|---|---|
| **Today** | Big cards: farmer, village, product, start time, call and navigate buttons |
| **Start Job** | Camera/number pad for meter, confirm start |
| **During Job** | Pause (stuck/waiting), add diesel, report breakdown |
| **End Job** | Meter, area (acres), field photo, "Ask farmer to confirm" |
| **Confirmation** | Farmer sees acres, hours and amount; taps *Confirm* or *Dispute* |
| **My Hours** | Hours worked this month (transparency for pay) |

> Use large touch targets, icons with Hindi labels, minimal typing, and clear offline/online indicators.

### 14.3 Mechanic View

Breakdown alerts, service-due list by machine, log service form, spare stock list.

### 14.4 Farmer Touchpoints

Confirmation message, queue position link, final bill link with evidence, payment reminder with UPI details.

---

## 15. Notifications

| Trigger | Recipient | Channel | Content (Hindi, simple) |
|---|---|---|---|
| Request received | Farmer | SMS/WhatsApp | "Aapki request mil gayi hai." |
| Booking confirmed | Farmer | SMS/WhatsApp | Date, time, machine, operator name and phone |
| Queue position changed | Farmer | SMS | New estimated slot |
| Reschedule (rain/breakdown) | Farmer | SMS/WhatsApp | New slot and reason |
| Operator arriving | Farmer | SMS | ETA |
| Job complete + confirm | Farmer | SMS/OTP | Acres, hours, amount |
| Bill issued | Farmer | WhatsApp | Link to bill |
| Payment reminder | Farmer | SMS | Amount due, UPI details, until paid |
| Tool due tomorrow / overdue | Farmer | SMS | Date, late fee warning |
| Service due | Mechanic, Manager | In-app/SMS | Machine, hours left |
| Breakdown | Mechanic, Manager | Immediate push/SMS | Machine, location, photo |
| Straw reaper suggestion | Farmer | SMS/WhatsApp | Offer with stubble message |
| Unhandled inbox item | Manager | In-app | Aging alert |

Templates are stored centrally with Hindi and English variants; all sends are logged in `Notification`.

---

## 16. Owner Dashboard and Reports

### 16.1 Time Filters

**Today / This week / This season / Custom range.**

### 16.2 KPI Cards

| KPI | Definition |
|---|---|
| Income | Sum of billed (and separately, collected) amounts |
| Cash collected | Payments received in the period |
| Outstanding dues | Total unpaid balance |
| Running cost | Diesel + service + spares + operator pay |
| Net per machine | Income attributed to machine − running cost |
| Utilization | Hours (or acres) worked ÷ available hours per machine |
| Idle machines | Machines below the utilization threshold |
| Queue length | Open requests and average wait time |
| Disputes | Count and average resolution time |
| Overrides | Count and by whom |

### 16.3 Charts and Tables

- **Income and running cost per machine** (bar), with a ranking of "made money / sat idle".
- **Utilization heatmap** (machine × day).
- **Receivables by village** (bar/map), with ageing buckets.
- **Product mix** (hours/acres by product).
- **Diesel efficiency** (litres per hour or per acre, per machine) with anomaly flags.
- **Breakdown frequency** by machine.
- **Tool status**: issued, overdue, damage incidents.
- **Upcoming obligations**: EMIs, insurance/permit expiry, service due.
- **Subsidy tracker**: stage and amounts.
- **Reaper follow-up conversion** after harvest.

### 16.4 Sharing

- Export to **PDF** and CSV.
- **Read-only share link** (expiring) for bankers or partners *(P2)*.

---

## 17. Non-Functional Requirements

| Area | Requirement |
|---|---|
| **Performance** | Common screens respond in under 1 s; schedule suggestions in under 3 s for the demo dataset |
| **Availability** | Operator capture must tolerate connectivity loss (P2: local queue and sync) |
| **Usability** | Hindi-first operator and farmer messages; large controls; max 3 taps for core operator actions |
| **Accessibility** | High contrast, readable in sunlight, icon plus text |
| **Data integrity** | ACID transactions for booking, billing, payments; DB-level overlap prevention |
| **Scalability** | Comfortably handle 1,200 farmers, ~40 villages, thousands of jobs per season |
| **Observability** | Structured logs, request IDs, error tracking |
| **Maintainability** | Modular domain services, config over code, documented API |
| **Localization** | i18n structure (Hindi + English), local number and currency formats (₹, lakh) |
| **Backup** | Daily DB backup (document the approach even if mocked) |

---

## 18. Security, Privacy and Audit

- **Authentication** with secure password or OTP login; short-lived tokens.
- **RBAC** per role (see §4); operators see only their own jobs; farmers see only their own bills via signed links.
- **PII protection:** phone numbers and field locations are visible only to roles that need them.
- **Audit log** for overrides, bill adjustments, payment reversals, dispute resolutions, config changes, and role changes.
- **Immutable financial records** (adjustment entries, not edits).
- **Evidence integrity:** photos and meter readings carry server timestamps and the recording user.
- **Input validation** on every endpoint; **rate limiting** on public links and OTP.
- **Signed, expiring links** for farmer bills and queue status.
- **Secrets** in environment variables; never in the repository.

---

## 19. Testing Strategy

### 19.1 Must-Have Automated Tests (prove the core promises)

| # | Test | Expected |
|---|---|---|
| T1 | Assign two jobs to the same tractor with overlapping times | Second is rejected with `409` |
| T2 | Assign two jobs to the same operator with overlapping times | Rejected |
| T3 | Seed drill job when tractor is free but operator is busy | Rejected (bundle is atomic) |
| T4 | Two concurrent assignment requests for the same slot | Exactly one succeeds |
| T5 | Assign a machine with status `BROKEN` | Rejected |
| T6 | Queue override without a reason | Rejected |
| T7 | Bigha input converts to acres using the district factor | Correct value, original retained |
| T8 | End meter lower than start meter | Rejected or flagged |
| T9 | Bill for a per-acre job uses confirmed acres, not the farmer's claimed acres | Correct |
| T10 | Bill shows no GST line | Correct |
| T11 | Tool late-fee and deposit settlement arithmetic | Correct refund |
| T12 | Partial payment updates ledger and ageing | Correct |
| T13 | Breakdown flags future reservations `AT_RISK` and triggers notifications | Correct |
| T14 | Combine job completion creates a straw reaper suggestion | Correct |
| T15 | Posted bill cannot be edited, only adjusted | Correct |

### 19.2 Manual Scenario Walkthroughs

Run each "scene" from the original brief end to end (see §22) before the demo.

### 19.3 Data Checks

Reconciliation test: sum of ledger = sum of bills − sum of payments for every farmer.

---

## 20. Seed Data for the Demo

Prepare realistic data so the demo is not empty:

- **Villages:** ~8 with a distance matrix (for example, five near Indore plus three further out).
- **Farmers:** ~40 across villages (a few with large dues), one **sarpanch** with a 20-family group and an agreed rate.
- **Fields:** mix of bigha and acre inputs (show conversion).
- **Machines:** 8 tractors, 5 seed drills, 2 combines, 2 straw reapers, ~15 tools; set varying engine hours so a couple are **near service**.
- **Operators:** 10 with shifts; two on leave.
- **Inbox:** a missed call, two voice notes, a WhatsApp text, and a walk-in.
- **Rush scenario:** 20 pending seed-drill requests with the same sow-by window.
- **History:** completed jobs, bills and payments across a season to fill the dashboard.
- **One disputed job** (12 bigha vs 3 acres) pre-loaded for the dispute story.
- **One overdue tool** with a cracked tank.

---

## 21. Hackathon Build Plan

> Adjust to your team size and the hackathon's hours. Build **vertical slices**, not layers: always have something demoable.

### 21.1 Phase Plan

| Phase | Focus | Output |
|---|---|---|
| **0. Setup** | Repo, DB schema (core tables), auth stub, seed script | Running skeleton |
| **1. Core data and intake** | Farmers, fields (acre conversion), inbox, booking request | Slice 1 working |
| **2. Scheduler and queue** | Reservations with overlap prevention, fair queue, override audit, schedule board | Slice 2: the "never double-book" proof |
| **3. Operator app** | Today's jobs, start/end meters, area, photo, farmer confirm | Slice 3 |
| **4. Billing and ledger** | Bill from recorded data, payments, ledger, dues | Slice 4 |
| **5. Dashboard** | Income, per-machine, dues by village | Slice 5 |
| **6. P1 features** | Tools, service by hours, breakdown flow, diesel, reaper follow-up | As time permits |
| **7. Polish and demo** | Seed data, Hindi templates, bug fixes, rehearsal | Demo ready |

### 21.2 Suggested Team Split (for 3 to 4 people)

| Person | Ownership |
|---|---|
| **A: Backend and data** | Schema, constraints, scheduler, billing engine |
| **B: Office console** | Inbox, queue, schedule board, dashboard |
| **C: Operator PWA** | Mobile flows, photo/meter capture, confirmation |
| **D: Product and demo** | Seed data, notifications/templates, tests, slides, demo script |

For a smaller team, drop to P0 only plus **one** P1 highlight (tools or breakdown).

### 21.3 Definition of Done (per feature)

Works with seed data, enforces its business rule in the backend, has at least one test for the rule, and appears in the demo flow.

---

## 22. Demo Script

A suggested 5 to 7 minute story that follows the brief:

1. **Intake (June):** a missed call and a voice note land in the inbox. Convert one for a returning farmer: field already saved in **acres** (show the bigha conversion).
2. **Rush (after rain):** 20 requests chase 8 tractors. Show the **fair queue**. A manager tries to move a cousin up: the **override requires a reason** and shows a flag. Show the group rate for the sarpanch's families.
3. **Never double-book:** try to assign a busy tractor: the system **rejects it with alternatives**.
4. **Field day:** on the operator app, record start meter, end meter, **area** and **photo**. The farmer confirms; show the **dispute** version (12 bigha vs 3 acres) being resolved with evidence.
5. **Bill:** auto-generated from recorded values, **no GST**, each acre and hour listed.
6. **Tools (August):** check out a sprayer with the ₹1,000 deposit; show a late return with a cracked tank and the **settlement statement**.
7. **Breakdown (March):** a harvester stops; the mechanic is alerted, upcoming jobs flip to **at risk**, waiting farmers are notified, and the **reaper follow-up** is suggested after harvest.
8. **Owner view:** dashboard of income vs running cost per machine, idle machines, **dues by village**, upcoming EMIs and service.
9. **Close:** "Every number on this screen traces back to a meter reading, a photo and a confirmation."

### Judging Talking Points

- **Rules enforced by the system**, not by people.
- **Evidence-based billing** that ends disputes.
- **Fairness** made visible and auditable.
- **Built for the real user:** low-literacy, patchy-network, Hindi-first.

---

## 23. Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Scope too large for one day | Incomplete demo | Strict P0 first; ship vertical slices |
| Scheduler complexity | Time sink | Start with simple earliest-free-slot; add travel and scoring later |
| Double-booking edge cases | Core promise broken | DB-level overlap constraint plus tests T1 to T4 |
| Ambiguous policy (who pays stuck time, late rate) | Wrong billing | Make configurable; state the assumption in the demo |
| Photo and camera issues on devices | Operator flow breaks | Fall back to file upload; test early on a real phone |
| No real SMS/WhatsApp access | Notifications not demonstrable | Mock adapter with a visible "message log" screen |
| Integration or deployment failure | Demo down | Deploy early; keep a local fallback and a recorded backup demo |
| Poor demo data | Weak story | Build the seed script early and rehearse with it |

---

## 24. Future Roadmap

- True offline-first operator app with conflict-free sync.
- GPS and telematics for live location and automatic hour counting.
- Real WhatsApp/IVR for missed calls and voice-note transcription (Hindi and regional languages).
- Payment gateway integration with UPI reconciliation.
- Weather and rainfall-triggered demand forecasting (for example, the 100 mm sowing trigger).
- Predictive maintenance from engine hours, diesel efficiency and breakdown history.
- Marketplace to rent out idle machines to neighbouring operators.
- Credit scoring for crop-linked credit terms.
- Integration with government subsidy and scheme portals.
- Multi-branch support.

---

## 25. Mentor Notes: Questions to Think Through

Work through these as a team before you code; the answers shape your schema and demo.

1. **The one rule that must never break:** no overlapping reservation on a machine, implement or operator. *Where in your system is it enforced, and what happens when two people click at the same moment?*
2. **Bundles:** a seed drill job needs three resources. *How will you make "all or nothing" true when booking them?*
3. **Time as data:** *How will you represent a reservation's time so that overlap can be checked as a single, simple condition?*
4. **Estimated vs actual:** the scheduler uses estimates, billing uses recorded facts. *Where does each live, and what happens when they differ?*
5. **Fairness:** *What exactly is your queue ordering rule, and what is the minimum evidence you need to log when it is overridden?*
6. **Disputes:** when the farmer and operator disagree, *whose number goes on the bill, and how is that decision recorded?*
7. **Money:** *Why should payments and bills be append-only, and how will you correct a mistake without editing history?*
8. **Service by usage:** *Where does a machine's engine-hour counter come from, and what stops a typo in a meter reading from corrupting it?*
9. **Late tool fees:** *What is your assumption for the late-day rate, and where is it configured?*
10. **What is your thin slice?** *If you had only three hours left, which end-to-end path (request → schedule → job → bill → dashboard) would you protect?*

---

## 26. Glossary

| Term | Meaning |
|---|---|
| **Bigha** | Local land unit; size varies by district, so it is converted to acres on entry |
| **Acre** | Canonical area unit in the system |
| **Rotavator** | Implement that breaks up soil for sowing |
| **Seed drill** | Implement that sows seeds in rows at the right depth |
| **Combine harvester** | Machine that cuts, threshes and cleans the crop in one pass |
| **Straw reaper** | Machine that collects crop residue after harvest (reduces stubble burning) |
| **Hour meter** | Gauge on a machine that records engine running hours |
| **Khata** | Traditional credit ledger |
| **Sarpanch** | Village head |
| **Mandi** | Crop market where farmers sell produce |
| **MSP** | Minimum Support Price for crops |
| **Kisan Samman Nidhi** | Government income-support scheme for farmers |
| **EMI** | Equated Monthly Instalment on a loan |
| **PWA** | Progressive Web App: a web app installable on a phone |
| **Override** | A manual, audited change to the default queue order |
| **Bundle** | The set of resources (machine, implement, operator) a job needs together |

---

*End of specification. Keep this document in the repository root as `SPEC.md` and update it as decisions are made during the hackathon.*
