# FirstGear release audit

Reviewed main at 6e2067b and the changes in this working tree on Node 24.24.0, Windows and Chrome. The local tag `audit-baseline-6e2067b` preserves the starting point. No remote deployment, production account changes, destructive migrations or resets of existing schools were performed.

## A. Overall assessment

**Suitable for a supervised hackathon using sample data. NOT READY FOR PRODUCTION.** The core school workflows and the built server were exercised locally. Real payment settlement, outbound delivery and RTO processing are outside this implementation. Internet-facing hosting, access to production secrets, backup restoration, data retention and capacity remain unverified. See the [judging guide](DEMO_GUIDE.md) for the running isolated demo.

### How it fits together

- Vite serves React and TypeScript in development. The production Fastify process serves the build and APIs on the same origin. The landing tour uses local artwork, a lazy 3D scene and a reduced-motion fallback. The access page reads the public catalog and session. Authenticated hash routes load the appropriate workspace.
- React Query reads session, role-scoped school state and notifications. The common client in `apps/web/src/ops/elements.tsx` sends JSON to `/api/v1` and `/api/admin`. The browser refreshes school state after mutations. Public enquiry submission has its own request path. Notifications use browser permissions, an optional service worker and local sound.
- Fastify handles signed session cookies, validation and request limits. `app.ts`, `actions.ts`, `views.ts`, instructor and officer handlers, plus `packages/shared` implement access decisions and school rules. Service integrations include browser geolocation and map resources. The outbox and fee ledger are local. No external delivery or financial transaction was attempted.
- SQLite with better-sqlite3, Drizzle and WAL stores a single school JSON aggregate under an integer primary key. Separate tables hold files by integer ID, signed-session records keyed by token, metadata keyed by name and buffered lesson slots. Three unique constraints prevent a learner, vehicle or instructor occupying the same 15-minute slot twice. Immediate transactions cover business updates and reservation changes. Most relationships live inside JSON and rely on application validation. SQL foreign keys do not enforce those references. Files and sessions must be protected together with the database and WAL.
- The [route inventory](INTERIOR_PROGRESS.md) and [captured results](verification/interior/after/checks.json) cover the public pages, 18 owner destinations, 16 administrator destinations, seven officer destinations, four instructor destinations, five learner destinations and four parent destinations. Admin & Owner in the seeded login opens the owner account. Separate administrator and parent accounts were created only in the test schools.

## B. Findings and changes

|Severity|Area and cause|Implemented change|Verification|
|---|---|---|---|
|High|Production initialization in `apps/api/store.ts` and `app.ts` inherited synthetic users and demo sign-in defaults.|New production schools start empty. Seeded passwords, role shortcuts and seeded sessions require explicit demo mode. Existing records remain intact. Development defaults to loopback.|Fresh production database and existing seeded-database restart tests, plus production browser startup.|
|High|The first owner setup route was available by default. Registration could consume the first user slot.|Locked first setup behind operator opt-in for production. Blocked premature registration and overlapping pending email use in the legacy flow. The UI explains locked setup.|Setup disabled, registration conflict, enabled setup, second setup refused, restart and real login.|
|High|Reset or suspension could leave reusable sessions. Pending accounts could reach additional reads.|Revoke sessions inside the write transaction, restrict owner status changes, preserve a last owner and gate operational reads behind approval. Use Secure cookies in production.|Password reset regression, suspend then reactivate regression, access tests and signed-cookie logout across restarts. Last-owner guard reviewed separately.|
|High|Dependency advisories in the production ORM and development image tool.|Updated Drizzle ORM to 0.45.4 and Sharp to 0.35.6 in the manifest and lockfile.|Full npm audit returned zero known findings. SQLite tests and Sharp screenshot generation ran.|
|High|Two operators could submit against one displayed balance in `Money.tsx` and `actions.ts`.|Review amount, method, learner and remaining balance. Compare reviewed paid amount inside the transaction and refresh after conflicts.|Two simultaneous requests returned 200 and 409. Verified one additional payment and the correct balance. Browser recorded and displayed an instalment.|
|High|File validation trusted the declared type and base64 shape.|Shared bounded validation checks canonical encoding, PNG/JPEG structure markers and PDF markers. Incident attachments accept images only. Downloads remain scoped attachments.|Empty and mismatched input rejected. A real PNG round-tripped byte for byte. Instructor access refused. Signature and incident fixtures updated.|
|Medium|Removed lessons could leave occupied slots in `store.ts`.|Delete retired lesson IDs inside the same transaction before reindexing.|Reservation counts after deletion, injected rollback and actual SQLite write refusal with clean retry on a temporary database.|
|Medium|Error logging and audit serialization could include unneeded details. A background write error could break the reminder cycle.|Use limited error metadata, omit sensitive fields in the general mutation log and retry scheduled work on the next tick. Added response restrictions and HTTPS HSTS.|Generic failure response and no issued session on a rejected write. Header and notification tests. A full 30-minute failure cycle was not timed.|
|Medium|Owner links fell back to Overview. Officer navigation advertised staff-only data.|Restored owner routes in `Ops.tsx` and aligned officer navigation with its existing role-scoped data and actions. Staff workflows remain available to owners and administrators.|Reproduced broken garage navigation first. Then checked all role destinations and account deep-link reload.|
|Medium|The fixed notification prompt intercepted navigation and collided with header controls. Light-mode receipts obscured rows.|Placed the prompt in document flow, restored a normal header when visible and gave invoices explicit foreground and background colors.|Desktop, tablet and phone workflow checks, overlap assertion and visual inspection of the receipt.|
|Medium|Active tabs, schedule controls and several status labels had low contrast.|Darker light-mode text for pale surfaces while keeping the existing bright action fills in `morning.css`.|Initial axe contrast findings, then zero violations on six sampled views.|
|Medium|Shared requests could wait indefinitely or accept invalid responses. Static file reads were synchronous and missing assets could return HTML.|20-second shared client deadline, invalid JSON handling and uncertain-save guidance. Stream files, send 404 for missing assets and reuse one admin read.|Real delayed session request, retry against the running API, SVG response, missing asset, deep link, and public tour.|
|Low|Verification scripts and local addresses had drifted from the current product.|Updated browser controls, timing, account gate, isolated Chrome checks and guides. Test-only logins use generated passwords.|Role suite, tour, accessibility and production browser checks. Read-only judging query verified.|

## C. Security assessment

The checks combined defensive code review, package auditing and authorized regression tests against isolated schools. The application uses salted scrypt password hashing, time-limited database sessions, signed HttpOnly SameSite cookies, JSON-only write requests, cross-site request rejection, role checks, scoped views, schema validation and parameterized database operations. Production cookies are Secure. API responses are marked no-store. Frame, object, form and browser permissions restrictions were added. References used for review include the [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [HTTP header guidance](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html).

**Remaining boundaries**

- Public setup must stay disabled. Provision privately and test a non-demo owner before switching an existing volume. Explicitly enabling demo mode restores powerful shortcuts. The API still supports administrative approval of owner registration requests by design. Confirm the trusted approver policy before a real rollout.
- The CSP restricts selected capabilities. It does not establish a complete script allowlist. Validate proxy trust, HTTPS redirects, secret management, log access and retention at the target host. Previous records were not scrubbed. No service-wide penetration test, live credential audit or formal assurance of every access path was performed.
- File checks establish format markers only. Add scanning or quarantine and retention controls before collecting real identity records. Protect the SQLite directory, backups and signing material. Shared report URLs grant access until revoked or expired.
- The reviewed-balance parameter remains optional for compatible clients. Require idempotency keys and reconciliation before accepting real money. Server-side rate limits are process-local. Account recovery is staff-assisted.

## D. Functional verification

|Executed check|Observed result|
|---|---|
|Vitest, all nine suites, one worker|69 passed, zero failed. Includes shared rules, API, accounts, instructor, officer, registration, fleet, notifications and readiness regressions.|
|Role browser suite at 1440, 768 and 390 px|All three passed. Includes account navigation and refresh, role switching, instructor dialog keyboard dismissal and layout checks. Desktop also exercised breakdown reassignment, walk-in enquiry, trial, signature, enrolment, booking, billing search, payment review, sharing and revocation, practice grading, assessment and parent feedback.|
|Built public tour at 390, 768, 1366, 1440 and 1920 px|Passed. Exercised three interactive widths, reduced motion and unavailable WebGL. The visitor reached signup, registered through the real API, submitted the actual enquiry form, then the owner found the lead and used the roster filter.|
|Built role inventory|57 route/role combinations at two widths, 114 captures. No recorded routing mismatch, unexpected alert, HTTP error, page exception or document-width overflow. Screenshots precede the last contrast-only changes.|
|Targeted axe checks in Chrome|Intro, account gate, login, owner day, booking and garage plan passed the selected WCAG A/AA checks after correction.|
|Production-mode Fastify and Chrome|Fresh private setup, invalid short password, refresh, empty owner dashboard, assets, health, logout, delayed API error and retry passed on loopback.|
|Build|TypeScript and Vite succeeded. A large-chunk warning remains.|

**Earlier failures and scope.** An initial run during dependency replacement failed to import five suites. A clean rerun passed the original 63 tests. Browser failures exposed routing and notification obstruction. Older checks assumed public enquiry submission before sign-in and outdated navigation. The first production probe used a separate HTTP request client that returned 401 for a Secure browser session on loopback. The corrected check performs authenticated reads through the actual Chrome page without weakening cookie settings. The initial contrast failures were retested on the built CSS. No failed result was counted as a pass.

The tests include duplicate reservations, cancellation thresholds, stale proposals, expired documents, invalid dates, registration approval, one-use invitations, role scoping, document download, vehicle deactivation, notification deduplication, report revocation and simulated write failures. No claim is made for every permutation of every button, all sorting and export paths, OS notification delivery, printer behavior, external map availability, physical mobile devices, Safari/Firefox, screen readers, exhaustive JPEG/PDF compatibility, network loss mid-write, long-running memory behavior or sustained multi-user load. Those require further targeted runs, devices, services or a staging environment.

## E. Performance

The local public tour measured first-view LCP between 504 and 904 ms and cumulative layout shift below 0.003 across five Chrome viewports. Observed resource transfer was about 0.78 MB on fallback views and 3.30 MB on live 3D views. These are local observations, not internet performance targets. Fifteen sequential empty-school state requests from Chrome took a median 22 ms and maximum 211 ms on the final startup run, including browser automation overhead.

The final build reports 395.23 kB entry JS, 434.70 kB operations JS and a 936.75 kB 3D-related chunk before gzip. The corresponding gzip sizes are 133.80, 124.18 and 254.30 kB. The build warning is retained. Streaming avoids buffering complete assets on each request. Admin reads avoid redundant JSON parsing. Whole-school reads and cloning, synchronous SQLite and scrypt, a 60-second state refresh and 10-second notification polling warrant load testing with representative records. Profile the 3D path on constrained devices before enabling it broadly.

## F. Deployment checklist

|Gate|Status|
|---|---|
|Node 24 production build and local startup|Passed. See [deployment instructions](DEPLOY.md).|
|Environment and secrets|Local synthetic setup verified. Host values, secret rotation and proxy trust remain operator checks.|
|Database|Transactions, rollback, slot uniqueness and restart persistence passed. Confirm volume ownership, backup, restore and retention on the target host.|
|Auth and permissions|Sampled roles, approval, expiration-related rules, reset, suspension and logout tested. Review the registration approver policy.|
|API and failure handling|Real local API reads and writes passed. Timeout recovery and failed writes tested. Monitor and alert on failures in staging.|
|Browser errors and responsive behavior|No uncaught page errors or unexpected HTTP failures in completed browser flows. Full console-warning review and physical-device coverage remain open.|
|Critical school workflows|Passed locally with synthetic data. External payments, messaging and RTO services remain simulated.|
|Public deployment|Pending HTTPS, private provisioning, backups, data governance, monitoring, capacity and service acceptance. Nothing was published.|

## G. Final verdict

**NOT READY FOR PRODUCTION.** Use the isolated local demonstration. The verified school workflows are suitable for judges. Real users and identity documents require the deployment and data-protection gates above, plus a deliberate decision about which simulated services must be integrated.
