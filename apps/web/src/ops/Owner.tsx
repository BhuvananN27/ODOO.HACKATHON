import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarRange,
  Car,
  ChartNoAxesCombined,
  ChevronRight,
  Clock3,
  Home,
  Navigation,
  Plus,
  RefreshCw,
  ShieldAlert,
  Star,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  useDesk,
  adminApi,
  Tabs,
  rupee,
  day,
  dateTime,
  find,
  LinkRow,
  Empty,
  type Row,
} from "./elements";
import {
  calendarDaysBetween,
  deadlineStatus,
} from "../../../../packages/shared/rules";
import { LiveRouteMap } from "./LiveRouteMap";

const pct = (n: number, d: number) =>
  d ? `${Math.round((100 * n) / d)}%` : "—";

function initialsOf(name: string) {
  const parts = String(name || "FG")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? ""))
    .toUpperCase()
    .slice(0, 2);
}

function greetingOf(nowHHMM: string) {
  const h = Number(String(nowHHMM || "09:00").slice(0, 2));
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function OwnerPulseCard({
  kicker,
  title,
  subtitle,
  meta,
  ctaLabel,
  onCta,
}: {
  kicker: string;
  title: string;
  subtitle: string;
  meta: string;
  ctaLabel: string;
  onCta: () => void;
}) {
  return (
    <section className="fg-l-session-card" aria-label="School pulse">
      <div className="fg-l-session-top">
        <div className="fg-l-session-copy">
          <span className="fg-l-session-kicker">{kicker}</span>
          <h2 className="fg-l-session-title">{title}</h2>
          <span className="fg-l-session-sub">{subtitle}</span>
        </div>
        <span className="fg-l-session-pin" aria-hidden="true">
          <TrendingUp size={20} />
        </span>
      </div>

      <div className="fg-l-session-route-wrap" aria-hidden="true">
        <svg
          className="fg-l-session-route"
          viewBox="0 0 320 36"
          preserveAspectRatio="none"
        >
          <path
            d="M 0 24 C 95 24, 145 26, 200 16 C 242 9, 278 11, 320 11"
            fill="none"
            stroke="var(--t-accent)"
            strokeWidth="2.8"
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
            strokeDasharray="6 7"
          />
        </svg>
        <span className="fg-l-route-dot fg-l-route-dot-start" />
        <span className="fg-l-route-dot fg-l-route-dot-end" />
      </div>

      <div className="fg-l-session-foot">
        <span className="fg-l-session-meta">{meta}</span>
        <button type="button" className="fg-t-map-cta" onClick={onCta}>
          {ctaLabel}
        </button>
      </div>
    </section>
  );
}

export function OwnerOverview() {
  const { s, me, go, open } = useDesk();
  const [range, setRange] = useState("month");
  const [heroMode, setHeroMode] = useState<"pulse" | "map">("pulse");
  const [mapOpen, setMapOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [custom, setCustom] = useState({
    from: s.today.slice(0, 8) + "01",
    to: s.today,
  });

  const {
    data: report,
    error,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["opreport", "owner-overview", range, custom.from, custom.to],
    queryFn: async () => {
      const period = range === "day" ? "today" : range;
      const suffix =
        range === "custom"
          ? `?from=${encodeURIComponent(custom.from)}&to=${encodeURIComponent(custom.to)}`
          : "?period=" + period;
      const [dashboard, revenue, conversion, fleet] = await Promise.all([
        adminApi("dashboard" + suffix),
        adminApi("dashboard/revenue" + suffix),
        adminApi("dashboard/conversion" + suffix),
        adminApi("dashboard/fleet-costs" + suffix),
      ]);
      return {
        from: dashboard.from,
        to: dashboard.to,
        income: dashboard.revenue_collected,
        outstanding: dashboard.outstanding_amount,
        enrollments: dashboard.new_enrollments,
        enquiries: conversion.enquiries,
        enrolled: conversion.enrollments,
        passed: conversion.rto.passed,
        firstAttempts: conversion.rto.first_attempts,
        byCourse: revenue.by_course,
        trend: revenue.trend,
        rto: conversion.rto,
        vehicles: fleet.vehicles.map((v: Row) => ({
          name: v.name,
          cost: v.fuel + v.maintenance,
          breakdowns: s.breakdowns.filter(
            (b: Row) =>
              b.vehicleId === v.vehicle_id &&
              b.date >= dashboard.from &&
              b.date <= dashboard.to,
          ).length,
        })),
      };
    },
    refetchInterval: 60000,
  });

  const current = error ? null : report;
  const from = current?.from ?? s.today;
  const to = current?.to ?? s.today;
  const inPeriod = (row: Row) => row.date >= from && row.date <= to;
  const dueInvoices = s.invoices.filter((i: Row) => i.total > i.paid);
  const periodInvoices = s.invoices.filter(inPeriod);
  const paymentStatuses = {
    paid: periodInvoices.filter((i: Row) => i.paid >= i.total).length,
    partial: periodInvoices.filter(
      (i: Row) => i.paid > 0 && i.paid < i.total,
    ).length,
    unpaid: periodInvoices.filter((i: Row) => i.paid <= 0).length,
  };
  const fleetCost =
    current?.vehicles.reduce((sum: number, v: Row) => sum + v.cost, 0) ?? 0;
  const operationalCount = s.vehicles.filter(
    (v: Row) => v.status === "operational",
  ).length;
  const alerts = s.vehicles
    .flatMap((vehicle: Row) =>
      ["insurance", "puc", "service"].flatMap((key) => {
        const date = vehicle[key];
        const status = deadlineStatus(date, s.today);
        return status === "valid" || status === "missing"
          ? []
          : [
              {
                vehicle,
                key,
                date,
                status,
                daysRemaining: calendarDaysBetween(s.today, date),
              },
            ];
      }),
    )
    .sort((a: Row, b: Row) => a.daysRemaining - b.daysRemaining)
    .slice(0, 5);

  const isOwner = me?.role === "owner";
  const firstName = String(me?.name || (isOwner ? "Owner" : "Admin")).split(
    /\s+/,
  )[0];
  const initials = initialsOf(me?.name || (isOwner ? "Owner" : "Admin"));
  const primaryRoute = isOwner ? "reports" : "billing";
  const primaryCtaLabel = isOwner ? "Reports" : "Billing";
  const primaryBannerTitle = isOwner
    ? "Open business reports"
    : "Open billing & ledger";
  const primaryBannerSub = isOwner
    ? "Revenue breakdown, RTO pass rate & shareable links"
    : "Invoices, pending dues, payments & fee status";
  const maxTrend = current?.trend?.length
    ? Math.max(...current.trend.map((x: Row) => x.amount))
    : 0;
  const courseEntries = Object.entries(current?.byCourse ?? {}) as [
    string,
    number,
  ][];

  return (
    <div className="fg-t-stack">
      <header className="fg-t-hero">
        <div>
          <h1>
            {greetingOf(s.now)},
            <br />
            {firstName}
          </h1>
          <p className="fg-t-sub">
            {day(s.today, true)} · {isOwner ? "Owner desk" : "Admin desk"} ·{" "}
            {operationalCount}/{s.vehicles.length} vehicles ready
          </p>
        </div>
        <button
          type="button"
          className="fg-t-avatar-btn"
          aria-label="Account & appearance"
          onClick={() => open("account")}
        >
          <span className="fg-t-avatar">{initials}</span>
        </button>
      </header>

      {error && (
        <p role="alert" className="op-warning">
          Could not refresh owner figures. Use Refresh data to retry.
        </p>
      )}

      {/* Primary 2-Column Tactile Bento Grid */}
      <div className="fg-t-home-grid">
        <div style={{ display: "grid", gap: 14 }}>
          {isOwner ? (
            <>
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="fg-t-mode-pill"
                  aria-expanded={mapOpen}
                  onClick={() => setMapOpen((value) => !value)}
                >
                  <Navigation size={11} />
                  {mapOpen ? "Hide live map" : "Live Map"}
                </button>
              </div>
              {mapOpen && (
                <LiveRouteMap
                  kicker="FirstGear Fleet Hub"
                  title="Kothrud Academy, Pune"
                  subtitle={`${operationalCount} of ${s.vehicles.length} vehicles operational · ${alerts.length} alert(s)`}
                  destinationAddress="Kothrud, Pune"
                  destinationLabel="FirstGear Academy"
                  originLabel="Your location"
                  metaText={`${s.instructors.length} instructors · ${s.learners.length} learners`}
                  ctaLabel="Fleet"
                  onCta={() => go("fleet")}
                  ariaLabel="FirstGear campus hub map"
                />
              )}
            </>
          ) : (
            <div>
              <div className="fg-t-section-label">
                <span>{heroMode === "map" ? "Campus hub" : "School pulse"}</span>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <button
                    type="button"
                    className="fg-t-mode-pill"
                    aria-pressed={heroMode === "map"}
                    onClick={() =>
                      setHeroMode(heroMode === "map" ? "pulse" : "map")
                    }
                  >
                    <Navigation size={11} />
                    {heroMode === "map" ? "Pulse card" : "Live map"}
                  </button>
                  <small>{range === "day" ? "Today" : range}</small>
                </div>
              </div>

              {heroMode === "map" ? (
                <LiveRouteMap
                  kicker="FirstGear Fleet Hub"
                  title="Kothrud Academy, Pune"
                  subtitle={`${operationalCount} of ${s.vehicles.length} vehicles operational · ${alerts.length} alert(s)`}
                  destinationAddress="Kothrud, Pune"
                  destinationLabel="FirstGear Academy"
                  originLabel="Your location"
                  metaText={`${s.instructors.length} instructors · ${s.learners.length} learners`}
                  ctaLabel="Fleet"
                  onCta={() => go("fleet")}
                  ariaLabel="FirstGear campus hub map"
                />
              ) : (
                <OwnerPulseCard
                  kicker={
                    current
                      ? `Collected · ${day(current.from)} – ${day(current.to)}`
                      : "School pulse · Live"
                  }
                  title={current ? rupee(current.income) : "Loading…"}
                  subtitle={
                    current
                      ? `${current.enrollments} new enrollments · ${pct(current.passed, current.firstAttempts)} first-try pass rate`
                      : error
                        ? "Live owner figures are unavailable."
                        : "Loading live school figures…"
                  }
                  meta={
                    current
                      ? `${current.enquiries}→${current.enrolled} conv · ${rupee(fleetCost)} fleet`
                      : "Syncing SQLite ledger…"
                  }
                  ctaLabel={primaryCtaLabel}
                  onCta={() => go(primaryRoute)}
                />
              )}
            </div>
          )}

          {/* Primary Amber Action Banner */}
          <button
            type="button"
            className="fg-t-cta"
            onClick={() => go(primaryRoute)}
          >
            <span className="fg-t-cta-copy">
              <strong>{primaryBannerTitle}</strong>
              <small>{primaryBannerSub}</small>
            </span>
            <span className="fg-t-cta-circle">
              <ArrowRight size={20} />
            </span>
          </button>

          {/* 2-Column Split KPI Cards */}
          <div className="fg-t-kpis">
            <button
              type="button"
              className="fg-t-kpi"
              onClick={() => go("enquiries")}
            >
              <strong>{current ? current.enrollments : "—"}</strong>
              <span>New enrollments</span>
              <small>
                {current
                  ? `${pct(current.enrolled, current.enquiries)} conv. (${current.enquiries} leads)`
                  : "Enquiry funnel"}
              </small>
            </button>

            <button
              type="button"
              className="fg-t-kpi"
              data-dark="true"
              onClick={() => go("billing")}
            >
              <strong>
                <Star
                  size={19}
                  style={{ color: "var(--t-accent-hi)" }}
                  fill="var(--t-accent-hi)"
                />
                {current ? rupee(current.outstanding) : "—"}
              </strong>
              <span>Outstanding fees</span>
              <small>{dueInvoices.length} unpaid invoice(s)</small>
            </button>
          </div>
        </div>

        {/* Right Bento Column: Period controls + Snapshot + Revenue by Course */}
        <div style={{ display: "grid", gap: 14 }}>
          <div className="op-bar">
            <Tabs
              list={["day", "week", "month", "custom"]}
              set={setRange}
              value={range}
            />
            <button
              type="button"
              className="fg-t-see-all"
              onClick={() => void refetch()}
              disabled={isFetching}
              style={{ minHeight: 36, padding: "6px 12px" }}
            >
              <RefreshCw size={13} /> Refresh data
            </button>
          </div>

          {range === "custom" && (
            <div className="fg-t-panel" style={{ padding: 14 }}>
              <div className="op-bar">
                <label style={{ flex: 1 }}>
                  From
                  <input
                    aria-label="Report start date"
                    type="date"
                    value={custom.from}
                    max={custom.to}
                    onChange={(e) =>
                      setCustom((v) => ({ ...v, from: e.target.value }))
                    }
                  />
                </label>
                <label style={{ flex: 1 }}>
                  To
                  <input
                    aria-label="Report end date"
                    type="date"
                    value={custom.to}
                    min={custom.from}
                    max={s.today}
                    onChange={(e) =>
                      setCustom((v) => ({ ...v, to: e.target.value }))
                    }
                  />
                </label>
              </div>
            </div>
          )}

          <div className="fg-t-kpis">
            <button
              type="button"
              className="fg-t-kpi"
              onClick={() => go("licences")}
            >
              <strong>
                {current ? pct(current.passed, current.firstAttempts) : "—"}
              </strong>
              <span>First-try pass</span>
              <small>
                {current
                  ? `${current.passed}/${current.firstAttempts} first attempts`
                  : "RTO performance"}
              </small>
            </button>

            <button
              type="button"
              className="fg-t-kpi"
              onClick={() => go("fleet")}
            >
              <strong>{current ? rupee(fleetCost) : "—"}</strong>
              <span>Fleet running cost</span>
              <small>
                {alerts.length ? `${alerts.length} deadline alert(s)` : "All compliant"}
              </small>
            </button>
          </div>

          <section className="fg-t-panel" aria-label="Revenue by course">
            <div className="fg-bento-card-top">
              <div>
                <span className="fg-t-card-eyebrow">
                  {current
                    ? `${day(current.from)} – ${day(current.to)}`
                    : "Selected period"}
                  {isFetching ? " · Updating" : ""}
                </span>
                <h3 style={{ marginTop: 4 }}>Revenue by course</h3>
              </div>
              <button
                type="button"
                className="fg-t-see-all"
                onClick={() => go("billing")}
              >
                Billing
              </button>
            </div>

            {!current ? (
              <p role="status" style={{ margin: 0 }}>
                {error
                  ? "Live owner figures are unavailable."
                  : "Loading live school figures…"}
              </p>
            ) : courseEntries.length && current.income > 0 ? (
              <div className="fg-bento-skillbars">
                {courseEntries.map(([name, amount]) => {
                  const share = pct(Number(amount), current.income);
                  return (
                    <div
                      className="fg-bento-skillrow"
                      key={name}
                      style={{ gridTemplateColumns: "118px 1fr 78px" }}
                    >
                      <span>{name}</span>
                      <div className="fg-bento-bar">
                        <i style={{ width: share === "—" ? "0%" : share }} />
                      </div>
                      <b>{rupee(Number(amount))}</b>
                    </div>
                  );
                })}
              </div>
            ) : (
              <Empty>No collected payments in this period.</Empty>
            )}

            <div className="fg-bento-badges">
              <span className="fg-bento-pill" data-tone="green">
                Paid: {paymentStatuses.paid}
              </span>
              <span className="fg-bento-pill" data-tone="amber">
                Part paid: {paymentStatuses.partial}
              </span>
              <span className="fg-bento-pill" data-tone="ember">
                Unpaid: {paymentStatuses.unpaid}
              </span>
            </div>

            {current && (
              <div className="fg-t-points-note">
                <span>
                  Enquiries → enrolled: {current.enquiries} → {current.enrolled}
                </span>
                <span>
                  RTO: {current.rto.passed} · {current.rto.later_passes} ·{" "}
                  {current.rto.failed}
                </span>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Secondary 2-Column Bento Split */}
      {current && (
        <div className="fg-bento-split">
          <div style={{ display: "grid", gap: 14 }}>
            <section className="fg-t-panel">
              <h3>Collected trend</h3>
              {current.trend.length ? (
                <div className="fg-bento-skillbars">
                  {current.trend.map((point: Row) => {
                    const w = pct(point.amount, maxTrend);
                    return (
                      <div
                        className="fg-bento-skillrow"
                        key={point.date}
                        style={{ gridTemplateColumns: "92px 1fr 82px" }}
                      >
                        <span>{day(point.date)}</span>
                        <div className="fg-bento-bar">
                          <i style={{ width: w === "—" ? "0%" : w }} />
                        </div>
                        <b>{rupee(point.amount)}</b>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <Empty>No collected payments in this period.</Empty>
              )}
            </section>

            <section className="fg-t-panel">
              <div className="fg-bento-card-top">
                <h3>Recent payments</h3>
                <button
                  type="button"
                  className="fg-t-see-all"
                  onClick={() => go("billing")}
                >
                  Open billing
                </button>
              </div>
              {s.payments.some(inPeriod) ? (
                [...s.payments]
                  .filter(inPeriod)
                  .reverse()
                  .slice(0, 5)
                  .map((p: Row) => (
                    <LinkRow
                      key={p.id}
                      sub={`${p.paidAt ? dateTime(p.paidAt) : day(p.date, true)} · Invoice #${p.invoiceId} · ${p.method}`}
                      extra={rupee(p.amount)}
                    >
                      {find(s.learners, p.learnerId)?.name ?? "Learner"}
                    </LinkRow>
                  ))
              ) : (
                <Empty>No payments in this period.</Empty>
              )}
            </section>
          </div>

          <div style={{ display: "grid", gap: 14 }}>
            <section className="fg-t-panel">
              <div className="fg-bento-card-top">
                <h3>Pending dues</h3>
                <button
                  type="button"
                  className="fg-t-see-all"
                  onClick={() => go("billing")}
                >
                  Review invoices
                </button>
              </div>
              {dueInvoices.length ? (
                dueInvoices.slice(0, 5).map((i: Row) => (
                  <LinkRow
                    key={i.id}
                    sub={`Invoice #${i.id} · ${day(i.date, true)}`}
                    extra={rupee(i.total - i.paid)}
                  >
                    {find(s.learners, i.learnerId)?.name ?? "Learner"}
                  </LinkRow>
                ))
              ) : (
                <Empty>All invoices are settled.</Empty>
              )}
            </section>

            <section className="fg-t-panel">
              <div className="fg-bento-card-top">
                <h3>Fleet deadlines</h3>
                <button
                  type="button"
                  className="fg-t-see-all"
                  onClick={() => go("fleetAlerts")}
                >
                  Open alerts
                </button>
              </div>
              {alerts.length ? (
                alerts.map((a: Row) => (
                  <LinkRow
                    key={`${a.vehicle.id}-${a.key}`}
                    sub={`${a.key.toUpperCase()} · ${day(a.date, true)}`}
                    extra={
                      <span
                        className="fg-bento-pill"
                        data-tone={a.status === "expired" ? "ember" : "amber"}
                      >
                        {a.status === "expired" ? "Expired" : "Due soon"}
                      </span>
                    }
                  >
                    {a.vehicle.name} · {a.vehicle.plate}
                  </LinkRow>
                ))
              ) : (
                <Empty>
                  No compliance or service deadlines need attention.
                </Empty>
              )}
            </section>

            <section className="fg-t-panel">
              <div className="fg-bento-card-top">
                <h3>Fleet cost by vehicle</h3>
                <button
                  type="button"
                  className="fg-t-see-all"
                  onClick={() => go("fleet")}
                >
                  Open fleet
                </button>
              </div>
              {current.vehicles.length ? (
                current.vehicles.slice(0, 6).map((v: Row) => (
                  <LinkRow
                    key={v.name}
                    sub={`${v.breakdowns} breakdown(s)`}
                    extra={rupee(v.cost)}
                  >
                    {v.name}
                  </LinkRow>
                ))
              ) : (
                <Empty>No fleet records.</Empty>
              )}
            </section>
          </div>
        </div>
      )}

      {/* 3-Column Bento Shortcut Strip */}
      <div className="fg-bento-tri">
        <button
          type="button"
          className="fg-t-setting-row"
          onClick={() => go("fleet")}
        >
          <span className="fg-t-setting-left">
            <span className="fg-t-setting-ico">
              <Car size={18} />
            </span>
            <span>
              <strong>Fleet management</strong>
              <small>
                {operationalCount}/{s.vehicles.length} operational
              </small>
            </span>
          </span>
          <ChevronRight size={17} style={{ color: "var(--t-subtle)" }} />
        </button>

        <button
          type="button"
          className="fg-t-setting-row"
          onClick={() => go("fines")}
        >
          <span className="fg-t-setting-left">
            <span className="fg-t-setting-ico">
              <ShieldAlert size={18} />
            </span>
            <span>
              <strong>Fine attribution</strong>
              <small>Trace challans to drivers</small>
            </span>
          </span>
          <ChevronRight size={17} style={{ color: "var(--t-subtle)" }} />
        </button>

        <button
          type="button"
          className="fg-t-setting-row"
          onClick={() => go(isOwner ? "payroll" : "learners")}
        >
          <span className="fg-t-setting-left">
            <span className="fg-t-setting-ico">
              {isOwner ? <Clock3 size={18} /> : <Users size={18} />}
            </span>
            <span>
              <strong>
                {isOwner ? "Instructor payroll" : "Learner records"}
              </strong>
              <small>
                {isOwner
                  ? `${s.instructors.length} active instructors`
                  : `${s.learners.length} registered learners`}
              </small>
            </span>
          </span>
          <ChevronRight size={17} style={{ color: "var(--t-subtle)" }} />
        </button>
      </div>

      {/* Mobile-Only Floating Bottom Quick Bar */}
      <nav className="fg-t-bnav" aria-label="Quick navigation">
        <a href={isOwner ? "#/admin" : "#/overview"} aria-current="page">
          <Home size={20} />
          Home
        </a>
        <a href={isOwner ? "#/admin/schedule" : "#/schedule"}>
          <CalendarRange size={20} />
          Board
        </a>
        <button
          type="button"
          className="fg-t-plus"
          aria-label="Quick actions"
          onClick={() => setQuickOpen(true)}
        >
          <Plus size={22} />
        </button>
        <a href={isOwner ? "#/admin/finance" : "#/billing"}>
          <Wallet size={20} />
          Billing
        </a>
        <a href={isOwner ? "#/admin/fleet" : "#/fleet"}>
          <Car size={20} />
          Fleet
        </a>
      </nav>

      {quickOpen && (
        <div
          className="fg-t-quick-mask"
          role="dialog"
          aria-label="Quick actions"
          onClick={() => setQuickOpen(false)}
        >
          <div
            className="fg-t-quick-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Quick actions</h3>
            <button
              type="button"
              onClick={() => {
                setQuickOpen(false);
                open("lead");
              }}
            >
              <span>New enquiry</span>
              <Users size={17} />
            </button>
            <button
              type="button"
              onClick={() => {
                setQuickOpen(false);
                go(isOwner ? "reports" : "schedule");
              }}
            >
              <span>{isOwner ? "Business reports" : "Day board"}</span>
              {isOwner ? (
                <ChartNoAxesCombined size={17} />
              ) : (
                <CalendarRange size={17} />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setQuickOpen(false);
                go("fleetRescue");
              }}
            >
              <span>Breakdown rescue</span>
              <ShieldAlert size={17} />
            </button>
            <button
              type="button"
              onClick={() => {
                setQuickOpen(false);
                go(isOwner ? "payroll" : "accounts");
              }}
            >
              <span>{isOwner ? "Instructor payroll" : "Manage accounts"}</span>
              {isOwner ? <Clock3 size={17} /> : <Users size={17} />}
            </button>
            <button
              type="button"
              onClick={() => {
                setQuickOpen(false);
                open("account");
              }}
            >
              <span>Account &amp; appearance</span>
              <ChevronRight size={17} />
            </button>
            <button
              type="button"
              onClick={() => setQuickOpen(false)}
              className="op-hot"
              style={{ justifyContent: "center" }}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
