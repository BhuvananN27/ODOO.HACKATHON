import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Action,
  day,
  dateTime,
  find,
  words,
  useDesk,
  LinkRow,
  Empty,
  Sheet,
  Warning,
  Tabs,
  rupee,
  dataOf,
  Stat,
  api,
  type Row,
} from "./elements";
import { isStaff } from "./Schedule";
const due = (r: Row) => Math.round((r.total - r.paid) * 100) / 100;
export function Money() {
  const { s, me, open, post } = useDesk(),
    [q, set] = useState(""),
    [tab, filter] = useState("all");
  const rows = [...s.invoices]
    .reverse()
    .sort((a,b)=>Number(due(b)>0)-Number(due(a)>0))
    .filter(
      (r) =>
        (tab === "all" || due(r) > 0) &&
        [find(s.learners, r.learnerId)?.name, r.stream, r.id]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    );
  return (
    <>
      <div className="op-bar">
        <input
          type="search"
          aria-label="Find invoice"
          placeholder="Search invoices"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
        <Tabs list={["all", "outstanding"]} set={filter} value={tab} />
      </div>
      {isStaff(me) && (
        <details>
          <summary>New invoice</summary>
          <form
            onSubmit={async (e) => {
              const d = dataOf(e),
                form = e.currentTarget;
              if (
                await post(
                  "invoices",
                  {
                    ...d,
                    learnerId: +d.learnerId,
                    fee: +d.fee,
                    government: +d.government,
                  },
                  "Invoice created",
                )
              )
                form.reset();
            }}
          >
            <div className="op-pair">
              <label>
                Learner
                <select name="learnerId" required>
                  {s.learners.map((p: Row) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Stream
                <select name="stream">
                  <option>Licence services</option>
                  <option>Extra lessons</option>
                </select>
              </label>
            </div>
            <div className="op-pair">
              <label>
                School fees (₹)
                <input type="number" name="fee" min="0" step=".01" required />
              </label>
              <label>
                Government fees (₹)
                <input
                  type="number"
                  name="government"
                  min="0"
                  step=".01"
                  required
                  defaultValue="0"
                />
              </label>
            </div>
            <Action>Create invoice</Action>
          </form>
        </details>
      )}
      <h3>
        {rows.length} invoices · {rupee(rows.reduce((a, r) => a + due(r), 0))}{" "}
        due
      </h3>
      {!rows.length&&<Empty>{q?"No invoices match your search.":tab==="all"?"No invoices yet.":"No outstanding invoices."}</Empty>}
      {rows.map((r) => (
        <LinkRow
          key={r.id}
          onClick={() => open("bill", r.id)}
          sub={
            "#" +
            r.id +
            " · " +
            r.stream +
            " · " +
            (r.createdAt ? dateTime(r.createdAt) : day(r.date, true))
          }
          extra={due(r) ? rupee(due(r)) + " due" : "Paid"}
        >
          {find(s.learners, r.learnerId)?.name}
        </LinkRow>
      ))}
    </>
  );
}
export function Payments() {
  const { s, open } = useDesk();
  const outstanding = s.invoices.filter((r: Row) => r.total > r.paid);
  const recent = [...s.payments].reverse();
  return (
    <>
      <h2>
        Outstanding balances ·{" "}
        {rupee(
          outstanding.reduce((n: number, r: Row) => n + r.total - r.paid, 0),
        )}
      </h2>
      {!outstanding.length && <Empty>All invoices are settled.</Empty>}
      {outstanding.map((r: Row) => (
        <LinkRow
          key={r.id}
          onClick={() => open("bill", r.id)}
          sub={`Invoice #${r.id} · ${day(r.date, true)}`}
          extra={rupee(r.total - r.paid)}
        >
          {find(s.learners, r.learnerId)?.name}
        </LinkRow>
      ))}
      <h2>Payment history</h2>
      {!recent.length && <Empty>No payments recorded yet.</Empty>}
      {recent.map((p: Row) => (
        <LinkRow
          key={p.id}
          onClick={() => open("bill", p.invoiceId)}
          sub={`${p.paidAt ? dateTime(p.paidAt) : day(p.date, true)} · Invoice #${p.invoiceId} · ${p.method}`}
          extra={rupee(p.amount)}
        >
          {find(s.learners, p.learnerId)?.name}
        </LinkRow>
      ))}
    </>
  );
}
export function Bill() {
  const [review, setReview] = useState<{
    amount: number;
    method: string;
    paid: number;
  } | null>(null);
  const [recorded, setRecorded] = useState("");
  const { s, modal, post, me } = useDesk(),
    r = find(s.invoices, modal!.id)!;
  return (
    <Sheet title={"Invoice #" + r.id} sub="FirstGear / Pune">
      <article className="op-print">
        <h2>FirstGear</h2>
        <p>
          Driving school · Pune · Invoice #{r.id} · {day(r.date, true)}
        </p>
        <h3>{find(s.learners, r.learnerId)?.name}</h3>
        <LinkRow extra={rupee(r.fee)}>{r.stream}</LinkRow>
        <LinkRow extra={rupee(r.gst)}>GST on school fee</LinkRow>
        <LinkRow extra={rupee(r.government)}>Government fees</LinkRow>
        <LinkRow extra={rupee(r.total)}>Total</LinkRow>
        {s.payments
          .filter((p: Row) => p.invoiceId === r.id)
          .map((p: Row) => (
            <LinkRow key={p.id} extra={"−" + rupee(p.amount)}>
              {p.method} · {p.paidAt ? dateTime(p.paidAt) : day(p.date, true)}
            </LinkRow>
          ))}
        <LinkRow extra={rupee(due(r))}>Balance</LinkRow>
        <small>
          Demo tax assumptions · {s.config.gst}% school GST, government fees
          excluded. Confirm before real use.
        </small>
      </article>
      {recorded && <p role="status">{recorded}</p>}
      <button onClick={() => window.print()}>Print invoice</button>
      {isStaff(me) && due(r) > 0 && (
        <form
          key={r.paid}
          onChange={() => setReview(null)}
          onSubmit={async (e) => {
            const d = dataOf(e);
            setRecorded("");
            if (
              !review ||
              review.amount !== +d.amount ||
              review.method !== d.method ||
              review.paid !== r.paid
            ) {
              setReview({ amount: +d.amount, method: d.method, paid: r.paid });
              return;
            }
            const saved = await post("payments", {
              invoiceId: r.id,
              amount: review.amount,
              method: review.method,
              expectedPaid: review.paid,
            });
            if (saved) {
              setReview(null);
              setRecorded(
                rupee(review.amount) + " recorded by " + review.method + ".",
              );
            }
          }}
        >
          <h3>Collect instalment</h3>
          <p>Demo gateway · Records payment only.</p>
          <div className="op-pair">
            <label>
              Amount (₹)
              <input
                name="amount"
                type="number"
                step=".01"
                min=".01"
                max={due(r)}
                defaultValue={r.paid ? due(r) : Math.ceil(r.total * 50) / 100}
                required
              />
            </label>
            <label>
              Method
              <select name="method">
                <option>UPI</option>
                <option>Cash</option>
                <option>Card</option>
              </select>
            </label>
          </div>
          {review && review.paid === r.paid ? (
            <>
              <p role="status">
                Record {rupee(review.amount)} by {review.method} for{" "}
                {find(s.learners, r.learnerId)?.name}? Remaining balance will be{" "}
                {rupee(due(r) - review.amount)}.
              </p>
              <Action>Record payment</Action>
            </>
          ) : (
            <Action>Review payment</Action>
          )}
        </form>
      )}
    </Sheet>
  );
}
export function Payroll() {
  const { s } = useDesk(),
    [month, set] = useState(s.today.slice(0, 7));
  const { data, error } = useQuery({
    queryKey: ["opreport", "payroll", month],
    queryFn: () => api("payroll?month=" + month),
    enabled: !!month,
  });
  return (
    <>
      <input
        type="month"
        value={month}
        aria-label="Payroll month"
        onChange={(e) => set(e.target.value)}
      />
      {error && <Warning>{error.message}</Warning>}
      {data && (
        <>
          <h3>
            Total payroll ·{" "}
            {rupee(data.reduce((a: number, r: Row) => a + r.pay, 0))}
          </h3>
          {data.map((r: Row) => (
            <LinkRow
              key={r.instructorId}
              sub={r.hours + " h × " + rupee(r.rate)}
              extra={rupee(r.pay)}
            >
              {r.name}
            </LinkRow>
          ))}
        </>
      )}
    </>
  );
}
function exportCSV(r: Row) {
  const rows = [
    ["Group", "Name", "Amount / count", "Breakdowns / utilisation (%)"],
    ...[
      "income",
      "receivables",
      "passed",
      "firstAttempts",
      "enquiries",
      "enrolled",
    ].map((k) => [r.range, k, r[k]]),
    ...["byCourse", "byStream", "byMethod"].flatMap((k) =>
      Object.entries(r[k]).map(([name, v]) => [k, name, v]),
    ),
    ...r.vehicles.map((v: Row) => ["Fleet", v.name, v.cost, v.breakdowns]),
    ...r.instructors.map((i: Row) => ["Hours", i.name, i.hours, i.utilisation]),
  ];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        rows
          .map((row) =>
            row
              .map((x: any) => '"' + String(x).replace(/"/g, '""') + '"')
              .join(","),
          )
          .join("\r\n"),
      ],
      { type: "text/csv" },
    ),
  );
  a.download = "FirstGear-" + r.range + "-" + r.to + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const percent = (n: number, d: number) =>
  d ? Math.round((n * 100) / d) + "%" : "—";
export function Report({ token }: { token?: string }) {
  const { s, post, notify } = useDesk(),
    [range, set] = useState("month");
  const { data: r, error } = useQuery({
    queryKey: ["opreport", range, token],
    queryFn: () =>
      api(
        token
          ? "share/" + encodeURIComponent(token)
          : "analytics/summary?range=" + range,
      ),
  });
  const url = (t: string) =>
    location.origin + location.pathname + "#/share/" + t;
  return (
    <>
      {!token && (
        <div className="op-bar">
          <Tabs list={["day", "week", "month"]} set={set} value={range} />
          <div className="op-bar">
            <button disabled={!r} onClick={() => exportCSV(r)}>
              Export CSV
            </button>
            <Action
              click={() =>
                void post("shares", { range }, "Read-only link created below")
              }
            >
              Share report
            </Action>
          </div>
        </div>
      )}
      {!token &&
        [...s.shares]
          .reverse()
          .filter((a) => !a.revoked)
          .map((a) => (
            <div key={a.id} className="op-bar">
              <a target="_blank" rel="noreferrer" href={url(a.token)}>
                Read-only link #{a.id} · expires {day(a.expires, true)} ↗
              </a>
              <div className="op-bar">
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(url(a.token));
                      notify("Link copied");
                    } catch {
                      prompt("Copy link", url(a.token));
                    }
                  }}
                >
                  Copy
                </button>
                <Action
                  primary={false}
                  click={() => void post("shares/" + a.id + "/revoke")}
                >
                  Revoke
                </Action>
              </div>
            </div>
          ))}
      {error ? (
        <Warning>{error.message}</Warning>
      ) : !r ? (
        <p>Loading report…</p>
      ) : (
        <>
          <h3>
            {words(r.range)} · {day(r.from, true)} – {day(r.to, true)}
          </h3>
          <div className="op-stats">
            <Stat label="Income">{rupee(r.income)}</Stat>
            <Stat label="Total receivables">{rupee(r.receivables)}</Stat>
            <Stat label="First attempt pass">
              {percent(r.passed, r.firstAttempts)}
            </Stat>
            <Stat label="Enrolment rate">
              {percent(r.enrolled, r.enquiries)}
            </Stat>
          </div>
          <div className="op-columns op-summary">
            <section>
              {["Course", "Stream", "Method"].map((k) => (
                <div key={k}>
                  <h3>Income by {k.toLowerCase()}</h3>
                  {Object.entries(r["by" + k]).map(([name, sum]) => (
                    <div key={name} className="op-chart">
                      <div className="op-bar">
                        {name}
                        <strong>{rupee(Number(sum))}</strong>
                      </div>
                      <i style={{ width: percent(Number(sum), r.income) }} />
                    </div>
                  ))}
                  {!r.income && <Empty>No payments in this period.</Empty>}
                </div>
              ))}
              <h3>Enquiry funnel</h3>
              <p>
                {r.enquiries} enquiries → {r.enrolled} enrolments
              </p>
              <h3>Instructor utilisation</h3>
              {r.instructors.map((v: Row) => (
                <LinkRow
                  key={v.name}
                  extra={v.hours + " h · " + v.utilisation + "%"}
                >
                  {v.name}
                </LinkRow>
              ))}
            </section>
            <section>
              <h3>Fleet costs & breakdowns</h3>
              <div className="op-fleet-totals">
                <strong>
                  {rupee(
                    r.vehicles.reduce((sum: number, v: Row) => sum + v.cost, 0),
                  )}
                </strong>{" "}
                running costs ·{" "}
                {r.vehicles.reduce(
                  (sum: number, v: Row) => sum + v.breakdowns,
                  0,
                )}{" "}
                breakdown events
              </div>
              {r.vehicles.map((v: Row) => (
                <LinkRow
                  key={v.name}
                  sub={
                    v.breakdowns +
                    (v.breakdowns === 1 ? " breakdown" : " breakdowns")
                  }
                  extra={rupee(v.cost)}
                >
                  {v.name}
                </LinkRow>
              ))}
            </section>
          </div>
        </>
      )}
    </>
  );
}
