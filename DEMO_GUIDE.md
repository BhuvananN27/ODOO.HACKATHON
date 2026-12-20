# FirstGear judging guide

Open [the audited local demo](http://127.0.0.1:4174/#/login). This instance uses the production web build with a demo-mode API on loopback. Its own SQLite file is `data/judging-school.sqlite`. No real customer data, identification documents or money should be used. Repeating a save changes this demo database.

## Five-minute walkthrough

1. **Show the school.** Open [FirstGear](http://127.0.0.1:4174/). Try Next scene, choose a course and open Enquire. Visitors need an account. Return to [Sign in](http://127.0.0.1:4174/#/login) and choose **Admin & Owner** for the walk-in flow. Dismiss the optional notification request.
2. **Recover a breakdown.** Under Garage select Car 7, then List. Only if it has future lessons, use Report breakdown. Read the suggested moves and confirm once. Open Outbox to show the queued changes and Audit log to see who made them. On an already changed roster, show the saved result. Plan and List work without live 3D.
3. **Book a lesson.** Under Enquiries → New enquiry, use a unique fictional name and ten synthetic digits. Save, open that enquiry, select Book trial lesson, choose an available slot next week and confirm. Reopen the enquiry, sign with a test mark, confirm enrolment and book a lesson. Find it in Schedule. Refresh to prove persistence.
4. **Explain the record.** Search Billing for that learner. Check the invoice, enter an instalment, review the payment, then confirm it once. Read the new balance. This records a transaction locally. No funds move.
5. **Switch roles.** Sign out first. Show Instructor → My shift and Learner → Practice test. The default learner has their own records. The Officer desk covers enquiries, documents and licences. Parent access requires an account linked to a learner. Admin & Owner opens the owner view, including reports, payroll and revocable aggregate snapshots.

## Show the database safely

From the project root in PowerShell with Node 24, run this before and after saving an enquiry or booking.

```powershell
node art/show-school.mjs
```

It opens the judging file read-only. Show the SQLite table names, counts and reservation index. The schools table holds one JSON document containing the business records. Each active lesson can occupy several 15-minute slots including its buffer. The slot count need not equal the lesson count. Avoid displaying raw schools, meta, sessions, files or the full audit payload on a projector.

## Restart only if offline

The URL above serves the built client and API together. If it is already running, reuse the tab. To restart from the project root in a new PowerShell with Node 24 after stopping this demo, use

```powershell
$env:NODE_ENV = "development"
$env:HOST = "127.0.0.1"
$env:PORT = "4174"
$env:DATA_PATH = "data/judging-school.sqlite"
node --import tsx apps/api/server.ts
```

The separate Vite workspace normally uses port 5174 and proxies to 4100. Its default database is `data/school.sqlite`. Keep the two demos in separate browser profiles or sign out when switching. Cookies on the same host can be shared across ports. [Release checklist](AUDIT.md) · [Production provisioning](DEPLOY.md).
