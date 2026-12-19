import { useState, useRef, lazy, Suspense } from "react";
import { TriangleAlert, ArrowRight, Plus, ChevronRight } from "lucide-react";
import {
  Action,
  day,
  dateTime,
  find,
  words,
  useDesk,
  LinkRow,
  Empty,
  Warning,
  Tabs,
  Sheet,
  Stat,
  rupee,
  dataOf,
  type Row,
} from "./elements";
import { LessonRow } from "./Schedule";
import {
  calendarDaysBetween,
  deadlineStatus,
  utc,
} from "../../../../packages/shared/rules";
import "./garage.css";
const Fleet = lazy(() => import("../Fleet"));
const dates = ["rc", "insurance", "puc", "service"];
const papers = ["rc", "insurance", "puc"];
const dateLabels: Record<string, string> = {
  rc: "Registration",
  insurance: "Insurance",
  puc: "Pollution certificate",
  service: "Service",
};
const fmtStatus = (v: Row) =>
  v.active === false || v.status === "retired"
    ? "Inactive"
    : v.status === "broken_down"
      ? "Broken down"
      : v.status === "in_garage"
        ? "Maintenance"
        : words(v.status);
const deadlines = (vehicles: Row[], today: string) =>
  vehicles
    .filter((v) => v.status !== "retired" && v.active !== false)
    .flatMap((v) =>
      dates.map((k) => ({
        v,
        k,
        status: deadlineStatus(v[k], today),
        date: v[k] as string,
      })),
    )
    .filter(
      (d) =>
        d.status !== "valid" && !(d.k === "service" && d.status === "missing"),
    )
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
const dateNote = (value: string, today: string) => {
  if (!value) return "Date missing";
  const days = calendarDaysBetween(today, value);
  return days < 0
    ? -days + " d overdue"
    : days === 0
      ? "Due today"
      : days === 1
        ? "Tomorrow"
        : "In " + days + " days";
};

function Deadlines({
  vehicles,
  select,
  compact = false,
}: {
  vehicles: Row[];
  select: (id: number, key: string) => void;
  compact?: boolean;
}) {
  const { s, go } = useDesk();
  const [kind, setKind] = useState("all");
  const all = deadlines(vehicles, s.today);
  const items = all.filter((x) => kind === "all" || x.k === kind);
  return (
    <section className="bay-deadlines">
      <div className="bay-heading">
        <h3>{compact ? "Due within 30 days" : "Renewals & service"}</h3>
        {compact ? (
          <button type="button" onClick={() => go("fleetAlerts")}>
            View alerts <ArrowRight size={15} />
          </button>
        ) : (
          <select
            aria-label="Filter deadlines"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
          >
            <option value="all">All deadlines</option>
            {dates.map((k) => (
              <option key={k} value={k}>
                {dateLabels[k]}
              </option>
            ))}
          </select>
        )}
      </div>
      {!compact && (
        <p>
          Active vehicles with missing or expired documents, or deadlines in the
          next 30 days.
        </p>
      )}
      {!items.length ? (
        <Empty>No matching deadlines to review.</Empty>
      ) : (
        items
          .slice(0, compact ? 3 : undefined)
          .map(({ v, k, date, status }) => (
            <button
              className="bay-due"
              key={v.id + k}
              type="button"
              onClick={() => select(v.id, k)}
            >
              <span>
                <b>{v.name}</b> · {dateLabels[k]}
                <small>{v.plate}</small>
              </span>
              <span data-late={status !== "due_soon"}>
                {dateNote(date, s.today)}
                {date && <small>{day(date, true)}</small>}
              </span>
              <ChevronRight size={16} />
            </button>
          ))
      )}
    </section>
  );
}

function Recovery({ b }: { b: Row }) {
  const { s, post, open, go, busy, error } = useDesk();
  const [before, setBefore] = useState<Map<number, Row>>();
  const items = b.items as Row[];
  const missing = items.filter((row) => !row.vehicleId).length;
  const moving = items.length - missing;
  const source = find(s.vehicles, b.vehicleId);
  async function apply() {
    setBefore(
      new Map(
        items.flatMap((row) => {
          const lesson = find(s.lessons, row.lessonId);
          return lesson ? [[row.lessonId, lesson]] : [];
        }),
      ),
    );
    await post(
      "reassignments/" + b.id + "/apply",
      {},
      items.length ? "Plan applied · Check the outbox" : "Review recorded",
    );
  }
  const latest = b.applied ? "Recovery recorded" : "Review changes";
  return (
    <section
      className="bay-recovery"
      data-applied={b.applied}
      aria-label="Breakdown reassignment"
    >
      <div className="bay-heading">
        <div>
          <div className="op-kicker">
            {source?.name} · {b.reason} ·{" "}
            {b.reportedAt ? dateTime(b.reportedAt) : day(b.date, true)}
          </div>
          <h2 role="status">{latest}</h2>
        </div>
        <div className="bay-count">
          <b>{moving}</b> {b.applied ? "moved" : "proposed"} · <b>{missing}</b>{" "}
          need help
        </div>
      </div>
      <p>
        {!items.length
          ? "No upcoming lessons need moving."
          : b.applied
            ? "The vehicle stays out of service. Check the outbox for notices."
            : "Review each change below. Confirmation rechecks availability, updates matched lessons and queues notices."}
      </p>
      {!!missing && (
        <Warning>
          Unmatched lessons keep their original booking.{" "}
          {b.applied
            ? "Follow up directly to arrange another time."
            : "Confirmation queues a rescheduling request for each affected learner."}
        </Warning>
      )}
      <div key={String(b.applied)} className="bay-changes">
        {items.map((r, i) => {
          const l = find(s.lessons, r.lessonId);
          const old = b.applied ? before?.get(r.lessonId) : l;
          return (
            <article
              key={r.lessonId}
              style={{ animationDelay: Math.min(i, 5) * 58 + "ms" }}
              data-missing={!r.vehicleId}
            >
              <div>
                <strong>
                  {find(s.learners, l?.learnerId)?.name ||
                    "Lesson record unavailable"}
                </strong>
                <small>
                  {day(r.date || l?.date)} ·{" "}
                  {l?.kind ? words(l.kind) : "Lesson"}
                </small>
              </div>
              <div>
                <small>{b.applied ? "Previous" : "Current"}</small>
                <b>
                  {source?.name}
                  {old?.time && " · " + old.time}
                </b>
                {old && (
                  <small>{find(s.instructors, old.instructorId)?.name}</small>
                )}
              </div>
              <ArrowRight aria-hidden size={18} />
              <div className="bay-destination">
                <small>{b.applied ? "Recorded" : "Proposed"}</small>
                {r.vehicleId ? (
                  <>
                    <b>
                      {find(s.vehicles, r.vehicleId)?.name} · {r.time}
                    </b>
                    <small>{find(s.instructors, r.instructorId)?.name}</small>
                  </>
                ) : (
                  <b>Unresolved</b>
                )}
              </div>
              <div className="bay-reasons">
                {r.reasons.join(" · ")}
                {!!r.alternatives?.length && (
                  <small>
                    Other times checked · {r.alternatives.join(", ")}
                  </small>
                )}
              </div>
              <button
                type="button"
                disabled={busy || !l}
                onClick={() => open("lesson", r.lessonId)}
              >
                View lesson
              </button>
            </article>
          );
        })}
      </div>
      {error && <Warning>{error}</Warning>}
      <div className="bay-actions">
        {b.applied ? (
          <button className="op-hot" type="button" onClick={() => go("outbox")}>
            View outbox →
          </button>
        ) : (
          <>
            <Action
              primary={false}
              click={() =>
                void post(
                  "reassignments/" + b.id + "/refresh",
                  {},
                  "Proposal refreshed",
                )
              }
            >
              Refresh proposal
            </Action>
            <Action click={apply}>
              {items.length
                ? moving
                  ? "Confirm reassignment"
                  : "Confirm rescheduling notices"
                : "Confirm review"}
            </Action>
          </>
        )}
      </div>
    </section>
  );
}
function DateField({
  name = "date",
  title = "Date",
  value,
  required = true,
}: {
  name?: string;
  title?: string;
  value?: string;
  required?: boolean;
}) {
  return (
    <label>
      {title}
      <input type="date" name={name} defaultValue={value} required={required} />
    </label>
  );
}
function Times({ usage = false }: { usage?: boolean }) {
  return (
    <div className="op-pair">
      <label>
        Time
        <input type="time" name="time" required />
      </label>
      {usage && (
        <label>
          End
          <input type="time" name="end" required />
        </label>
      )}
    </div>
  );
}
function Cost() {
  return (
    <label>
      Cost (₹)
      <input type="number" name="cost" min="0.01" step="0.01" required />
    </label>
  );
}
function BayPlan({
  vehicles,
  id,
  pick,
  targets,
}: {
  vehicles: Row[];
  id: number | undefined;
  pick: (n: number) => void;
  targets: number[];
}) {
  return (
    <div className="op-bays" role="group" aria-label="Workshop plan">
      {vehicles.map((v) => {
        const fault = v.status !== "operational";
        const transfer = targets.includes(v.id);
        return (
          <button
            key={v.id}
            className={fault ? "fault" : transfer ? "transfer" : ""}
            aria-pressed={id === v.id}
            aria-label={
              v.name +
              ", " +
              words(v.status) +
              (transfer ? ", reassignment destination" : "")
            }
            onClick={() => pick(v.id)}
          >
            <svg viewBox="0 0 52 84" fill="currentColor" aria-hidden="true">
              {v.type === "scooter" ? (
                <>
                  <path d="M22 3h8v75h-8zM7 21h38v5H7z" />
                  <circle cx="26" cy="16" r="5" fill="#fff5cc" />
                  <rect x="15" y="12" width="22" height="26" rx="9" />
                  <rect x="16" y="41" width="20" height="34" rx="9" />
                  <rect
                    x="19"
                    y="44"
                    width="14"
                    height="24"
                    rx="6"
                    fill="#212b37"
                  />
                </>
              ) : (
                <>
                  <path d="M8 17Q8 5 17 4H35Q44 5 44 17V73Q44 80 36 80H16Q8 80 8 73Z" />
                  <path
                    d="M11 24Q26 19 41 24L37 36H15ZM12 66L15 57H37L40 66Q26 71 12 66ZM11 29L14 37V54L11 62ZM41 29L38 37V54L41 62Z"
                    fill="#182533"
                  />
                  <path
                    stroke="#fff"
                    strokeOpacity=".53"
                    strokeWidth="2"
                    d="M11 18L15 11H36M16 25L12 30M20 26L15 33M17 42V52M13 69H39"
                  />
                  <path
                    opacity=".15"
                    fill="#12354e"
                    d="M32 6Q44 5 44 17V73Q44 80 36 80H31Q40 78 40 72V17Q40 10 32 6Z"
                  />
                  <path d="M4 29h7v4H4zM41 29h7v4h-7z" />
                  <path stroke="#dc4e28" strokeWidth="3" d="M11 75h7m16 0h7" />
                  <path stroke="white" strokeWidth="3" d="M11 12h8m14 0h8" />
                </>
              )}
            </svg>
            {fault ? "! " : transfer ? "→ " : ""}
            <span>{v.name.replace("Scooter ", "S")}</span>
          </button>
        );
      })}
    </div>
  );
}
function RegisterVehicle({ added }: { added: (id: number) => void }) {
  const { post } = useDesk();
  return (
    <form
      className="bay-register"
      onSubmit={async (e) => {
        const result = await post("admin/vehicles", dataOf(e), "Vehicle added");
        if (result?.id) added(result.id);
      }}
    >
      <h2>Register vehicle</h2>
      <div className="op-pair">
        <label>
          Registration number
          <input name="registration" required maxLength={20} />
        </label>
        <label>
          Brand
          <input name="make" required maxLength={60} />
        </label>
      </div>
      <div className="op-pair">
        <label>
          Model
          <input name="model" required maxLength={60} />
        </label>
        <label>
          Vehicle nickname
          <input name="display_name" maxLength={60} />
        </label>
      </div>
      <div className="op-pair">
        <label>
          Vehicle type
          <select name="type">
            <option value="car">Car</option>
            <option value="scooter">Scooter</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label>
          Transmission
          <select name="transmission">
            <option>Manual</option>
            <option>Automatic</option>
          </select>
        </label>
      </div>
      <div className="op-pair">
        <label>
          Fuel type
          <select name="fuel_type">
            <option>Petrol</option>
            <option>Diesel</option>
            <option>Electric</option>
            <option>Hybrid</option>
          </select>
        </label>
        <label>
          Colour
          <input name="colour" maxLength={40} />
        </label>
      </div>
      <div className="op-pair">
        <label>
          Model year
          <input
            name="model_year"
            type="number"
            min="1950"
            max={new Date().getFullYear() + 1}
          />
        </label>
        <label>
          Odometer
          <input name="odometer" type="number" min="0" />
        </label>
      </div>
      <div className="op-pair">
        <DateField
          name="rc_expiry"
          title="Registration expiry"
          required={false}
        />
        <DateField
          name="insurance_expiry"
          title="Insurance expiry"
          required={false}
        />
      </div>
      <div className="op-pair">
        <DateField name="pucc_expiry" title="PUCC expiry" required={false} />
        <label>
          Status
          <select name="status">
            <option value="available">Available</option>
            <option value="maintenance">Maintenance</option>
            <option value="breakdown">Breakdown</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
      </div>
      <label>
        Notes
        <textarea name="notes" maxLength={1000} />
      </label>

      <Action>Add to fleet</Action>
    </form>
  );
}

function InstructorAssignments({ v }: { v: Row }) {
  const { s, post } = useDesk();
  const [search, filter] = useState("");
  const [choice, choose] = useState("");
  const all: Row[] = (s.vehicleAssignments ?? []).filter(
    (a: Row) => a.vehicleId === v.id,
  );
  const active = all.filter((x) => !x.endDate);
  const selected = active.find((x) => x.assignmentType === "primary");
  const available = s.instructors.filter(
    (i: Row) =>
      i.active !== false &&
      i.name.toLowerCase().includes(search.toLowerCase().trim()),
  );
  return (
    <>
      {active.length === 0 ? (
        <p>No instructor assigned.</p>
      ) : (
        active.map((a) => {
          const person = find(s.instructors, a.instructorId);
          return (
            <LinkRow
              key={a.id}
              sub={[
                words(a.assignmentType),
                "Since " + day(a.startDate, true),
                person?.phone,
                person?.active === false ? "Inactive" : "",
              ]
                .filter(Boolean)
                .join(" · ")}
              extra={
                <button
                  type="button"
                  onClick={() =>
                    void post(
                      "admin/vehicle-assignments/" + a.id,
                      {},
                      "Instructor assignment removed",
                    )
                  }
                >
                  Remove assignment
                </button>
              }
            >
              {person?.name || "Instructor record unavailable"}
            </LinkRow>
          );
        })
      )}
      {v.status === "operational" ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              choice &&
              (await post(
                "admin/vehicles/" + v.id + "/assignments",
                { instructor_id: Number(choice), assignment_type: "primary" },
                "Instructor assigned",
              ))
            ) {
              choose("");
              filter("");
            }
          }}
        >
          <label>
            Search instructors
            <input
              value={search}
              placeholder="Search by name"
              onChange={(e) => {
                filter(e.target.value);
                choose("");
              }}
            />
          </label>
          <label>
            Primary instructor
            <select
              value={choice}
              onChange={(e) => choose(e.target.value)}
              required
            >
              <option value="">
                {available.length
                  ? "Select instructor"
                  : "No matching instructor"}
              </option>
              {available.map((i: Row) => (
                <option
                  key={i.id}
                  value={i.id}
                  disabled={selected?.instructorId === i.id}
                >
                  {i.name} · {i.start}–{i.end}
                </option>
              ))}
            </select>
          </label>
          <Action disabled={!choice}>
            {selected ? "Change instructor" : "Assign instructor"}
          </Action>
        </form>
      ) : (
        <p>Instructor assignments require an operational vehicle.</p>
      )}
      {!!all.length && (
        <details>
          <summary>Assignment history · {all.length}</summary>
          {all
            .slice()
            .reverse()
            .map((a) => (
              <LinkRow
                key={a.id}
                sub={
                  day(a.startDate, true) +
                  " – " +
                  (a.endDate ? day(a.endDate, true) : "Current") +
                  " · " +
                  words(a.assignmentType)
                }
              >
                {find(s.instructors, a.instructorId)?.name ?? "Instructor"}
              </LinkRow>
            ))}
        </details>
      )}
    </>
  );
}

function RescueQueue({ pick, id }: { pick: (id: number) => void; id: number }) {
  const { s, post, busy } = useDesk();
  const reports: Row[] = (s.incidents ?? [])
    .filter((incident: Row) => incident.type === "breakdown")
    .sort(
      (a: Row, b: Row) =>
        Number(a.status === "resolved") - Number(b.status === "resolved") ||
        b.id - a.id,
    );
  const broken = s.vehicles.filter((v: Row) => v.status === "broken_down");
  return (
    <section className="bay-queue">
      <h3>Off the road · {broken.length}</h3>
      {broken.length === 0 ? (
        <Empty>No vehicles marked as broken down.</Empty>
      ) : (
        broken.map((v: Row) => {
          const fault = s.breakdowns
            .filter((f: Row) => f.vehicleId === v.id)
            .at(-1);
          return (
            <LinkRow
              key={v.id}
              onClick={() => pick(v.id)}
              extra={
                fault
                  ? fault.applied
                    ? "Reviewed"
                    : "Review plan"
                  : "View vehicle"
              }
              sub={fault?.reason || v.plate}
            >
              {v.name}
            </LinkRow>
          );
        })
      )}
      <h3>
        Instructor reports ·{" "}
        {reports.filter((r) => r.status !== "resolved").length} open
      </h3>
      <p>
        Updating a report tracks the repair. To move lessons, select the vehicle
        and report the breakdown.
      </p>
      {!reports.length && <Empty>No breakdown reports received.</Empty>}
      {reports.map((incident) => (
        <article className="bay-report" key={incident.id}>
          <div className="bay-heading">
            <span className="op-kicker">
              {words(incident.urgency ?? incident.severity)} priority
            </span>
            <small>
              {day(incident.date, true)} · {incident.time}
            </small>
          </div>
          <button
            type="button"
            aria-pressed={id === incident.vehicleId}
            onClick={() => pick(incident.vehicleId)}
          >
            {incident.vehicleName || find(s.vehicles, incident.vehicleId)?.name}{" "}
            · {incident.registrationNumber} <ArrowRight size={15} />
          </button>
          <strong>{incident.reason}</strong>
          <p>
            {[
              incident.instructorName ||
                find(s.instructors, incident.instructorId)?.name,
              incident.location,
              incident.description,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {incident.learnerName && (
            <small>Lesson with {incident.learnerName}</small>
          )}
          {incident.attachment && (
            <a href={incident.attachment} target="_blank" rel="noreferrer">
              <img
                src={incident.attachment}
                alt={"Reported damage on " + incident.vehicleName}
              />
            </a>
          )}
          <form
            className="bay-actions"
            onSubmit={(e) =>
              void post(
                "admin/instructor/incidents/" + incident.id + "/status",
                dataOf(e),
                "Breakdown status updated",
                "PATCH",
              )
            }
          >
            <label>
              Report status
              <select
                name="status"
                defaultValue={incident.status}
                key={incident.status}
              >
                <option value="open">Reported</option>
                <option value="acknowledged">Acknowledged</option>
                <option value="recovery_assigned">Recovery assigned</option>
                <option value="under_repair">Under repair</option>
                <option value="resolved">Resolved</option>
              </select>
            </label>
            <button disabled={busy}>Update report</button>
          </form>
        </article>
      ))}
    </section>
  );
}
export function Garage({ focus }: { focus?: string } = {}) {
  const { s, post, go, open, busy } = useDesk();
  const active: Row[] = s.vehicles.filter(
    (r: Row) => r.status !== "retired" && r.active !== false,
  );
  const alerts = deadlines(active, s.today);
  const startingVehicle =
    focus === "alerts"
      ? alerts[0]?.v
      : focus === "rescue"
        ? (active.find((v) => v.status === "broken_down") ??
          find(
            active,
            (s.incidents ?? [])
              .filter(
                (x: Row) => x.type === "breakdown" && x.status !== "resolved",
              )
              .at(-1)?.vehicleId,
          ))
        : find(active, 7);
  const [selectedId, set] = useState<number | undefined>(
    startingVehicle?.id ?? active[0]?.id ?? s.vehicles[0]?.id,
  );
  const [view, mode] = useState(
    () =>
      focus ||
      (matchMedia("(max-width:800px),(prefers-reduced-motion:reduce)").matches
        ? "plan"
        : "garage"),
  );
  const [tab, change] = useState(focus === "alerts" ? "papers" : "overview");
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState(""),
    [statusFilter, setStatusFilter] = useState("all"),
    [typeFilter, setTypeFilter] = useState("all"),
    [transmissionFilter, setTransmissionFilter] = useState("all"),
    [assignedFilter, setAssignedFilter] = useState("all");
  const panel = useRef<HTMLElement>(null);
  const reset = () => {
    setSearch("");
    setStatusFilter("all");
    setTypeFilter("all");
    setTransmissionFilter("all");
    setAssignedFilter("all");
  };
  function pick(n: number, next = "overview") {
    set(n);
    change(next);
    if (
      matchMedia("(max-width: 960px)").matches ||
      (panel.current?.getBoundingClientRect().top ?? 0) < 0
    )
      requestAnimationFrame(() =>
        panel.current?.scrollIntoView({ block: "start" }),
      );
  }
  function added(n: number) {
    reset();
    setAdding(false);
    pick(n);
  }
  const v = find(s.vehicles, selectedId ?? -1) ?? active[0] ?? s.vehicles[0];
  if (!v)
    return (
      <div className="garage">
        <Empty>No vehicles registered yet.</Empty>
        <RegisterVehicle added={added} />
      </div>
    );
  const id = v.id as number;
  const selected = (key: string): Row[] =>
    (s[key] ?? []).filter((r: Row) => r.vehicleId === id).reverse();
  const scheduled = selected("lessons")
    .filter((l) => l.status === "scheduled")
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const now = utc(s.today, s.now);
  const upcoming = scheduled.filter((l) => utc(l.date, l.time) >= now);
  const earlier = scheduled.filter(
    (l) => utc(l.date, l.time) + l.minutes * 60000 <= now,
  );
  const current = scheduled.find(
    (l) =>
      utc(l.date, l.time) < now &&
      utc(l.date, l.time) + l.minutes * 60000 > now,
  );
  const allocation = selected("usage").find(
    (r) => r.date === s.today && r.time <= s.now && r.end > s.now,
  );
  const latest = selected("breakdowns")[0];
  const broken = v.status === "broken_down";
  const targets: number[] =
    broken && latest
      ? latest.items.flatMap((r: Row) => (r.vehicleId ? [r.vehicleId] : []))
      : [];
  const review = broken && latest && tab === "overview";
  const restricted = papers.some((k) => !v[k] || v[k] < s.today);
  const lastService =
    selected("services").sort((a, b) => b.date.localeCompare(a.date))[0]
      ?.date ?? v.lastService;
  const due = (vehicle: Row) =>
    alerts
      .filter((x) => x.v.id === vehicle.id)
      .map((x) => dateLabels[x.k] + " · " + dateNote(x.date, s.today))
      .join(" / ");
  const assignedNames = (vehicleId: number) =>
    (s.vehicleAssignments ?? [])
      .filter((a: Row) => a.vehicleId === vehicleId && !a.endDate)
      .map((a: Row) => find(s.instructors, a.instructorId)?.name)
      .filter(Boolean)
      .join(", ");
  const filteredVehicles: Row[] = s.vehicles.filter((r: Row) => {
    const inactive = r.status === "retired" || r.active === false;
    if (statusFilter === "inactive" ? !inactive : inactive) return false;
    const assigned = assignedNames(r.id);
    const haystack =
      `${r.plate} ${r.name} ${r.make ?? ""} ${r.model ?? ""} ${assigned}`.toLowerCase();
    const assignedIds = (s.vehicleAssignments ?? [])
      .filter((a: Row) => a.vehicleId === r.id && !a.endDate)
      .map((a: Row) => String(a.instructorId));
    return (
      haystack.includes(search.trim().toLowerCase()) &&
      (statusFilter === "all" ||
        (statusFilter === "available"
          ? r.status === "operational"
          : statusFilter === "maintenance"
            ? r.status === "in_garage"
            : statusFilter === "inactive"
              ? inactive
              : r.status === "broken_down")) &&
      (typeFilter === "all" || r.type === typeFilter) &&
      (transmissionFilter === "all" || r.gearbox === transmissionFilter) &&
      (assignedFilter === "all"
        ? true
        : assignedFilter === "none"
          ? assignedIds.length === 0
          : assignedIds.includes(assignedFilter))
    );
  });

  const plan = (
    <BayPlan vehicles={active} id={id} pick={pick} targets={targets} />
  );
  const details = [
    ["Brand / model", [v.make, v.model].filter(Boolean).join(" ")],
    ["Type", words(v.type)],
    ["Transmission", v.gearbox],
    ["Fuel", v.fuelType],
    ["Colour", v.colour],
    ["Model year", v.modelYear],
    [
      "Odometer",
      v.odometer != null ? v.odometer.toLocaleString("en-IN") + " km" : null,
    ],
    ["Added", v.createdAt && dateTime(v.createdAt)],
  ].filter(([, value]) => value);
  const views = ["garage", "plan", "list", ...(focus ? [focus] : [])];
  function show(next: string) {
    mode(next);
    if (next === "list") return;
    if (!find(active, id) && active.length) pick(active[0].id);
  }
  return (
    <div className="garage">
      <div className="bay-toolbar">
        <Tabs list={views} value={view} set={show} />
        <label>
          <select
            className="bay-picker"
            aria-label="Select vehicle"
            value={id}
            onChange={(e) => pick(Number(e.target.value))}
          >
            {s.vehicles.map((r: Row) => (
              <option key={r.id} value={r.id}>
                {r.name} · {r.plate}
                {r.status === "retired" ? " · Inactive" : ""}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          aria-expanded={adding}
          onClick={() => setAdding(!adding)}
        >
          {adding ? (
            "Cancel registration"
          ) : (
            <>
              <Plus size={15} /> Add vehicle
            </>
          )}
        </button>
      </div>
      {adding && <RegisterVehicle added={added} />}
      {review && <Recovery key={latest.id} b={latest} />}
      <div className="op-garage">
        <section className="bay-stage">
          {view === "rescue" ? (
            <RescueQueue pick={pick} id={id} />
          ) : view === "alerts" ? (
            <Deadlines vehicles={active} select={(n) => pick(n, "papers")} />
          ) : view === "list" ? (
            <>
              <div className="bay-filters">
                <input
                  aria-label="Search vehicles"
                  placeholder="Search registration, vehicle or instructor"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <select
                  aria-label="Filter status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  <option value="available">Operational</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="broken_down">Breakdown</option>
                  <option value="inactive">Inactive</option>
                </select>
                <select
                  aria-label="Filter vehicle type"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                >
                  <option value="all">All types</option>
                  <option value="car">Car</option>
                  <option value="scooter">Scooter</option>
                  <option value="other">Other</option>
                </select>
                <select
                  aria-label="Filter transmission"
                  value={transmissionFilter}
                  onChange={(e) => setTransmissionFilter(e.target.value)}
                >
                  <option value="all">All transmissions</option>
                  {Array.from(
                    new Set<string>(s.vehicles.map((r: Row) => r.gearbox)),
                  ).map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
                <select
                  aria-label="Filter assigned instructor"
                  value={assignedFilter}
                  onChange={(e) => setAssignedFilter(e.target.value)}
                >
                  <option value="all">All instructors</option>
                  <option value="none">Not assigned</option>
                  {s.instructors.map((i: Row) => (
                    <option key={i.id} value={String(i.id)}>
                      {i.name}
                    </option>
                  ))}
                </select>
                <button type="button" onClick={reset}>
                  Clear filters
                </button>
              </div>
              <p className="bay-total" role="status">
                {filteredVehicles.length} of {s.vehicles.length} vehicles
              </p>
              <div className="bay-scroll">
                {filteredVehicles.map((r) => (
                  <button
                    type="button"
                    className="bay-row"
                    key={r.id}
                    aria-pressed={id === r.id}
                    onClick={() => pick(r.id)}
                  >
                    <span>
                      <b>{r.name}</b>
                      <small>{r.plate}</small>
                      <small>
                        {[r.make, r.model, r.gearbox, r.fuelType]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </span>
                    <span>
                      {assignedNames(r.id) || "No instructor"}
                      <small>{due(r)}</small>
                    </span>
                    <span data-alert={r.status !== "operational"}>
                      {fmtStatus(r)}
                      {targets.includes(r.id)
                        ? latest.applied
                          ? " · Reassigned"
                          : " · Proposed"
                        : ""}
                    </span>
                  </button>
                ))}
                {!filteredVehicles.length && (
                  <Empty>
                    No matches. Clear filters or search by registration.
                  </Empty>
                )}
              </div>
            </>
          ) : (
            <>
              {active.length ? (
                <div className="op-world">
                  {view === "plan" ? (
                    plan
                  ) : (
                    <Suspense fallback={plan}>
                      <Fleet
                        plan={plan}
                        targets={targets}
                        fallback={() => mode("plan")}
                        vehicles={active.map((r) => ({
                          id: r.id,
                          type: r.type,
                          name: r.name,
                          status: r.status,
                          plate: r.plate,
                          colour: r.colour,
                        }))}
                        selected={id}
                        onSelect={pick}
                      />
                    </Suspense>
                  )}
                </div>
              ) : (
                <Empty>
                  No active vehicles. Select an inactive record and open Papers
                  to reactivate it.
                </Empty>
              )}
              <div className="bay-key">
                <span>
                  <i />
                  {active.filter((x) => x.status === "operational").length}{" "}
                  operational
                </span>
                <span>
                  <i />
                  Selected
                </span>
                <span>
                  <i />
                  {active.filter((x) => x.status !== "operational").length}{" "}
                  unavailable
                </span>
                {!!targets.length && (
                  <span>
                    <i />
                    {latest.applied ? "Reassigned" : "Proposed"}
                  </span>
                )}
              </div>
              <Deadlines
                compact
                vehicles={active}
                select={(n) => pick(n, "papers")}
              />
            </>
          )}
        </section>
        <section className="op-panel bay-record" ref={panel}>
          <div className="bay-identity" key={id}>
            <div>
              <h2>{v.name}</h2>
              <span>
                {[v.make, v.model, v.gearbox].filter(Boolean).join(" · ")}
              </span>
            </div>
            <div>
              <b>{v.plate}</b>
              <small>{fmtStatus(v)}</small>
            </div>
          </div>
          <Tabs
            list={[
              "overview",
              "papers",
              "services",
              "fuel",
              "usage",
              "history",
            ]}
            set={change}
            value={tab}
          />
          <div key={id + tab} className="bay-detail">
            {tab === "overview" ? (
              <>
                {v.status === "operational" && restricted && (
                  <Warning>
                    Check the expiry dates under Papers before scheduling.
                  </Warning>
                )}
                {current && (
                  <>
                    <h3>In progress</h3>
                    <LessonRow l={current} />
                  </>
                )}
                {allocation && (
                  <p>
                    {allocation.driver} is using this vehicle until{" "}
                    {allocation.end}.
                  </p>
                )}
                <div className="bay-heading">
                  <h3>Upcoming lessons · {upcoming.length}</h3>
                  <button type="button" onClick={() => go("schedule")}>
                    Day board <ArrowRight size={15} />
                  </button>
                </div>
                {upcoming.slice(0, 2).map((l) => (
                  <LessonRow l={l} key={l.id} />
                ))}
                {upcoming.length > 2 && (
                  <details>
                    <summary>{upcoming.length - 2} more lessons</summary>
                    {upcoming.slice(2).map((l) => (
                      <LessonRow l={l} key={l.id} />
                    ))}
                  </details>
                )}
                {!upcoming.length && (
                  <Empty>No upcoming lessons on this vehicle.</Empty>
                )}
                {!!earlier.length && (
                  <details>
                    <summary>Earlier bookings · {earlier.length}</summary>
                    {earlier.map((l) => (
                      <LessonRow key={l.id} l={l} />
                    ))}
                  </details>
                )}
                {v.status === "operational" && (
                  <form
                    className="bay-fault"
                    onSubmit={async (e) => {
                      const result = await post(
                        "vehicles/" + id + "/breakdown",
                        dataOf(e),
                        "Vehicle marked unavailable",
                      );
                      if (result)
                        requestAnimationFrame(() =>
                          document
                            .querySelector(".bay-recovery")
                            ?.scrollIntoView({ block: "start" }),
                        );
                    }}
                  >
                    <label>
                      Breakdown reason
                      <input
                        name="reason"
                        defaultValue="Won’t start"
                        required
                        maxLength={500}
                      />
                    </label>
                    <Action danger>
                      <TriangleAlert size={16} />
                      Report breakdown
                    </Action>
                    <small>
                      This takes {v.name} out of service now. Review any
                      proposed moves before confirming.
                    </small>
                  </form>
                )}
                <h3>Instructor</h3>
                <InstructorAssignments v={v} />
                {(v.service || lastService) && <h3>Maintenance</h3>}
                {v.service && (
                  <LinkRow
                    extra={dateNote(v.service, s.today)}
                    sub={day(v.service, true)}
                    onClick={() => change("services")}
                  >
                    Next service
                  </LinkRow>
                )}
                {lastService && (
                  <LinkRow
                    sub={day(lastService, true)}
                    onClick={() => change("services")}
                  >
                    Last service
                  </LinkRow>
                )}
                <details>
                  <summary>Vehicle information</summary>
                  <dl className="bay-specs">
                    {details.map(([k, value]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                  {v.notes && <p>{v.notes}</p>}
                </details>
                <button type="button" onClick={() => go("fleetRescue")}>
                  Breakdown rescue <ArrowRight size={15} />
                </button>
              </>
            ) : tab === "papers" ? (
              <>
                <form
                  onSubmit={(e) => {
                    const d = dataOf(e);
                    void post(
                      "admin/vehicles/" + id,
                      d,
                      "Vehicle details saved",
                    );
                  }}
                >
                  {v.status === "retired" || v.active === false ? (
                    <p>
                      Vehicle is inactive.{" "}
                      <button
                        type="button"
                        onClick={() =>
                          void post(
                            "admin/vehicles/" + id,
                            { status: "available" },
                            "Vehicle reactivated",
                          )
                        }
                      >
                        Reactivate vehicle
                      </button>
                    </p>
                  ) : (
                    <label>
                      Status
                      <select
                        name="status"
                        defaultValue={
                          v.status === "operational"
                            ? "available"
                            : v.status === "in_garage"
                              ? "maintenance"
                              : "broken_down"
                        }
                      >
                        {[
                          "available",
                          "maintenance",
                          ...(broken ? ["broken_down"] : []),
                        ].map((k) => (
                          <option value={k} key={k}>
                            {words(k)}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    Registration number
                    <input
                      name="registration"
                      defaultValue={v.plate}
                      required
                      maxLength={20}
                    />
                  </label>
                  <div className="op-pair">
                    <label>
                      Brand
                      <input name="make" defaultValue={v.make ?? ""} />
                    </label>
                    <label>
                      Model
                      <input name="model" defaultValue={v.model ?? ""} />
                    </label>
                  </div>
                  <label>
                    Vehicle nickname
                    <input name="name" defaultValue={v.name} />
                  </label>
                  <div className="op-pair">
                    <label>
                      Type
                      <select name="type" defaultValue={v.type}>
                        <option value="car">Car</option>
                        <option value="scooter">Scooter</option>
                        <option value="other">Other</option>
                      </select>
                    </label>
                    <label>
                      Transmission
                      <select
                        name="gearbox"
                        defaultValue={
                          ["Manual", "Automatic"].includes(v.gearbox)
                            ? v.gearbox
                            : ""
                        }
                      >
                        {!["Manual", "Automatic"].includes(v.gearbox) && (
                          <option value="">
                            {v.gearbox || "Not recorded"}
                          </option>
                        )}
                        <option>Manual</option>
                        <option>Automatic</option>
                      </select>
                    </label>
                  </div>
                  <div className="op-pair">
                    <label>
                      Fuel type
                      <select name="fuelType" defaultValue={v.fuelType || ""}>
                        <option value="">Not recorded</option>
                        <option>Petrol</option>
                        <option>Diesel</option>
                        <option>Electric</option>
                        <option>Hybrid</option>
                      </select>
                    </label>
                    <label>
                      Colour
                      <input name="colour" defaultValue={v.colour ?? ""} />
                    </label>
                  </div>
                  <div className="op-pair">
                    <label>
                      Model year
                      <input
                        name="modelYear"
                        type="number"
                        defaultValue={v.modelYear ?? ""}
                      />
                    </label>
                    <label>
                      Odometer
                      <input
                        name="odometer"
                        type="number"
                        min="0"
                        defaultValue={v.odometer ?? ""}
                      />
                    </label>
                  </div>
                  <label>
                    Notes
                    <textarea
                      name="notes"
                      defaultValue={v.notes ?? ""}
                      maxLength={1000}
                    />
                  </label>
                  {dates.map((k) => (
                    <DateField
                      key={k}
                      name={k}
                      value={v[k]}
                      title={`${k === "service" ? "Service due" : k.toUpperCase() + " expiry"} · ${words(deadlineStatus(v[k], s.today))}`}
                      required={false}
                    />
                  ))}
                  <Action>Save vehicle</Action>
                </form>
                {v.status !== "retired" && v.active !== false && (
                  <button
                    type="button"
                    className="op-danger"
                    onClick={() => {
                      const replacement = active.find((x) => x.id !== id);
                      open("removeVehicle", id, {
                        onRemoved: () => set(replacement?.id),
                      });
                    }}
                  >
                    Remove Vehicle
                  </button>
                )}
              </>
            ) : tab === "history" ? (
              <>
                {!latest && <Empty>No breakdowns.</Empty>}
                {(s.vehicleHistory ?? [])
                  .filter((h: Row) => h.vehicleId === id)
                  .slice()
                  .reverse()
                  .map((h: Row) => (
                    <LinkRow
                      key={`history-${h.id}`}
                      sub={`${day(h.date, true)} · ${h.time}`}
                      extra={words(h.action)}
                    >
                      {h.detail}
                    </LinkRow>
                  ))}
                {selected("breakdowns").map((r) => (
                  <LinkRow
                    key={r.id}
                    sub={
                      r.reportedAt ? dateTime(r.reportedAt) : day(r.date, true)
                    }
                    extra={r.items.length + " affected"}
                  >
                    {r.reason}
                  </LinkRow>
                ))}
              </>
            ) : (
              <>
                <form
                  key={tab}
                  onSubmit={async (e) => {
                    const form = e.currentTarget,
                      d = dataOf(e);
                    if ("cost" in d) d.cost = +d.cost;
                    if ("litres" in d) d.litres = +d.litres;
                    if (await post(tab, { ...d, vehicleId: id }, "Entry saved"))
                      form.reset();
                  }}
                >
                  <DateField value={s.today} />
                  {tab === "services" ? (
                    <>
                      <label>
                        Work completed
                        <input name="note" required />
                      </label>
                      <DateField
                        name="service"
                        title="Next service"
                        required={false}
                      />
                    </>
                  ) : tab === "fuel" ? (
                    <label>
                      Litres
                      <input
                        name="litres"
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                      />
                    </label>
                  ) : (
                    <>
                      <Times usage />
                      <label>
                        Driver
                        <input required name="driver" />
                      </label>
                    </>
                  )}
                  {tab !== "usage" && <Cost />}
                  <Action>Save entry</Action>
                </form>
                {!selected(tab).length && (
                  <Empty>No entries recorded yet.</Empty>
                )}
                {selected(tab).map((r) => (
                  <LinkRow
                    key={r.id}
                    sub={day(r.date, true)}
                    extra={r.driver ? r.time + " – " + r.end : rupee(r.cost)}
                  >
                    {r.note || r.driver || r.litres + " L"}
                  </LinkRow>
                ))}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
export function RemoveVehicleDialog() {
  const { s, modal, post, close } = useDesk();
  const vehicle = find(s.vehicles, Number(modal?.id));
  if (!vehicle) return null;
  const now = utc(s.today, s.now);
  const lessons = s.lessons.filter(
    (lesson: Row) =>
      lesson.vehicleId === vehicle.id &&
      lesson.status === "scheduled" &&
      utc(lesson.date, lesson.time) + lesson.minutes * 60000 > now,
  );
  const allocations = s.usage.filter(
    (usage: Row) =>
      usage.vehicleId === vehicle.id && utc(usage.date, usage.end) > now,
  );
  const unresolvedBreakdowns = s.breakdowns.filter(
    (fault: Row) => fault.vehicleId === vehicle.id && !fault.applied,
  );
  const activeAssignments = (s.vehicleAssignments ?? []).filter(
    (assignment: Row) =>
      assignment.vehicleId === vehicle.id && !assignment.endDate,
  );
  const blocked =
    lessons.length > 0 ||
    allocations.length > 0 ||
    unresolvedBreakdowns.length > 0;
  return (
    <Sheet title="Remove vehicle" sub="Fleet deactivation">
      <div className="op-stats">
        <Stat label="Brand">{vehicle.make || "Not recorded"}</Stat>
        <Stat label="Model">{vehicle.model || "Not recorded"}</Stat>
        <Stat label="Registration number">{vehicle.plate}</Stat>
        <Stat label="Vehicle nickname">{vehicle.name || "Not recorded"}</Stat>
      </div>
      <Warning>
        Are you sure you want to remove this vehicle from the fleet? This action
        will make the vehicle unavailable for future allocations.
      </Warning>
      {activeAssignments.length > 0 && (
        <p>
          Confirming will end {activeAssignments.length} active instructor
          assignment(s). Their assignment history will be preserved.
        </p>
      )}
      {lessons.length > 0 && (
        <p role="alert">
          Removal is blocked by {lessons.length} upcoming or ongoing scheduled
          lesson(s). Resolve them first; no lessons will be transferred.
        </p>
      )}
      {allocations.length > 0 && (
        <p role="alert">
          Removal is blocked by {allocations.length} active or upcoming vehicle
          allocation(s). Resolve them first.
        </p>
      )}
      {unresolvedBreakdowns.length > 0 && (
        <p role="alert">
          Removal is blocked by {unresolvedBreakdowns.length} unresolved
          breakdown incident(s). Resolve them first.
        </p>
      )}
      <div className="op-pair">
        <Action primary={false} click={close}>
          Cancel
        </Action>
        <Action
          danger
          disabled={blocked}
          click={async () => {
            const result = await post(
              "admin/vehicles/" + vehicle.id + "/deactivate",
              {},
              "Vehicle removed from active fleet",
              "PATCH",
            );
            if (result) {
              modal?.onRemoved?.();
              close();
            }
          }}
        >
          Confirm Remove
        </Action>
      </div>
    </Sheet>
  );
}
export function Fines() {
  const { s, post } = useDesk();
  const [onlyOpen, setOpen] = useState(false);
  const [result, setResult] = useState<Row>();
  const fines: Row[] = [...s.fines].reverse();
  const rows = onlyOpen
    ? fines.filter((f) => f.driver === "Unresolved")
    : fines;
  return (
    <div className="garage">
      <div className="bay-fines">
        <form
          className="op-panel"
          onSubmit={async (e) => {
            const d = dataOf(e),
              form = e.currentTarget;
            const saved = await post(
              "fines",
              { ...d, cost: +d.cost, vehicleId: +d.vehicleId },
              "Fine recorded",
            );
            if (saved) {
              setResult(saved);
              form.reset();
            }
          }}
        >
          <div>
            <h2>Find the driver</h2>
            <p>
              Save the fine and check the vehicle’s lessons and other trips at
              the recorded time.
            </p>
          </div>
          <label>
            Vehicle
            <select name="vehicleId" required defaultValue="">
              <option value="">Select vehicle</option>
              {s.vehicles.map((v: Row) => (
                <option key={v.id} value={v.id}>
                  {v.name} · {v.plate}
                </option>
              ))}
            </select>
          </label>
          <div className="op-pair">
            <DateField value={s.today} />
            <label>
              Time (IST)
              <input type="time" name="time" required />
            </label>
          </div>
          <Cost />
          <Action>Trace fine</Action>
          {result?.driver && (
            <p className="bay-result" role="status">
              {result.driver === "Unresolved"
                ? "Saved. No matching lesson or trip was found."
                : "Matched · " + result.driver}
            </p>
          )}
        </form>
        <section>
          <div className="bay-heading">
            <h3>Recorded fines · {rows.length}</h3>
            <label>
              <input
                type="checkbox"
                checked={onlyOpen}
                onChange={(e) => setOpen(e.target.checked)}
              />{" "}
              Unresolved only
            </label>
          </div>
          {!rows.length && (
            <Empty>
              {onlyOpen
                ? "No unresolved records. Clear the filter for all fines."
                : "No fines recorded. Matching drivers and outstanding checks will appear here."}
            </Empty>
          )}
          {rows.map((f) => (
            <LinkRow
              key={f.id}
              sub={[
                day(f.date, true),
                f.time,
                find(s.vehicles, f.vehicleId)?.name,
                find(s.vehicles, f.vehicleId)?.plate,
              ]
                .filter(Boolean)
                .join(" · ")}
              extra={rupee(f.cost)}
            >
              {f.driver}
            </LinkRow>
          ))}
        </section>
      </div>
    </div>
  );
}
