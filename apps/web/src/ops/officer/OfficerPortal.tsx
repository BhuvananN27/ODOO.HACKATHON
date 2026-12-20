import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarRange,
  CheckCircle2,
  ChevronRight,
  Contact,
  Download,
  ExternalLink,
  FileCheck2,
  Home,
  IdCard,
  MessageSquarePlus,
  Navigation,
  Plus,
  Star,
  UserCheck,
  XCircle,
} from "lucide-react";
import {
  Action,
  Empty,
  LinkRow,
  Tabs,
  Warning,
  api,
  day,
  find,
  plus,
  rupee,
  useDesk,
  words,
  type Row,
} from "../elements";
import { LiveRouteMap } from "../LiveRouteMap";
import "./officer.css";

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

function OfficerPriorityCard({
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
    <section className="fg-l-session-card" aria-label="Desk priority">
      <div className="fg-l-session-top">
        <div className="fg-l-session-copy">
          <span className="fg-l-session-kicker">{kicker}</span>
          <h2 className="fg-l-session-title">{title}</h2>
          <span className="fg-l-session-sub">{subtitle}</span>
        </div>
        <span className="fg-l-session-pin" aria-hidden="true">
          <UserCheck size={20} />
        </span>
      </div>

      <div className="fg-l-session-route-wrap" aria-hidden="true">
        <svg
          className="fg-l-session-route"
          viewBox="0 0 320 36"
          preserveAspectRatio="none"
        >
          <path
            d="M 0 22 C 106 22, 165 26, 215 16 C 252 9, 286 12, 320 12"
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

const csvCell = (val: unknown) => {
  const s = String(val ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  return '"' + safe.replace(/"/g, '""') + '"';
};

function downloadRtoBatchCsv(batch: Row) {
  const header = [
    "Group",
    "Learner",
    "Phone",
    "Course",
    "LL Number",
    "LL Issued",
    "LL Expires",
    "Test Date",
    "Test Time",
    "Attempt",
    "Vehicle",
    "Plate",
    "Practice Ready",
    "Balance Owed (INR)",
  ];
  const bookedRows = (batch.booked ?? []).map((r: Row) => [
    "Booked Test",
    r.learnerName,
    r.phone,
    r.courseName,
    r.ll,
    r.issued,
    r.expires,
    r.date,
    r.time,
    r.attempt,
    r.vehicleName,
    r.plate,
    r.ready ? "Yes" : "No",
    r.owed,
  ]);
  const eligibleRows = (batch.eligible ?? []).map((r: Row) => [
    "Eligible",
    r.learnerName,
    r.phone,
    r.courseName,
    r.ll,
    r.issued,
    r.expires,
    "",
    "",
    "",
    r.practisedVehicle,
    r.plate,
    r.ready ? "Yes" : "No",
    r.owed,
  ]);
  const csv = [header, ...bookedRows, ...eligibleRows]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `FirstGear-RTO-batch-${batch.from}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const DOC_KINDS = ["ID", "Address", "Photo"] as const;
const RTO_STAGES = [
  "all",
  "Applied",
  "Waiting",
  "Eligible",
  "due soon",
  "Expired",
  "Booked",
  "Failed",
  "Passed",
] as const;

export function OfficerPortal({ view }: { view: string }) {
  const { s, me, post, open, go, notify } = useDesk();
  const qc = useQueryClient();

  const [heroMode, setHeroMode] = useState<"card" | "map">("card");
  const [quickOpen, setQuickOpen] = useState(false);

  const [enqSearch, setEnqSearch] = useState("");
  const [enqTab, setEnqTab] = useState("active");
  const [enqChannel, setEnqChannel] = useState("all");
  const [noteOpenId, setNoteOpenId] = useState<number | null>(null);
  const [noteText, setNoteText] = useState("");
  const [noteFollowUp, setNoteFollowUp] = useState("");

  const [kycSearch, setKycSearch] = useState("");
  const [kycFilter, setKycFilter] = useState("incomplete");
  const [rejectDocId, setRejectDocId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const [rtoSearch, setRtoSearch] = useState("");
  const [rtoStage, setRtoStage] = useState<string>("all");
  const [exporting, setExporting] = useState(false);

  const dashQuery = useQuery({
    queryKey: ["officer-dashboard", s.today],
    queryFn: () => api("officer/dashboard"),
    retry: false,
    refetchInterval: 60000,
  });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["officer-dashboard"] });
  };

  const dash = dashQuery.data;
  const pendingApprovalIds = useMemo(
    () =>
      new Set<number>(
        (dash?.enquiries?.pendingApprovals ?? []).map((x: Row) => x.id),
      ),
    [dash?.enquiries?.pendingApprovals],
  );

  // Enquiries CRM list
  const enquiriesList = useMemo(() => {
    const q = enqSearch.trim().toLowerCase();
    return (s.enquiries as Row[])
      .filter((e) => {
        if (enqChannel !== "all" && e.channel !== enqChannel) return false;
        if (
          q &&
          ![e.name, e.phone, e.channel]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(q)
        )
          return false;
        if (enqTab === "active")
          return ["New", "Contacted", "Trial"].includes(e.status);
        if (enqTab === "approvals") return pendingApprovalIds.has(e.id);
        return ["Enrolled", "Closed"].includes(e.status);
      })
      .sort((a, b) => b.id - a.id);
  }, [s.enquiries, enqSearch, enqChannel, enqTab, pendingApprovalIds]);

  // KYC verification list
  const kycRows = useMemo(() => {
    const q = kycSearch.trim().toLowerCase();
    return (s.learners as Row[])
      .map((learner) => {
        const docs = (s.documents as Row[]).filter(
          (d) => d.learnerId === learner.id,
        );
        const kycDocs = docs.filter((d) => d.kind !== "Signature");
        const hasPending = kycDocs.some(
          (d) => (d.status ?? "pending") === "pending",
        );
        const hasRejected = kycDocs.some((d) => d.status === "rejected");
        const allUploaded = DOC_KINDS.every((k) =>
          kycDocs.some((d) => d.kind === k),
        );
        const allVerified =
          allUploaded &&
          DOC_KINDS.every((k) =>
            kycDocs.some((d) => d.kind === k && d.status === "verified"),
          );
        return { learner, docs, kycDocs, hasPending, hasRejected, allUploaded, allVerified };
      })
      .filter(({ learner, hasPending, hasRejected, allUploaded, allVerified }) => {
        if (
          q &&
          ![learner.name, learner.phone, learner.ll]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(q)
        )
          return false;
        if (kycFilter === "review") return hasPending;
        if (kycFilter === "incomplete") return learner.enrolled && !allUploaded;
        if (kycFilter === "rejected") return hasRejected;
        if (kycFilter === "verified") return allVerified;
        return true;
      })
      .sort(
        (a, b) =>
          Number(b.hasRejected) - Number(a.hasRejected) ||
          Number(b.hasPending) - Number(a.hasPending),
      );
  }, [s.learners, s.documents, kycSearch, kycFilter]);

  const dueSoon = (p: Row) =>
    p.stage !== "Passed" && p.expires && p.expires <= plus(s.today, 30);

  // RTO pipeline list
  const rtoRows = useMemo(() => {
    const q = rtoSearch.trim().toLowerCase();
    return (s.learners as Row[]).filter((p) => {
      if (
        q &&
        ![p.name, p.phone, p.ll]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q)
      )
        return false;
      if (rtoStage === "all") return true;
      if (rtoStage === "due soon") return dueSoon(p);
      return p.stage === rtoStage;
    });
  }, [s.learners, rtoSearch, rtoStage, s.today]);

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = { all: s.learners.length, "due soon": 0 };
    for (const p of s.learners as Row[]) {
      counts[p.stage] = (counts[p.stage] ?? 0) + 1;
      if (dueSoon(p)) counts["due soon"]++;
    }
    return counts;
  }, [s.learners, s.today]);

  const exportBatch = async () => {
    setExporting(true);
    try {
      const batch = await api(
        `officer/rto-batch?from=${encodeURIComponent(s.today)}&to=${encodeURIComponent(plus(s.today, 30))}`,
      );
      downloadRtoBatchCsv(batch);
      notify("RTO batch CSV exported");
    } catch (e: any) {
      notify(e.message || "Could not export RTO batch");
    } finally {
      setExporting(false);
    }
  };

  const approveEnquiry = async (enquiryId: number) => {
    if (
      await post(
        `enquiries/${enquiryId}/approve`,
        {},
        "Enquiry confirmed & learner login approved",
      )
    )
      refresh();
  };

  const saveEnquiryNote = async (e: React.FormEvent, enquiryId: number) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    const payload: Row = { note: noteText.trim() };
    if (noteFollowUp) payload.followUp = noteFollowUp;
    if (
      await post(
        `officer/enquiries/${enquiryId}/note`,
        payload,
        "Contact note saved",
      )
    ) {
      setNoteOpenId(null);
      setNoteText("");
      setNoteFollowUp("");
      refresh();
    }
  };

  const reviewDoc = async (
    docId: number,
    status: "verified" | "rejected" | "pending",
    note = "",
  ) => {
    if (
      await post(
        `officer/documents/${docId}/review`,
        { status, note },
        status === "verified" ? "Document verified" : "Document updated",
      )
    ) {
      setRejectDocId(null);
      setRejectReason("");
      refresh();
    }
  };

  const resolveLeave = async (
    reqId: number,
    status: "approved" | "declined",
  ) => {
    if (
      await post(
        `officer/leave-requests/${reqId}/resolve`,
        { status },
        status === "approved"
          ? "Leave approved & instructor notified"
          : "Leave request declined",
      )
    )
      refresh();
  };

  const firstName = String(me?.name || "Officer").split(/\s+/)[0];
  const initials = initialsOf(me?.name || "Officer");
  const pendingApprovalCount = dash?.enquiries?.pendingApprovalCount ?? 0;
  const kycPendingCount = dash?.kyc?.pendingVerificationCount ?? 0;
  const llAlertsCount =
    (dash?.rto?.llExpiringSoonCount ?? 0) + (dash?.rto?.llExpiredCount ?? 0);
  const openIncidentsCount = dash?.operations?.openIncidents?.length ?? 0;
  const pendingLeaveCount = dash?.operations?.pendingLeaveRequests?.length ?? 0;
  const totalUrgent =
    pendingApprovalCount + kycPendingCount + llAlertsCount + openIncidentsCount;
  const activeTab = ["enquiries", "kyc", "licences"].includes(view)
    ? view
    : "overview";

  return (
    <div className="fg-off fg-t-stack">
      {dashQuery.isError && <Warning>{dashQuery.error.message}</Warning>}

      {/* ===================== TAB 1: OFFICER DESK OVERVIEW ===================== */}
      {activeTab === "overview" && (
        <>
          <header className="fg-t-hero">
            <div>
              <h1>
                {greetingOf(s.now)},
                <br />
                {firstName}
              </h1>
              <p className="fg-t-sub">
                {day(s.today, true)} · Front desk ·{" "}
                {dash?.operations?.lessonsToday ?? 0} lesson(s) today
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

          <div className="fg-t-home-grid">
            <div style={{ display: "grid", gap: 14 }}>
              <div>
                <div className="fg-t-section-label">
                  <span>{heroMode === "map" ? "RTO hub" : "Desk priority"}</span>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <button
                      type="button"
                      className="fg-t-mode-pill"
                      aria-pressed={heroMode === "map"}
                      onClick={() =>
                        setHeroMode(heroMode === "map" ? "card" : "map")
                      }
                    >
                      <Navigation size={11} />
                      {heroMode === "map" ? "Desk card" : "Live map"}
                    </button>
                    <small>{day(s.today)}</small>
                  </div>
                </div>

                {heroMode === "map" ? (
                  <LiveRouteMap
                    kicker="Academy → Pune RTO"
                    title="FirstGear RTO Desk"
                    subtitle={`${dash?.rto?.eligibleCount ?? 0} eligible · ${llAlertsCount} LL alert(s) ≤30 days`}
                    destinationAddress="RTO Pune"
                    destinationLabel="Pune RTO"
                    originLabel="Your location"
                    metaText={`${dash?.operations?.lessonsToday ?? 0} lessons · ${openIncidentsCount} incident(s)`}
                    ctaLabel="RTO"
                    onCta={() => go("licences")}
                    ariaLabel="Academy to Pune RTO map"
                  />
                ) : (
                  <OfficerPriorityCard
                    kicker="Front desk · Action queue"
                    title={
                      totalUrgent > 0
                        ? `${totalUrgent} action${totalUrgent === 1 ? "" : "s"} due`
                        : "All caught up!"
                    }
                    subtitle={`${pendingApprovalCount} approval${pendingApprovalCount === 1 ? "" : "s"} · ${kycPendingCount} KYC · ${llAlertsCount} LL alert${llAlertsCount === 1 ? "" : "s"}`}
                    meta={`${dash?.operations?.lessonsToday ?? 0} lessons · ${openIncidentsCount} inc · ${pendingLeaveCount} leave`}
                    ctaLabel={
                      pendingApprovalCount > 0
                        ? "Approve"
                        : kycPendingCount > 0
                          ? "Review KYC"
                          : "Enquiries"
                    }
                    onCta={() =>
                      go(
                        pendingApprovalCount > 0
                          ? "enquiries"
                          : kycPendingCount > 0
                            ? "kyc"
                            : "enquiries",
                      )
                    }
                  />
                )}
              </div>

              {/* Primary Amber Action Banner */}
              <button
                type="button"
                className="fg-t-cta"
                onClick={() => go("enquiries")}
              >
                <span className="fg-t-cta-copy">
                  <strong>Enquiries &amp; approvals</strong>
                  <small>
                    {dash?.enquiries?.newCount ?? 0} new lead(s) ·{" "}
                    {dash?.enquiries?.followUpsDueCount ?? 0} follow-up(s) due
                  </small>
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
                  <strong>{pendingApprovalCount}</strong>
                  <span>Pending approvals</span>
                  <small>
                    {dash?.enquiries?.newCount ?? 0} new ·{" "}
                    {dash?.enquiries?.followUpsDueCount ?? 0} follow-ups
                  </small>
                </button>

                <button
                  type="button"
                  className="fg-t-kpi"
                  data-dark="true"
                  onClick={() => go("kyc")}
                >
                  <strong>
                    <Star
                      size={19}
                      style={{ color: "var(--t-accent-hi)" }}
                      fill="var(--t-accent-hi)"
                    />
                    {kycPendingCount}
                  </strong>
                  <span>KYC awaiting review</span>
                  <small>
                    {dash?.kyc?.missingDocsCount ?? 0} incomplete ·{" "}
                    {dash?.kyc?.rejectedCount ?? 0} rejected
                  </small>
                </button>
              </div>
            </div>

            <div style={{ display: "grid", gap: 14 }}>
              <div className="fg-t-kpis">
                <button
                  type="button"
                  className="fg-t-kpi"
                  onClick={() => go("licences")}
                >
                  <strong>{llAlertsCount}</strong>
                  <span>LL alerts (≤30 days)</span>
                  <small>
                    {dash?.rto?.eligibleCount ?? 0} eligible for RTO test
                  </small>
                </button>

                <button
                  type="button"
                  className="fg-t-kpi"
                  onClick={() => go("schedule")}
                >
                  <strong>{dash?.operations?.lessonsToday ?? 0}</strong>
                  <span>Today&apos;s desk</span>
                  <small>
                    {openIncidentsCount} incidents · {pendingLeaveCount} leave
                    reqs
                  </small>
                </button>
              </div>

              <section className="fg-off-panel">
                <h3>
                  <UserCheck size={19} /> Login approvals queue
                </h3>
                {dash?.enquiries?.pendingApprovals?.length ? (
                  dash.enquiries.pendingApprovals.map((e: Row) => (
                    <article className="op-log" key={e.id}>
                      <div className="fg-off-badges">
                        <span className="fg-off-pill" data-tone="amber">
                          {e.channel}
                        </span>
                        <span className="fg-off-pill">{e.status}</span>
                      </div>
                      <strong>{e.name}</strong>
                      <small>
                        {e.phone} · {find(s.courses, e.courseId)?.name} ·{" "}
                        {day(e.date)}
                      </small>
                      <div className="fg-off-actions">
                        <Action click={() => void approveEnquiry(e.id)}>
                          Confirm &amp; approve login
                        </Action>
                        <button
                          type="button"
                          onClick={() => open("lead", e.id)}
                        >
                          Open enquiry
                        </button>
                      </div>
                    </article>
                  ))
                ) : (
                  <Empty>
                    No self-registered accounts waiting for approval.
                  </Empty>
                )}
              </section>

              <section className="fg-off-panel">
                <h3>
                  <CalendarClock size={19} /> Follow-ups due today
                </h3>
                {dash?.enquiries?.followUpsDue?.length ? (
                  dash.enquiries.followUpsDue.map((e: Row) => (
                    <LinkRow
                      key={e.id}
                      onClick={() => open("lead", e.id)}
                      sub={`${e.phone} · Due ${day(e.followUp)}`}
                      extra={e.status}
                    >
                      {e.name}
                    </LinkRow>
                  ))
                ) : (
                  <Empty>All follow-ups are up to date.</Empty>
                )}
              </section>
            </div>
          </div>

          <div className="fg-off-grid">
            <section className="fg-off-panel">
              <h3>
                <AlertTriangle size={19} /> Instructor alerts &amp; leave
                requests
              </h3>
              {dash?.operations?.openIncidents?.map((inc: Row) => (
                <article className="op-log" key={"inc-" + inc.id}>
                  <div className="fg-off-badges">
                    <span className="fg-off-pill" data-tone="ember">
                      Open · {words(inc.type)}
                    </span>
                    <span className="fg-off-pill">{inc.vehicleName}</span>
                  </div>
                  <strong>{inc.reason}</strong>
                  <small>
                    {inc.instructorName} · {day(inc.date)} {inc.time}
                    {inc.location ? ` · ${inc.location}` : ""}
                  </small>
                </article>
              ))}
              {dash?.operations?.pendingLeaveRequests?.map((lv: Row) => (
                <article className="op-log" key={"lv-" + lv.id}>
                  <div className="fg-off-badges">
                    <span className="fg-off-pill" data-tone="amber">
                      Leave request
                    </span>
                    {lv.affectedLessonIds?.length > 0 && (
                      <span className="fg-off-pill" data-tone="ember">
                        {lv.affectedLessonIds.length} conflict(s)
                      </span>
                    )}
                  </div>
                  <strong>
                    {lv.instructorName} · {day(lv.from)} – {day(lv.to)}
                  </strong>
                  <small>{lv.reason}</small>
                  <div className="fg-off-actions">
                    <button
                      type="button"
                      className="op-hot"
                      onClick={() => void resolveLeave(lv.id, "approved")}
                    >
                      Approve leave
                    </button>
                    <button
                      type="button"
                      className="op-danger"
                      onClick={() => void resolveLeave(lv.id, "declined")}
                    >
                      Decline
                    </button>
                  </div>
                </article>
              ))}
              {!dash?.operations?.openIncidents?.length &&
                !dash?.operations?.pendingLeaveRequests?.length && (
                  <Empty>No open incidents or pending leave requests.</Empty>
                )}
            </section>

            <section className="fg-off-panel">
              <h3>
                <IdCard size={19} /> LL expiry alerts &amp; RTO tests
              </h3>
              {dash?.rto?.llExpiringSoon?.map((l: Row) => (
                <LinkRow
                  key={"ll-" + l.id}
                  onClick={() => open("person", l.id, { tab: "licence" })}
                  sub={`${l.ll || "LL"} · Ends ${day(l.expires, true)}`}
                  extra={<span className="op-alert">{l.stage}</span>}
                >
                  {l.name}
                </LinkRow>
              ))}
              {dash?.rto?.upcomingDrivingTests?.slice(0, 5).map((t: Row) => (
                <LinkRow
                  key={"test-" + t.id}
                  onClick={() =>
                    open("person", t.learnerId, { tab: "licence" })
                  }
                  sub={`${day(t.date)} · ${t.time} · ${t.vehicleName}`}
                  extra={`Attempt ${t.attempt}`}
                >
                  {t.learnerName}
                </LinkRow>
              ))}
              {!dash?.rto?.llExpiringSoon?.length &&
                !dash?.rto?.upcomingDrivingTests?.length && (
                  <Empty>No urgent LL expiries or upcoming tests.</Empty>
                )}
            </section>
          </div>
        </>
      )}

      {/* ===================== TAB 2: ENQUIRIES CRM ===================== */}
      {activeTab === "enquiries" && (
        <>
          <header className="fg-t-hero">
            <div>
              <h1>Enquiries CRM</h1>
              <p className="fg-t-sub">
                {enquiriesList.length} lead(s) · {pendingApprovalCount} awaiting
                approval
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
          <div className="op-bar">
            <div className="op-bar">
              <input
                type="search"
                aria-label="Search enquiries"
                placeholder="Search name or phone"
                value={enqSearch}
                onChange={(e) => setEnqSearch(e.target.value)}
              />
              <select
                aria-label="Filter by channel"
                value={enqChannel}
                onChange={(e) => setEnqChannel(e.target.value)}
              >
                <option value="all">All channels</option>
                <option value="Web">Web</option>
                <option value="Call">Call</option>
                <option value="Walk-in">Walk-in</option>
                <option value="WhatsApp">WhatsApp</option>
              </select>
            </div>
            <Action click={() => open("lead")}>
              <Plus size={16} /> New enquiry
            </Action>
          </div>

          <Tabs
            list={["active", "approvals", "archive"]}
            value={enqTab}
            set={setEnqTab}
          />

          {enquiriesList.length ? (
            <div className="fg-off-list">
              {enquiriesList.map((e) => {
                const isPendingApproval = pendingApprovalIds.has(e.id);
                const overdue =
                  e.followUp &&
                  !["Enrolled", "Closed"].includes(e.status) &&
                  e.followUp <= s.today;
                return (
                  <article
                    className="fg-off-card"
                    data-tone={isPendingApproval ? "warn" : overdue ? "alert" : undefined}
                    key={e.id}
                  >
                    <LinkRow
                      onClick={() => open("lead", e.id)}
                      sub={`${find(s.courses, e.courseId)?.name ?? "Course"} · ${e.phone} · ${day(e.date, true)}`}
                      extra={e.status}
                    >
                      {e.name}
                    </LinkRow>

                    <div className="fg-off-badges">
                      <span className="fg-off-pill">{e.channel}</span>
                      {e.trial && (
                        <span className="fg-off-pill" data-tone="amber">
                          Trial requested
                        </span>
                      )}
                      {e.hasLL && (
                        <span className="fg-off-pill" data-tone="green">
                          Has LL
                        </span>
                      )}
                      {isPendingApproval && (
                        <span className="fg-off-pill" data-tone="amber">
                          Login awaiting approval
                        </span>
                      )}
                      {e.followUp && !["Enrolled", "Closed"].includes(e.status) && (
                        <span
                          className="fg-off-pill"
                          data-tone={overdue ? "ember" : undefined}
                        >
                          Follow up {day(e.followUp)}
                        </span>
                      )}
                    </div>

                    {e.notes?.length > 0 && (
                      <div className="fg-off-note">
                        {e.notes.at(-1).note}{" "}
                        <small>
                          — {e.notes.at(-1).actor} ({day(e.notes.at(-1).date)}{" "}
                          {e.notes.at(-1).time})
                        </small>
                      </div>
                    )}

                    <div className="fg-off-actions">
                      <button
                        type="button"
                        onClick={() => open("lead", e.id)}
                      >
                        Open / enrol
                      </button>
                      {isPendingApproval && (
                        <button
                          type="button"
                          className="op-hot"
                          onClick={() => void approveEnquiry(e.id)}
                        >
                          <UserCheck size={14} /> Confirm & approve login
                        </button>
                      )}
                      {!["Enrolled", "Closed"].includes(e.status) && (
                        <button
                          type="button"
                          onClick={() => {
                            setNoteOpenId(noteOpenId === e.id ? null : e.id);
                            setNoteText("");
                            setNoteFollowUp(e.followUp || plus(s.today, 1));
                          }}
                        >
                          <MessageSquarePlus size={14} /> Log note
                        </button>
                      )}
                    </div>

                    {noteOpenId === e.id && (
                      <form
                        className="fg-off-inline-form"
                        onSubmit={(ev) => void saveEnquiryNote(ev, e.id)}
                      >
                        <input
                          required
                          value={noteText}
                          onChange={(ev) => setNoteText(ev.target.value)}
                          placeholder="e.g. Called learner, wants 7 AM slot tomorrow"
                        />
                        <div className="fg-off-actions">
                          <input
                            type="date"
                            min={s.today}
                            value={noteFollowUp}
                            onChange={(ev) => setNoteFollowUp(ev.target.value)}
                          />
                          <Action>Save note</Action>
                          <button
                            type="button"
                            onClick={() => setNoteOpenId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            <Empty>No matching enquiries.</Empty>
          )}
        </>
      )}

      {/* ===================== TAB 3: KYC & DOCUMENT VERIFICATION ===================== */}
      {activeTab === "kyc" && (
        <>
          <header className="fg-t-hero">
            <div>
              <h1>KYC &amp; docs</h1>
              <p className="fg-t-sub">
                {kycRows.length} learner(s) · {kycPendingCount} awaiting review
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
          <div className="op-bar">
            <input
              type="search"
              aria-label="Search learners for KYC"
              placeholder="Search name, phone or LL"
              value={kycSearch}
              onChange={(e) => setKycSearch(e.target.value)}
            />
            <Tabs
              list={["review", "incomplete", "rejected", "verified", "all"]}
              value={kycFilter}
              set={setKycFilter}
            />
          </div>

          {kycRows.length ? (
            <div className="fg-off-list">
              {kycRows.map(({ learner, docs, hasRejected, allVerified }) => (
                <article
                  className="fg-off-card"
                  data-tone={
                    hasRejected ? "alert" : allVerified ? "good" : "warn"
                  }
                  key={learner.id}
                >
                  <div className="op-bar">
                    <div>
                      <strong>{learner.name}</strong>
                      <small>
                        {find(s.courses, learner.courseId)?.name} ·{" "}
                        {learner.phone} · {learner.stage}
                      </small>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        open("person", learner.id, { tab: "documents" })
                      }
                    >
                      Upload / profile
                    </button>
                  </div>

                  <div className="fg-off-badges">
                    {(["ID", "Address", "Photo", "Signature"] as const).map(
                      (kind) => {
                        const doc = docs.find((d) => d.kind === kind);
                        const tone = !doc
                          ? undefined
                          : doc.status === "verified"
                            ? "green"
                            : doc.status === "rejected"
                              ? "ember"
                              : "amber";
                        return (
                          <span
                            className="fg-off-pill"
                            data-tone={tone}
                            key={kind}
                          >
                            {kind}:{" "}
                            {!doc
                              ? "Missing"
                              : words(doc.status ?? "pending")}
                          </span>
                        );
                      },
                    )}
                  </div>

                  {docs
                    .filter((d) => d.kind !== "Signature")
                    .map((d) => {
                      const status = d.status ?? "pending";
                      return (
                        <div className="fg-off-docrow" key={d.id}>
                          <div>
                            <strong>
                              <FileCheck2
                                size={14}
                                style={{ display: "inline" }}
                              />{" "}
                              {d.kind} · {words(status)}
                            </strong>
                            <small>
                              Uploaded {day(d.date, true)}
                              {d.reviewedBy
                                ? ` · Reviewed by ${d.reviewedBy}`
                                : ""}
                              {d.reviewNote ? ` · "${d.reviewNote}"` : ""}
                            </small>
                          </div>
                          <div className="fg-off-actions">
                            <a
                              href={`/api/v1/documents/${d.id}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <ExternalLink size={14} /> View
                            </a>
                            {status !== "verified" && (
                              <button
                                type="button"
                                className="op-hot"
                                onClick={() =>
                                  void reviewDoc(d.id, "verified")
                                }
                              >
                                <CheckCircle2 size={14} /> Verify
                              </button>
                            )}
                            {status !== "rejected" && (
                              <button
                                type="button"
                                className="op-danger"
                                onClick={() => {
                                  setRejectDocId(
                                    rejectDocId === d.id ? null : d.id,
                                  );
                                  setRejectReason("");
                                }}
                              >
                                <XCircle size={14} /> Reject
                              </button>
                            )}
                          </div>
                          {rejectDocId === d.id && (
                            <form
                              className="fg-off-inline-form"
                              style={{ width: "100%" }}
                              onSubmit={(ev) => {
                                ev.preventDefault();
                                void reviewDoc(d.id, "rejected", rejectReason);
                              }}
                            >
                              <input
                                required
                                minLength={2}
                                value={rejectReason}
                                onChange={(ev) =>
                                  setRejectReason(ev.target.value)
                                }
                                placeholder="Reason (e.g. Blurry scan, address cut off)"
                              />
                              <div className="fg-off-actions">
                                <Action danger>Confirm rejection</Action>
                                <button
                                  type="button"
                                  onClick={() => setRejectDocId(null)}
                                >
                                  Cancel
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      );
                    })}
                </article>
              ))}
            </div>
          ) : (
            <Empty>No learners match this KYC filter.</Empty>
          )}
        </>
      )}

      {/* ===================== TAB 4: RTO LICENCE PIPELINE ===================== */}
      {activeTab === "licences" && (
        <>
          <header className="fg-t-hero">
            <div>
              <h1>RTO pipeline</h1>
              <p className="fg-t-sub">
                {rtoRows.length} learner(s) · {llAlertsCount} LL alert(s) ≤30d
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
          <div className="op-bar">
            <input
              type="search"
              aria-label="Search RTO pipeline"
              placeholder="Search name, phone or LL"
              value={rtoSearch}
              onChange={(e) => setRtoSearch(e.target.value)}
            />
            <button
              type="button"
              className="op-hot"
              disabled={exporting}
              onClick={() => void exportBatch()}
            >
              <Download size={16} />{" "}
              {exporting ? "Exporting…" : "Export RTO batch CSV"}
            </button>
          </div>

          <div className="fg-off-stagebar" role="group" aria-label="RTO stages">
            {RTO_STAGES.map((st) => (
              <button
                type="button"
                key={st}
                aria-pressed={rtoStage === st}
                onClick={() => setRtoStage(st)}
              >
                {words(st)} ({stageCounts[st] ?? 0})
              </button>
            ))}
          </div>

          {rtoRows.length ? (
            <div className="fg-off-list">
              {rtoRows.map((p) => (
                <article
                  className="fg-off-card"
                  data-tone={
                    p.stage === "Expired"
                      ? "alert"
                      : dueSoon(p) || p.stage === "Eligible"
                        ? "warn"
                        : p.stage === "Passed"
                          ? "good"
                          : undefined
                  }
                  key={p.id}
                >
                  <LinkRow
                    onClick={() => open("person", p.id, { tab: "licence" })}
                    sub={[
                      find(s.courses, p.courseId)?.name,
                      p.phone,
                      p.ll ? `LL ${p.ll}` : "No LL yet",
                      p.llTest ? `LL test ${day(p.llTest)}` : "",
                      p.owed > 0 ? `Balance ${rupee(p.owed)}` : "Fee clear",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    extra={
                      <span className={dueSoon(p) ? "op-alert" : ""}>
                        {p.stage}
                        {p.expires ? ` · ends ${day(p.expires, true)}` : ""}
                      </span>
                    }
                  >
                    {p.name}
                  </LinkRow>
                </article>
              ))}
            </div>
          ) : (
            <Empty>No learners in this RTO stage.</Empty>
          )}
        </>
      )}

      {/* ===================== MOBILE-ONLY FLOATING BOTTOM QUICK BAR ===================== */}
      <nav className="fg-t-bnav" aria-label="Quick navigation">
        <a
          href="#/overview"
          aria-current={activeTab === "overview" ? "page" : undefined}
        >
          <Home size={20} />
          Desk
        </a>
        <a
          href="#/enquiries"
          aria-current={activeTab === "enquiries" ? "page" : undefined}
        >
          <Contact size={20} />
          CRM
        </a>
        <button
          type="button"
          className="fg-t-plus"
          aria-label="Quick actions"
          onClick={() => setQuickOpen(true)}
        >
          <Plus size={22} />
        </button>
        <a
          href="#/kyc"
          aria-current={activeTab === "kyc" ? "page" : undefined}
        >
          <UserCheck size={20} />
          KYC
        </a>
        <a
          href="#/licences"
          aria-current={activeTab === "licences" ? "page" : undefined}
        >
          <IdCard size={20} />
          RTO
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
              <Plus size={17} />
            </button>
            <button
              type="button"
              onClick={() => {
                setQuickOpen(false);
                void exportBatch();
              }}
            >
              <span>Export RTO batch CSV</span>
              <Download size={17} />
            </button>
            <button
              type="button"
              onClick={() => {
                setQuickOpen(false);
                go("schedule");
              }}
            >
              <span>Day schedule</span>
              <CalendarRange size={17} />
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
