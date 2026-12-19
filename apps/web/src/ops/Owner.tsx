import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useDesk, adminApi, Stat, Tabs, rupee, day, dateTime, find, LinkRow, Empty, type Row } from "./elements";
import { calendarDaysBetween, deadlineStatus } from "../../../../packages/shared/rules";

const pct = (n: number, d: number) => d ? `${Math.round(100 * n / d)}%` : "—";

export function OwnerOverview() {
  const { s, go } = useDesk();
  const [range, setRange] = useState("month");
  const [custom, setCustom] = useState({ from: s.today.slice(0, 8) + "01", to: s.today });
  const { data: report, error, isFetching, refetch } = useQuery({
    queryKey: ["opreport", "owner-overview", range, custom.from, custom.to],
    queryFn: async () => {
      const period = range === "day" ? "today" : range;
      const suffix = range === "custom"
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
          breakdowns: s.breakdowns.filter((b: Row) => b.vehicleId === v.vehicle_id && b.date >= dashboard.from && b.date <= dashboard.to).length,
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
    partial: periodInvoices.filter((i: Row) => i.paid > 0 && i.paid < i.total).length,
    unpaid: periodInvoices.filter((i: Row) => i.paid <= 0).length,
  };
  const fleetCost = current?.vehicles.reduce((sum: number, v: Row) => sum + v.cost, 0) ?? 0;
  const alerts = s.vehicles.flatMap((vehicle: Row) =>
    ["insurance", "puc", "service"].flatMap((key) => {
      const date = vehicle[key];
      const status = deadlineStatus(date, s.today);
      return status === "valid" || status === "missing"
        ? []
        : [{ vehicle, key, date, status, daysRemaining: calendarDaysBetween(s.today, date) }];
    }),
  ).sort((a: Row, b: Row) => a.daysRemaining - b.daysRemaining).slice(0, 5);
  return (
    <>
      <div className="op-bar">
        <Tabs list={["day", "week", "month", "custom"]} set={setRange} value={range} />
        <span>{current ? `${day(current.from, true)} – ${day(current.to, true)}` : "Selected period"}{isFetching ? " · Updating" : ""}</span>
        {range === "custom" && <>
          <label>From<input aria-label="Report start date" type="date" value={custom.from} max={custom.to} onChange={(e) => setCustom((v) => ({ ...v, from: e.target.value }))} /></label>
          <label>To<input aria-label="Report end date" type="date" value={custom.to} min={custom.from} max={s.today} onChange={(e) => setCustom((v) => ({ ...v, to: e.target.value }))} /></label>
        </>}
        <button type="button" onClick={() => void refetch()} disabled={isFetching}>Refresh data</button>
      </div>
      {error && <p role="alert" className="op-warning">Could not refresh owner figures. Use Refresh data to retry.</p>}
      {!current ? <p role="status">{error ? "Live owner figures are unavailable." : "Loading live school figures…"}</p> : (
        <div className="op-stats">
          <Stat label="Collected · selected period">{rupee(current.income)}</Stat>
          <Stat label="Outstanding fees">{rupee(current.outstanding)}</Stat>
          <Stat label="New enrollments">{current.enrollments}</Stat>
          <Stat label="Enquiry conversion">{pct(current.enrolled, current.enquiries)}</Stat>
          <Stat label="First attempt pass rate">{pct(current.passed, current.firstAttempts)}</Stat>
          <Stat label="Fleet running costs">{rupee(fleetCost)}</Stat>
        </div>
      )}
      {current && <div className="op-columns">
        <section>
          <h2>Revenue by course</h2>
          {Object.entries(current.byCourse).map(([name, amount]) => (
            <div className="op-chart" key={name}><div className="op-bar">{name}<strong>{rupee(Number(amount))}</strong></div><i style={{ width: pct(Number(amount), current.income) }} /></div>
          ))}
          {!current.income && <Empty>No collected payments in this period.</Empty>}
          <h2>Collected trend</h2>
          {current.trend.map((point: Row) => (
            <div className="op-chart" key={point.date}>
              <div className="op-bar">{day(point.date)}<strong>{rupee(point.amount)}</strong></div>
              <i style={{ width: pct(point.amount, Math.max(...current.trend.map((x: Row) => x.amount))) }} />
            </div>
          ))}
          {!current.trend.length && <Empty>No collected payments in this period.</Empty>}
          <h2>Payment status</h2>
          <div className="op-stats">
            <Stat label="Paid">{paymentStatuses.paid}</Stat>
            <Stat label="Part paid">{paymentStatuses.partial}</Stat>
            <Stat label="Unpaid">{paymentStatuses.unpaid}</Stat>
          </div>
          <h2>Recent payments</h2>
          {[...s.payments].filter(inPeriod).reverse().slice(0, 5).map((p: Row) => (
            <LinkRow key={p.id} sub={`${p.paidAt ? dateTime(p.paidAt) : day(p.date, true)} · Invoice #${p.invoiceId} · ${p.method}`} extra={rupee(p.amount)}>
              {find(s.learners, p.learnerId)?.name ?? "Learner"}
            </LinkRow>
          ))}
          {!s.payments.some(inPeriod) && <Empty>No payments in this period.</Empty>}
          <button onClick={() => go("billing")}>Open billing →</button>
        </section>
        <section>
          <h2>Pending dues</h2>
          {dueInvoices.slice(0, 5).map((i: Row) => (
            <LinkRow key={i.id} sub={`Invoice #${i.id} · ${day(i.date, true)}`} extra={rupee(i.total - i.paid)}>
              {find(s.learners, i.learnerId)?.name ?? "Learner"}
            </LinkRow>
          ))}
          {!dueInvoices.length && <Empty>All invoices are settled.</Empty>}
          <button onClick={() => go("billing")}>Review invoices →</button>
          <h2>Fleet deadlines</h2>
          {alerts.map((a: Row) => <LinkRow key={`${a.vehicle.id}-${a.key}`} sub={`${a.key.toUpperCase()} · ${day(a.date, true)}`} extra={a.status === "expired" ? "Expired" : "Due Soon"}>{a.vehicle.name} · {a.vehicle.plate}</LinkRow>)}
          {!alerts.length && <Empty>No compliance or service deadlines need attention.</Empty>}
          <button onClick={() => go("fleet")}>Open fleet →</button>
        </section>
      </div>}
      {current && <div className="op-bar"><span>Enquiries → enrolled</span><strong>{current.enquiries} → {current.enrolled}</strong><span>RTO first pass · later pass · failed</span><strong>{current.rto.passed} · {current.rto.later_passes} · {current.rto.failed}</strong></div>}
      <h2>Fleet cost by vehicle</h2>
      {current?.vehicles.map((v: Row) => <LinkRow key={v.name} sub={`${v.breakdowns} breakdowns`} extra={rupee(v.cost)}>{v.name}</LinkRow>)}
      {current && !current.vehicles.length && <Empty>No fleet records.</Empty>}
      <div className="op-bar"><button onClick={() => go("fleet")}>Fleet management →</button><button onClick={() => go("fines")}>Fine attribution →</button><button onClick={() => go("payroll")}>Instructor payroll →</button></div>
    </>
  );
}
