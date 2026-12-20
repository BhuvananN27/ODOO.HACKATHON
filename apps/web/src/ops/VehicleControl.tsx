import { useRef, useState, useEffect } from "react";
import { CarFront, ChevronRight, Check, Search } from "lucide-react";
import { type Row, words, day } from "./elements";
import { utc } from "../../../../packages/shared/rules";

export function matches(v: Row, q: string, extra = "") {
  const normalize = (text: string) => text.toLowerCase().replace(/[\s-]/g, "");
  return normalize(
    [
      v.name,
      v.plate,
      v.make,
      v.model,
      v.type,
      v.gearbox,
      "#" + v.id,
      extra,
    ].join(" "),
  ).includes(normalize(q));
}

export function snapshot(s: Row, v: Row) {
  const now = utc(s.today, s.now);
  const trips = s.lessons
    .filter((l: Row) => l.vehicleId === v.id && l.status === "scheduled")
    .sort((a: Row, b: Row) => utc(a.date, a.time) - utc(b.date, b.time));
  const next = trips.find((l: Row) => utc(l.date, l.time) > now);
  const using = trips.some(
    (l: Row) =>
      utc(l.date, l.time) <= now &&
      utc(l.date, l.time) + 60000 * l.minutes > now,
  );
  const allocated = s.usage.some(
    (u: Row) =>
      u.vehicleId === v.id &&
      u.date === s.today &&
      u.time <= s.now &&
      u.end > s.now,
  );
  const state =
    v.status === "retired" || v.active === false
      ? "Inactive"
      : v.status === "broken_down"
        ? "Breakdown"
        : v.status === "in_garage"
          ? "Maintenance"
          : v.status !== "operational"
            ? words(v.status)
            : ["rc", "insurance", "puc"].some((k) => !v[k] || v[k] < s.today)
              ? "Check papers"
              : using
                ? "In lesson"
                : allocated
                  ? "Allocated"
                  : "Free now";
  return {
    state,
    when: next ? utc(next.date, next.time) : Infinity,
    next: next
      ? (next.date === s.today ? "Today" : day(next.date)) + " · " + next.time
      : "No lessons",
  };
}

export function Studio({ v }: { v: Row }) {
  const [failed, set] = useState(false);
  return (
    <div className="vr-studio">
      {failed || !["car", "scooter"].includes(v.type) ? (
        <>
          <CarFront size={45} />
          No preview
        </>
      ) : (
        <>
          <img
            src={"/training-" + v.type + ".webp"}
            alt={"Example " + v.type}
            onError={() => set(true)}
          />
          <small>Representative model</small>
        </>
      )}
    </div>
  );
}

export function FleetRows({
  rows,
  select,
}: {
  rows: Row[];
  select: (id: number) => void;
}) {
  const [peek, set] = useState<number>();
  const timer = useRef<number>(0);
  const stop = () => window.clearTimeout(timer.current);
  useEffect(() => stop, []);
  function preview(id: number) {
    stop();
    timer.current = window.setTimeout(() => set(id), 210);
  }
  const shown = rows.find((r) => r.v.id === peek) ?? rows[0];
  if (!shown)
    return (
      <p role="status">
        No matching vehicles. Try another registration or clear filters.
      </p>
    );
  const { v, info, assigned, due } = shown;
  return (
    <div className="vr-grid">
      <div className="vr-table">
        <div className="vr-line vr-label">
          <span>Vehicle</span>
          <span>Class</span>
          <span>Status</span>
          <span>Next lesson</span>
        </div>
        {rows.map(({ v: r, info: m }) => (
          <button
            key={r.id}
            className="vr-line"
            type="button"
            data-preview={v.id === r.id}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") preview(r.id);
            }}
            onPointerLeave={stop}
            onFocus={() => preview(r.id)}
            onBlur={stop}
            onClick={() => {
              stop();
              set(r.id);
              select(r.id);
            }}
          >
            <span>
              <b>{r.name}</b>
              <small>{r.plate}</small>
            </span>
            <span>
              {words(r.type)}
              <small>{r.gearbox}</small>
            </span>
            <span data-condition={m.state}>{m.state}</span>
            <span>{m.next}</span>
            <ChevronRight size={16} />
          </button>
        ))}
      </div>
      <div className="vr-peek">
        <Studio key={v.type} v={v} />
        <div key={v.id}>
          <small>
            #{v.id}　{v.plate}
          </small>
          <h2>{v.name}</h2>
          <span data-condition={info.state}>{info.state}</span>
          <dl>
            {[
              [
                "Class",
                [v.make, v.model, words(v.type), v.gearbox]
                  .filter(Boolean)
                  .join(" · "),
              ],
              ["Instructor", assigned || "Unassigned"],
              ["Next lesson", info.next],
              ["Due soon", due],
            ].map(
              ([k, val]) =>
                val && (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{val}</dd>
                  </div>
                ),
            )}
          </dl>
          <button type="button" onClick={() => select(v.id)}>
            Inspect vehicle <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function VehiclePicker({
  rows,
  value,
  onChange,
  slot = false,
  name,
}: {
  rows: Row[];
  value?: number | string;
  onChange?: (n: number) => void;
  slot?: boolean;
  name?: string;
}) {
  const [local, set] = useState<number>(),
    [q, search] = useState(""),
    [expanded, expand] = useState(false);
  const current = rows.find((v) => v.id === Number(value ?? local));
  const filtered = rows.filter((v) => matches(v, q));
  const group = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (expanded) group.current?.scrollIntoView({ block: "nearest" });
  }, [expanded]);
  const close = () => {
    expand(false);
    search("");
  };
  function pick(id: number) {
    set(id);
    onChange?.(id);
    close();
    group.current?.querySelector("button")?.focus();
  }
  return (
    <div
      className="vr-picker"
      ref={group}
      onKeyDown={(e) => {
        if (!expanded) return;
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          close();
          group.current?.querySelector("button")?.focus();
        }
        const items = [
          ...e.currentTarget.querySelectorAll<HTMLButtonElement>(
            ".vr-choices button",
          ),
        ];
        const i = items.indexOf(document.activeElement as HTMLButtonElement);
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          items[
            (i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length
          ]?.focus();
        }
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
          e.preventDefault();
          if (filtered.length) pick(filtered[0].id);
        }
      }}
    >
      <span>Vehicle</span>
      {name && <input type="hidden" name={name} value={current?.id ?? ""} />}
      <button
        type="button"
        aria-label={
          current
            ? "Vehicle, " + current.name + " " + current.plate
            : "Select vehicle"
        }
        aria-expanded={expanded}
        onClick={() => (expanded ? close() : expand(true))}
      >
        {current ? (
          <span>
            {current.name}
            <small>
              {current.plate} · {current.gearbox}
            </small>
          </span>
        ) : (
          "Select vehicle"
        )}
        <Search size={16} />
      </button>
      {expanded && (
        <div className="vr-choices">
          <input
            autoFocus
            type="search"
            aria-label="Find a vehicle"
            placeholder="Name or plate"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
          <small>
            {slot ? "Available for this lesson" : "Matching vehicles"} ·{" "}
            {filtered.length}
          </small>
          {filtered.map((v) => (
            <button
              type="button"
              key={v.id}
              aria-pressed={v.id === current?.id}
              onClick={() => pick(v.id)}
            >
              <span>
                {v.name} · {v.plate}
                <small>
                  {[words(v.type), v.gearbox, !slot && words(v.status)]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </span>
              {current?.id === v.id && <Check size={16} />}
            </button>
          ))}
          {!filtered.length && <p>No matching vehicles</p>}
        </div>
      )}
    </div>
  );
}
