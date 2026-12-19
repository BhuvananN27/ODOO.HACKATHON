import { useState, lazy, Suspense } from "react";
import { TriangleAlert, ArrowRight } from "lucide-react";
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
import { deadlineStatus, utc } from "../../../../packages/shared/rules";
const Fleet = lazy(() => import("../Fleet"));
const dates = ["rc", "insurance", "puc", "service"];
const papers = ["rc", "insurance", "puc"];
function Recovery({ b }: { b: Row }) {
  const { s, post, open } = useDesk();
  return (
    <section
      className={b.applied ? "op-recovery confirmed" : "op-recovery"}
      key={String(b.applied)}
    >
      <div className="op-kicker">
        {b.applied ? "Confirmed changes" : "Proposed changes"} ·{" "}
        {b.items.length} affected · {b.reportedAt ? dateTime(b.reportedAt) : day(b.date, true)}
      </div>
      <h3>{b.reason}</h3>
      {!b.items.length && <Empty>No lessons need reassignment.</Empty>}
      {b.items.map((r: Row, i: number) => {
        const l = find(s.lessons, r.lessonId)!;
        return (
          <article key={l.id} style={{ animationDelay: i * 75 + "ms" }}>
            <strong>{find(s.learners, l.learnerId)?.name}</strong>
            {r.vehicleId ? (
              <>
                <div className="op-move">
                  {find(s.vehicles, b.vehicleId)?.name}
                  <ArrowRight size={16} />
                  {find(s.vehicles, r.vehicleId)?.name}
                </div>
                <p>
                  {day(r.date)} · {r.time} ·{" "}
                  {find(s.instructors, r.instructorId)?.name}
                </p>
              </>
            ) : (
              <>
                <h3 className="op-alert">Unresolved</h3>
                <p>{r.alternatives?.join(" · ")}</p>
                <button onClick={() => open("lesson", l.id)}>
                  View lesson
                </button>
              </>
            )}
            <small>{r.reasons.join(" · ")}</small>
          </article>
        );
      })}
      {!b.applied && b.items.length > 0 && (
        <div className="op-stack">
          <Action
            click={() =>
              void post(
                "reassignments/" + b.id + "/apply",
                {},
                "Recovery applied · Messages queued",
              )
            }
          >
            Confirm reassignment
          </Action>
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
        </div>
      )}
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
                  <path d="M4 29h7v4H4zM41 29h7v4h-7z" />
                  <path stroke="#dc4e28" strokeWidth="3" d="M11 75h7m16 0h7" />
                  <path stroke="white" strokeWidth="3" d="M11 12h8m14 0h8" />
                </>
              )}
            </svg>
            {fault ? "! " : transfer ? "→ " : ""}
            {v.name.replace("Scooter ", "S")}
          </button>
        );
      })}
    </div>
  );
}
export function Garage({ focus }: { focus?: string } = {}) {
  const { s, post, go, open } = useDesk();
  const [id, set] = useState<number | undefined>(() => find(s.vehicles, 7)?.id ?? s.vehicles.find((vehicle: Row) => vehicle.status !== "retired" && vehicle.active !== false)?.id ?? s.vehicles[0]?.id ?? 7),
    [view, mode] = useState(() => focus ? "list" : matchMedia("(max-width: 800px), (prefers-reduced-motion: reduce)").matches ? "plan" : "garage"),
    [tab, change] = useState(focus === "alerts" ? "papers" : "overview"),
    [adding, setAdding] = useState(false),
    [search, setSearch] = useState(""),
    [statusFilter, setStatusFilter] = useState("all"),
    [typeFilter, setTypeFilter] = useState("all"),
    [transmissionFilter, setTransmissionFilter] = useState("all"),
    [assignedFilter, setAssignedFilter] = useState("all"),
    [instructorSearch, setInstructorSearch] = useState("");
  const pick = (v: any) => {
    set(Number(v));
    change("overview");
    if (matchMedia("(max-width:800px)").matches)
      requestAnimationFrame(() =>
        document
          .querySelector(".op-garage .op-panel")
          ?.scrollIntoView({ block: "start" }),
      );
  };
  const v = id == null ? undefined : find(s.vehicles, id) ?? s.vehicles.find((vehicle: Row) => vehicle.status !== "retired" && vehicle.active !== false) ?? s.vehicles[0];
  if (!v) {
    return (
      <div className="op-panel">
        <h2>No active vehicles</h2>
        <p>Register a vehicle to add it to the active fleet.</p>
        <form
          onSubmit={async (e) => {
            const d = Object.fromEntries(Object.entries(dataOf(e)).filter(([, value]) => value !== ""));
            const res = await post("admin/vehicles", d, "Vehicle added");
            if (res?.id) pick(res.id);
          }}
        >
          <div className="op-pair">
            <label>Registration number<input name="registration" required maxLength={20} /></label>
            <label>Brand<input name="make" required maxLength={60} /></label>
          </div>
          <div className="op-pair">
            <label>Model<input name="model" required maxLength={60} /></label>
            <label>Vehicle nickname<input name="display_name" maxLength={60} /></label>
          </div>
          <div className="op-pair">
            <label>Vehicle type<select name="type"><option value="car">Car</option><option value="scooter">Scooter</option><option value="other">Other</option></select></label>
            <label>Transmission<select name="transmission"><option>Manual</option><option>Automatic</option></select></label>
          </div>
          <div className="op-pair">
            <label>Fuel type<select name="fuel_type"><option>Petrol</option><option>Diesel</option><option>Electric</option><option>Hybrid</option></select></label>
            <label>Colour<input name="colour" maxLength={40} /></label>
          </div>
          <div className="op-pair"><label>Model year<input name="model_year" type="number" min="1950" max={new Date().getFullYear()+1} /></label><label>Odometer<input name="odometer" type="number" min="0" /></label></div>
          <div className="op-pair"><DateField name="rc_expiry" title="Registration expiry" required={false} /><DateField name="insurance_expiry" title="Insurance expiry" required={false} /></div>
          <div className="op-pair"><DateField name="pucc_expiry" title="PUCC expiry" required={false} /><label>Status<select name="status"><option value="available">Available</option><option value="maintenance">Maintenance</option><option value="breakdown">Breakdown</option><option value="inactive">Inactive</option></select></label></div>
          <label>Notes<textarea name="notes" maxLength={1000} /></label>
          <Action>Add vehicle</Action>
        </form>
      </div>
    );
  }
  const selected = (k: string): Row[] =>
    s[k].filter((r: Row) => r.vehicleId === id).reverse();
  const pending = selected("lessons")
    .filter((l) => l.status === "scheduled")
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const latest = selected("breakdowns")[0],
    broken = v.status === "broken_down";
  const targets: number[] =
    broken && latest
      ? latest.items.flatMap((r: Row) => (r.vehicleId ? [r.vehicleId] : []))
      : [];
  const due = (r: Row) =>
    dates
      .filter((k) => ["expired", "due_soon"].includes(deadlineStatus(r[k], s.today)))
      .map((k) => `${words(k)} · ${words(deadlineStatus(r[k], s.today))}`)
      .join(" · ");
  const lastService = selected("services").sort((a, b) => b.date.localeCompare(a.date))[0]?.date ?? v.lastService;
  const assignments = (s.vehicleAssignments ?? []).filter((a: Row) => a.vehicleId === id);
  const activeAssignments = assignments.filter((a: Row) => !a.endDate);
  const currentInstructor = (assignment: Row) => find(s.instructors, assignment.instructorId);
  const assignedNames = (vehicleId: number) => (s.vehicleAssignments ?? []).filter((a: Row) => a.vehicleId === vehicleId && !a.endDate).map((a: Row) => find(s.instructors, a.instructorId)?.name).filter(Boolean).join(", ");
  const filteredVehicles = s.vehicles.filter((r: Row) => {
    const inactive = r.status === "retired" || r.active === false;
    if (statusFilter === "inactive" ? !inactive : inactive) return false;
    const assigned = assignedNames(r.id);
    const haystack = `${r.plate} ${r.name} ${r.make ?? ""} ${r.model ?? ""} ${assigned}`.toLowerCase();
    const assignedIds = (s.vehicleAssignments ?? []).filter((a: Row) => a.vehicleId === r.id && !a.endDate).map((a: Row) => String(a.instructorId));
    return haystack.includes(search.toLowerCase()) && (statusFilter === "all" || (statusFilter === "available" ? r.status === "operational" : statusFilter === "maintenance" ? r.status === "in_garage" : statusFilter === "inactive" ? inactive : r.status === "broken_down")) && (typeFilter === "all" || r.type === typeFilter) && (transmissionFilter === "all" || r.gearbox === transmissionFilter) && (assignedFilter === "all" ? true : assignedFilter === "none" ? assignedIds.length === 0 : assignedIds.includes(assignedFilter));
  });
  return (
    <div className="op-garage">
      {focus === "rescue" && (
        <section className="op-panel fg-rescue-queue">
          <div className="op-kicker">Instructor reports</div>
          <h2>Breakdown rescue queue</h2>
          <p>Vehicle breakdown reports submitted by instructors.</p>
          {((s.incidents ?? []) as Row[]).filter((incident) => incident.type === "breakdown").length ? (
            ((s.incidents ?? []) as Row[])
              .filter((incident) => incident.type === "breakdown")
              .slice()
              .sort((a, b) => b.id - a.id)
              .map((incident) => (
                <article className="fg-rescue-report" key={incident.id}>
                  <div className="fg-inst-badges">
                    <span className="fg-inst-pill" data-tone={incident.status === "resolved" ? "green" : incident.urgency === "critical" || incident.urgency === "high" ? "ember" : "amber"}>
                      {words(incident.urgency ?? incident.severity)} priority
                    </span>
                    <span className="fg-inst-pill">{incident.status === "open" ? "Reported" : words(incident.status)}</span>
                  </div>
                  <strong>{incident.vehicleName} · {incident.registrationNumber}</strong>
                  <small>{incident.instructorName} · {day(incident.date, true)} · {incident.time}</small>
                  <p><b>{incident.reason}</b>{incident.description ? ` · ${incident.description}` : ""}</p>
                  {incident.location && <small>Location: {incident.location}</small>}
                  {incident.learnerName && <small>Scheduled learner: {incident.learnerName}</small>}
                  {incident.attachment && <a href={incident.attachment} target="_blank" rel="noreferrer"><img src={incident.attachment} alt={`Reported damage on ${incident.vehicleName}`} /></a>}
                  <label>Update status<select value={incident.status} onChange={(e) => void post(`admin/instructor/incidents/${incident.id}/status`, { status: e.target.value }, "Breakdown status updated", "PATCH")}>
                    <option value="open">Reported</option>
                    <option value="acknowledged">Acknowledged</option>
                    <option value="recovery_assigned">Recovery assigned</option>
                    <option value="under_repair">Under repair</option>
                    <option value="resolved">Resolved</option>
                  </select></label>
                </article>
              ))
          ) : <Empty>No instructor breakdowns have been reported.</Empty>}
        </section>
      )}
      <section>
        <div className="op-bar">
          <Tabs list={["garage", "plan", "list"]} value={view} set={(next) => { mode(next); if (next !== "list" && statusFilter === "inactive") setStatusFilter("all"); }} />
          <button type="button" onClick={() => setAdding((x) => !x)}>{adding ? "Close" : "+ Add Vehicle"}</button>
          <label>
            <select
              aria-label="Select vehicle"
              value={id ?? ""}
              onChange={(e) => pick(e.target.value)}
            >
              {filteredVehicles.map((r: Row) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <details open={adding} onToggle={e => setAdding(e.currentTarget.open)}>
          <summary>Register vehicle</summary>
          <form onSubmit={async (e) => {
            const form = e.currentTarget;
            const values = Object.fromEntries(Object.entries(dataOf(e)).filter(([, value]) => value !== ""));
            if (await post("admin/vehicles", values, "Vehicle added")) form.reset();
          }}>
            <div className="op-pair">
              <label>Registration number<input name="registration" required maxLength={20} /></label>
              <label>Brand<input name="make" required maxLength={60} /></label>
            </div>
            <div className="op-pair">
              <label>Model<input name="model" required maxLength={60} /></label>
              <label>Vehicle nickname<input name="display_name" maxLength={60} /></label>
            </div>
            <div className="op-pair">
              <label>Vehicle type<select name="type"><option value="car">Car</option><option value="scooter">Scooter</option><option value="other">Other</option></select></label>
              <label>Transmission<select name="transmission"><option>Manual</option><option>Automatic</option></select></label>
            </div>
            <div className="op-pair">
              <label>Fuel type<select name="fuel_type"><option>Petrol</option><option>Diesel</option><option>Electric</option><option>Hybrid</option></select></label>
              <label>Colour<input name="colour" maxLength={40} /></label>
            </div>
            <div className="op-pair"><label>Model year<input name="model_year" type="number" min="1950" max={new Date().getFullYear()+1} /></label><label>Odometer<input name="odometer" type="number" min="0" /></label></div>
            <div className="op-pair"><DateField name="rc_expiry" title="Registration expiry" required={false} /><DateField name="insurance_expiry" title="Insurance expiry" required={false} /></div>
            <div className="op-pair"><DateField name="pucc_expiry" title="PUCC expiry" required={false} /><label>Status<select name="status"><option value="available">Available</option><option value="maintenance">Maintenance</option><option value="breakdown">Breakdown</option><option value="inactive">Inactive</option></select></label></div>
            <label>Notes<textarea name="notes" maxLength={1000} /></label>
            <Action>Add to fleet</Action>
          </form>
        </details>
        {view !== "list" ? (
          <>
            <div className="op-world">
              {view === "plan" ? (
                <BayPlan
                  vehicles={filteredVehicles}
                  id={id}
                  pick={pick}
                  targets={targets}
                />
              ) : (
                <Suspense
                  fallback={
                    <BayPlan
                      vehicles={filteredVehicles}
                      id={id}
                      pick={pick}
                      targets={targets}
                    />
                  }
                >
                  <Fleet
                    plan={
                      <BayPlan
                        vehicles={filteredVehicles}
                        id={id}
                        pick={pick}
                        targets={targets}
                      />
                    }
                    targets={targets}
                    fallback={() => mode("plan")}
                    vehicles={filteredVehicles.map((r: Row) => ({...r, instructorName: assignedNames(r.id)}))}
                    selected={id}
                    onSelect={pick}
                  />
                </Suspense>
              )}
            </div>
            <div className="op-legend">
              <span style={{ color: "#4ed5aa" }}>○ Operational</span>
              <span>› Selected</span>
              {targets.length > 0 && (
                <span style={{ color: "#8dc9ff" }}>
                  → {latest.applied ? "Reassigned" : "Proposed"}
                </span>
              )}
              <span className="op-alert">! Unavailable</span>
            </div>
            <h3>Compliance & service deadlines</h3>
            {s.vehicles.filter(due).map((r: Row) => (
              <LinkRow
                key={r.id}
                onClick={() => {
                  pick(r.id);
                  change("papers");
                }}
                extra={due(r)}
              >
                {r.name}
              </LinkRow>
            ))}
          </>
        ) : (
          <>
          <div className="op-bar"><input aria-label="Search vehicles" placeholder="Search registration, vehicle or instructor" value={search} onChange={e=>setSearch(e.target.value)} /><select aria-label="Filter status" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="all">All statuses</option><option value="available">Available</option><option value="maintenance">Maintenance</option><option value="broken_down">Breakdown</option><option value="inactive">Inactive</option></select><select aria-label="Filter vehicle type" value={typeFilter} onChange={e=>setTypeFilter(e.target.value)}><option value="all">All types</option><option value="car">Car</option><option value="scooter">Scooter</option><option value="other">Other</option></select><select aria-label="Filter transmission" value={transmissionFilter} onChange={e=>setTransmissionFilter(e.target.value)}><option value="all">All transmissions</option><option>Manual</option><option>Automatic</option></select><select aria-label="Filter assigned instructor" value={assignedFilter} onChange={e=>setAssignedFilter(e.target.value)}><option value="all">All instructors</option><option value="none">Not assigned</option>{s.instructors.map((i: Row)=><option key={i.id} value={String(i.id)}>{i.name}</option>)}</select></div>
          {filteredVehicles.map((r: Row) => (
            <LinkRow
              key={r.id}
              onClick={() => pick(r.id)}
              sub={[r.plate, r.make && [r.make,r.model].filter(Boolean).join(" "), r.gearbox, r.fuelType || "Fuel not recorded", assignedNames(r.id) || "Not assigned", due(r) && "Due · " + due(r)].filter(Boolean).join(" · ")}
              extra={words(r.status)}
            >
              {r.name}
              {r.id === id ? " · Selected" : ""}
              {targets.includes(r.id)
                ? latest.applied
                  ? " · Reassigned"
                  : " · Proposed"
                : ""}
            </LinkRow>
          ))}{!filteredVehicles.length && <Empty>No vehicles match those filters.</Empty>}
          </>
        )}
      </section>
      <section className="op-panel" key={id}>
        <div className="op-kicker">
          {v.plate} / {v.gearbox}
        </div>
        <div className="op-bar">
          <h2>{v.name}</h2>
          <strong className={broken ? "op-alert" : ""}>
            {words(v.status)}
          </strong>
          {v.status !== "retired" && v.active !== false && <button type="button" className="op-danger" onClick={() => {
            const fallback = s.vehicles.find((vehicle: Row) => vehicle.id !== id && vehicle.status !== "retired" && vehicle.active !== false);
            open("removeVehicle", v.id, { onRemoved: () => set(fallback?.id) });
          }}>Remove Vehicle</button>}
        </div>
        <Tabs
          list={["overview", "papers", "services", "fuel", "usage", "history"]}
          set={change}
          value={tab}
        />
        {tab === "overview" ? (
          <>
            <h3>Vehicle information</h3>
            <div className="op-stats">
              <Stat label="Registration">{v.plate}</Stat>
              <Stat label="Brand / model">{v.make ? `${v.make} ${v.model ?? ""}` : "Not recorded"}</Stat>
              <Stat label="Type / transmission">{words(v.type)} · {v.gearbox || "Not recorded"}</Stat>
              <Stat label="Fuel / colour">{v.fuelType ?? "Not recorded"} · {v.colour ?? "Not recorded"}</Stat>
              <Stat label="Year / odometer">{v.modelYear ?? "Not recorded"} · {v.odometer == null ? "Not recorded" : `${v.odometer.toLocaleString()} km`}</Stat>
              <Stat label="Added to fleet">{v.createdAt ? dateTime(v.createdAt) : "Not recorded"}</Stat>
            </div>
            {v.notes && <p>{v.notes}</p>}
            <h3>Assigned Instructor</h3>
            {!activeAssignments.length && <p>No Instructor Assigned</p>}
            {activeAssignments.map((a: Row) => { const i=currentInstructor(a); return <LinkRow key={a.id} sub={`ID ${i?.id ?? a.instructorId} · ${i?.phone ?? "Contact not recorded"} · ${i?.active === false ? "Inactive" : "Active"} · ${words(a.assignmentType)} · Since ${day(a.startDate,true)}`} extra={<button type="button" onClick={()=>void post(`admin/vehicle-assignments/${a.id}`,{},"Instructor assignment removed")}>Remove Assignment</button>}>{i?.name ?? "Instructor record unavailable"}</LinkRow>; })}
            <label>Search instructors<input placeholder="Search active instructors" value={instructorSearch} onChange={e=>setInstructorSearch(e.target.value)} /></label>
            <div className="op-pair"><select aria-label="Select instructor" id="fg-instructor" defaultValue="">{s.instructors.filter((i: Row)=>i.active!==false&&i.name.toLowerCase().includes(instructorSearch.toLowerCase())).map((i: Row)=><option key={i.id} value={i.id}>{i.name} · #{i.id}</option>)}</select><Action click={()=>{const selected=Number((document.getElementById("fg-instructor") as HTMLSelectElement)?.value); if(selected) void post(`admin/vehicles/${id}/assignments`,{instructor_id:selected,assignment_type:"primary"},"Instructor assigned");}}>{activeAssignments.length ? "Change Instructor" : "Assign Instructor"}</Action></div>
            <h3>Assignment history</h3>
            {!assignments.length && <Empty>No instructor assignment history.</Empty>}
            {assignments.slice().reverse().map((a: Row)=><LinkRow key={a.id} sub={`${day(a.startDate,true)} – ${a.endDate ? day(a.endDate,true) : "Current"} · ${words(a.assignmentType)}`}>{currentInstructor(a)?.name ?? "Instructor"}</LinkRow>)}
            <h3>Operational information</h3>
            {pending.slice(0,2).map((l)=><LinkRow key={l.id} sub={`${day(l.date,true)} · ${l.time}`} extra={l.date===s.today&&l.time<=s.now?"Current / in progress":"Upcoming"}>{find(s.learners,l.learnerId)?.name ?? "Scheduled lesson"}</LinkRow>)}
            {!!v.service && <LinkRow sub={day(v.service,true)}>Upcoming maintenance</LinkRow>}
            {lastService && <LinkRow sub={day(lastService,true)}>Latest service record</LinkRow>}
            {broken && latest && <LinkRow sub={latest.reportedAt ? dateTime(latest.reportedAt) : day(latest.date,true)} extra="Active breakdown">{latest.reason}</LinkRow>}
            {v.status === "operational" && (
              <form
                onSubmit={(e) =>
                  void post(
                    "vehicles/" + id + "/breakdown",
                    dataOf(e),
                    "Vehicle marked unavailable",
                  )
                }
              >
                <label>
                  Breakdown reason
                  <input name="reason" required defaultValue="Won’t start" />
                </label>
                <Action danger>
                  <TriangleAlert size={16} />
                  Report breakdown
                </Action>
              </form>
            )}
            {broken && latest && (
              <>
                <Recovery b={latest} />
                {latest.applied && (
                  <button onClick={() => go("outbox")}>View outbox →</button>
                )}
              </>
            )}
            <h3>Scheduled · {pending.length}</h3>
            {pending.some(
              (l) =>
                l.date === s.today &&
                l.time <= s.now &&
                Number(s.now.slice(0, 2)) * 60 + Number(s.now.slice(-2)) <
                  Number(l.time.slice(0, 2)) * 60 +
                    Number(l.time.slice(-2)) +
                    l.minutes,
            ) && <div className="op-kicker">Lesson in progress</div>}
            {pending.map((l) => (
              <LessonRow l={l} key={l.id} />
            ))}
          </>
        ) : tab === "papers" ? (
          <form
            onSubmit={(e) => {
              const d = dataOf(e);
              void post("admin/vehicles/" + id, d, "Vehicle details saved");
            }}
          >
            {v.status === "retired" || v.active === false ? <p>Vehicle is inactive. <button type="button" onClick={() => void post("admin/vehicles/" + id, { status: "available" }, "Vehicle reactivated")}>Reactivate vehicle</button></p> : <label>Status<select name="status" defaultValue={v.status === "operational" ? "available" : v.status === "in_garage" ? "maintenance" : "broken_down"}>{["available", "maintenance", ...(broken ? ["broken_down"] : [])].map((k) => <option value={k} key={k}>{words(k)}</option>)}</select></label>}
            <label>Registration number<input name="registration" defaultValue={v.plate} required maxLength={20} /></label>
            <div className="op-pair"><label>Brand<input name="make" defaultValue={v.make ?? ""} required /></label><label>Model<input name="model" defaultValue={v.model ?? ""} required /></label></div>
            <label>Vehicle nickname<input name="name" defaultValue={v.name} /></label>
            <div className="op-pair"><label>Type<select name="type" defaultValue={v.type}><option value="car">Car</option><option value="scooter">Scooter</option><option value="other">Other</option></select></label><label>Transmission<select name="gearbox" defaultValue={v.gearbox}><option>Manual</option><option>Automatic</option></select></label></div>
            <div className="op-pair"><label>Fuel type<select name="fuelType" defaultValue={v.fuelType ?? "Petrol"}><option>Petrol</option><option>Diesel</option><option>Electric</option><option>Hybrid</option></select></label><label>Colour<input name="colour" defaultValue={v.colour ?? ""} /></label></div>
            <div className="op-pair"><label>Model year<input name="modelYear" type="number" defaultValue={v.modelYear ?? ""} /></label><label>Odometer<input name="odometer" type="number" min="0" defaultValue={v.odometer ?? ""} /></label></div>
            <label>Notes<textarea name="notes" defaultValue={v.notes ?? ""} maxLength={1000} /></label>
            {papers.map((k) => (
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
        ) : tab === "history" ? (
          <>
            {!latest && <Empty>No breakdowns.</Empty>}
            {(s.vehicleHistory ?? []).filter((h: Row) => h.vehicleId === id).slice().reverse().map((h: Row) => <LinkRow key={`history-${h.id}`} sub={`${day(h.date,true)} · ${h.time}`} extra={words(h.action)}>{h.detail}</LinkRow>)}
            {selected("breakdowns").map((r) => (
              <LinkRow
                key={r.id}
                sub={r.reportedAt ? dateTime(r.reportedAt) : day(r.date, true)}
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
      </section>
    </div>
  );
}
export function RemoveVehicleDialog() {
  const { s, modal, post, close } = useDesk();
  const vehicle = find(s.vehicles, Number(modal?.id));
  if (!vehicle) return null;
  const now = utc(s.today, s.now);
  const lessons = s.lessons.filter((lesson: Row) =>
    lesson.vehicleId === vehicle.id && lesson.status === "scheduled" &&
    utc(lesson.date, lesson.time) + lesson.minutes * 60000 > now,
  );
  const allocations = s.usage.filter((usage: Row) =>
    usage.vehicleId === vehicle.id && utc(usage.date, usage.end) > now,
  );
  const unresolvedBreakdowns = s.breakdowns.filter((fault: Row) => fault.vehicleId === vehicle.id && !fault.applied);
  const activeAssignments = (s.vehicleAssignments ?? []).filter((assignment: Row) => assignment.vehicleId === vehicle.id && !assignment.endDate);
  const blocked = lessons.length > 0 || allocations.length > 0 || unresolvedBreakdowns.length > 0;
  return (
    <Sheet title="Remove vehicle" sub="Fleet deactivation">
      <div className="op-stats">
        <Stat label="Brand">{vehicle.make || "Not recorded"}</Stat>
        <Stat label="Model">{vehicle.model || "Not recorded"}</Stat>
        <Stat label="Registration number">{vehicle.plate}</Stat>
        <Stat label="Vehicle nickname">{vehicle.name || "Not recorded"}</Stat>
      </div>
      <Warning>Are you sure you want to remove this vehicle from the fleet? This action will make the vehicle unavailable for future allocations.</Warning>
      {activeAssignments.length > 0 && <p>Confirming will end {activeAssignments.length} active instructor assignment(s). Their assignment history will be preserved.</p>}
      {lessons.length > 0 && <p role="alert">Removal is blocked by {lessons.length} upcoming or ongoing scheduled lesson(s). Resolve them first; no lessons will be transferred.</p>}
      {allocations.length > 0 && <p role="alert">Removal is blocked by {allocations.length} active or upcoming vehicle allocation(s). Resolve them first.</p>}
      {unresolvedBreakdowns.length > 0 && <p role="alert">Removal is blocked by {unresolvedBreakdowns.length} unresolved breakdown incident(s). Resolve them first.</p>}
      <div className="op-pair">
        <Action primary={false} click={close}>Cancel</Action>
        <Action danger disabled={blocked} click={async () => {
          const result = await post("admin/vehicles/" + vehicle.id + "/deactivate", {}, "Vehicle removed from active fleet", "PATCH");
          if (result) {
            modal?.onRemoved?.();
            close();
          }
        }}>Confirm Remove</Action>
      </div>
    </Sheet>
  );
}
export function Fines() {
  const { s, post } = useDesk();
  return (
    <div className="op-columns">
      <form
        className="op-panel"
        onSubmit={(e) => {
          const d = dataOf(e);
          void post(
            "fines",
            { ...d, cost: +d.cost, vehicleId: +d.vehicleId },
            "Fine recorded",
          );
        }}
      >
        <h2>Find the driver</h2>
        <p>
          Check lesson records and non-lesson usage at the time of the fine.
        </p>
        <label>
          Vehicle
          <select name="vehicleId">
            {s.vehicles.map((v: Row) => (
              <option key={v.id} value={v.id}>
                {v.name} · {v.plate}
              </option>
            ))}
          </select>
        </label>
        <DateField value={s.today} />
        <Times />
        <Cost />
        <Action>Trace fine</Action>
      </form>
      <section>
        {[...s.fines].reverse().map((f) => (
          <LinkRow
            key={f.id}
            sub={
              day(f.date) +
              " · " +
              f.time +
              " · " +
              find(s.vehicles, f.vehicleId)?.name
            }
            extra={rupee(f.cost)}
          >
            {f.driver}
          </LinkRow>
        ))}
      </section>
    </div>
  );
}
