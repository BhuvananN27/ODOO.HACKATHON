import { useState, useEffect } from "react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Clock3,
  Menu,
  CalendarRange,
  Contact,
  Users,
  IdCard,
  Car,
  Wallet,
  KeyRound,
  BookOpen,
  Send,
  ClipboardList,
  ChartNoAxesCombined,
  LogOut,
  TrafficCone,
  Route,
  UserRoundCheck,
  ShieldAlert,
  UserPlus,
  User,
  X,
} from "lucide-react";
import {
  Desk,
  useDesk,
  adminApi,
  api,
  dataOf,
  day,
  Warning,
  words,
  type Row,
} from "./elements";
import { Schedule, Booking, Lesson, Staff } from "./Schedule";
import { Leads, Intake, People, Person, Quiz, Home } from "./People";
import { Garage, Fines, RemoveVehicleDialog } from "./Garage";
import { Money, Payments, Bill, Report, Payroll } from "./Money";
import { InstructorPortal } from "./instructor/InstructorPortal";
import { OfficerPortal } from "./officer/OfficerPortal";
import { UserPortal } from "./user/UserPortal";
import { OwnerOverview } from "./Owner";
import "./ops.css";
import "./tactile.css";
const staff = {
  schedule: ["Day board", CalendarRange],
  enquiries: ["Enquiries", Contact],
  learners: ["Learners", Users],
  licences: ["Licences", IdCard],
  instructors: ["Instructors", UserRoundCheck],
  fleet: ["Fleet garage", Car],
  fleetAlerts: ["Compliance alerts", TrafficCone],
  fleetRescue: ["Breakdown rescue", TrafficCone],
  fines: ["Fine tracing", TrafficCone],
  billing: ["Billing", Wallet],
  invoices: ["Invoices", Wallet],
  payments: ["Payments & dues", Wallet],
  outbox: ["Outbox", Send],
  accounts: ["Accounts", UserPlus],
  audit: ["Audit log", ClipboardList],
};
const personal = {
  home: ["Home", Route],
  schedule: ["My Trips", CalendarRange],
  billing: ["Invoices", Wallet],
  profile: ["Profile", User],
};
const nav: Record<string, Record<string, any>> = {
  admin: { overview: ["Overview", ChartNoAxesCombined], ...staff },
  owner: {
    overview: ["Overview", ChartNoAxesCombined],
    reports: ["Business reports", ChartNoAxesCombined],
    payroll: ["Payroll", Clock3],
    ...staff,
  },
  parent: { ...personal },
  learner: {
    home: personal.home,
    schedule: personal.schedule,
    practice: ["Practice test", BookOpen],
    billing: personal.billing,
    profile: personal.profile,
  },
  instructor: {
    schedule: ["My shift", CalendarRange],
    learners: ["Learners & skills", Users],
    incidents: ["Incidents", ShieldAlert],
    shift: ["Pay & leave", Clock3],
  },
  officer: {
    overview: ["Officer desk", ChartNoAxesCombined],
    enquiries: ["Enquiries CRM", Contact],
    kyc: ["KYC & docs", UserRoundCheck],
    licences: ["RTO pipeline", IdCard],
    schedule: ["Day schedule", CalendarRange],
    learners: ["Learners", Users],
    outbox: ["Outbox", Send],
  },
};
function Wordmark() {
  return (
    <a className="op-logo" href="#home">
      <img src="/mark.svg" width="32" height="28" alt="" />
      FirstGear
    </a>
  );
}
function Login({
  login,
  register,
  setup,
  demoLogin,
  error,
  busy,
}: {
  login: (data: Row) => void;
  register: (data: Row) => void;
  setup: (data: Row) => void;
  demoLogin: (role: string) => void;
  error: string;
  busy: boolean;
}) {
  const [mode, setMode] = useState<"signin" | "signup">(
    location.hash === "#/signup" ? "signup" : "signin",
  );
  const gear = sessionStorage.getItem("fgCourse");
  const catalog = useQuery({
    queryKey: ["public-courses"],
    queryFn: () => api("public/courses"),
    staleTime: 60000,
    retry: false,
  });
  const needsSetup = catalog.data?.needsSetup === true;
  const demoMode = !needsSetup && catalog.data?.demoMode === true;
  const courseOptions: Row[] = catalog.data?.courses ?? [
    { id: 1, name: "Two-Wheeler" },
    { id: 2, name: "Car Learner" },
    { id: 3, name: "Car + Licence" },
    { id: 4, name: "Refresher" },
  ];
  if (catalog.isPending)
    return (
      <p className="op-public" role="status">
        Checking school access…
      </p>
    );
  if (catalog.isError)
    return (
      <main className="op-public">
        <Warning>Unable to load school access.</Warning>
        <button onClick={() => void catalog.refetch()}>Try again</button>
      </main>
    );
  if (needsSetup) {
    return (
      <div className="op-login">
        <section>
          <Wordmark />
          <div>
            <div className="op-kicker">Fresh database / First-time setup</div>
            <h1>Create owner account.</h1>
            <p>
              This database has zero accounts yet. Set up the first Owner login
              to start adding your instructors, vehicles, and learners.
            </p>
            <form onSubmit={(e) => setup(dataOf(e))}>
              <label>
                Full name
                <input
                  name="name"
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                />
              </label>
              <label>
                Owner email
                <input
                  type="email"
                  name="email"
                  required
                  autoComplete="email"
                />
              </label>
              <label>
                Password (min 8 characters)
                <input
                  type="password"
                  name="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                />
              </label>
              {error && <Warning>{error}</Warning>}
              <button className="op-hot" disabled={busy}>
                <UserPlus size={18} />
                Create owner & start <ArrowRight size={18} />
              </button>
            </form>
          </div>
          <a href="#home">← Return to school</a>
        </section>
        <section>
          <div className="op-kicker">Clean start</div>
          <h2>Fresh school ready</h2>
          <p>
            Zero demo users, zero instructors, zero vehicles, and zero sample
            records are loaded. Everything you add from here saves directly to
            SQLite.
          </p>
        </section>
      </div>
    );
  }
  return (
    <div className="op-login">
      <section>
        <Wordmark />
        <div>
          <div className="op-kicker">FirstGear · Pune</div>
          <h1>{mode === "signin" ? "Welcome back." : "Create account."}</h1>
          <div className="op-tabs">
            <button
              type="button"
              aria-pressed={mode === "signin"}
              onClick={() => setMode("signin")}
            >
              Sign in
            </button>
            <button
              type="button"
              aria-pressed={mode === "signup"}
              onClick={() => setMode("signup")}
            >
              Sign up
            </button>
          </div>
          {mode === "signin" ? (
            <form onSubmit={(e) => login(dataOf(e))}>
              <label>
                Email
                <input
                  type="email"
                  name="email"
                  autoComplete="username"
                  required
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  name="password"
                  required
                  autoComplete="current-password"
                />
              </label>
              {error && <Warning>{error}</Warning>}
              <button className="op-hot" disabled={busy}>
                <KeyRound size={18} />
                Sign in <ArrowRight size={18} />
              </button>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                const d = dataOf(e);
                register({ ...d, courseId: +d.courseId });
              }}
            >
              <label>
                Full name
                <input
                  name="name"
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  name="email"
                  required
                  autoComplete="email"
                />
              </label>
              <label>
                Mobile number
                <input
                  type="tel"
                  name="phone"
                  required
                  pattern="[0-9]{10}"
                  title="Enter a 10-digit mobile number"
                  inputMode="numeric"
                  placeholder="10 digits"
                  autoComplete="tel"
                />
              </label>
              <label>
                Course interest
                <select
                  name="courseId"
                  defaultValue={gear && /^[0-3]$/.test(gear) ? +gear + 1 : 2}
                >
                  {courseOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Pick-up address (optional)
                <input name="address" maxLength={160} />
              </label>
              <label>
                Password (min 8 characters)
                <input
                  type="password"
                  name="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                />
              </label>
              {error && <Warning>{error}</Warning>}
              <button className="op-hot" disabled={busy}>
                <UserPlus size={18} />
                Create account & continue <ArrowRight size={18} />
              </button>
            </form>
          )}
        </div>
        <a href="#home">← Return to school</a>
      </section>
      <section>
        <div className="op-kicker">
          {demoMode ? "Demo access" : "Account access"}
        </div>
        <h2>{demoMode ? "Step inside." : "Staff & learner access"}</h2>
        <p>
          {demoMode
            ? "Explore a role with sample data. Changes stay in this school."
            : "New learners can create an account on the left. Instructors, parents, and staff are provisioned by Admin under Accounts."}
        </p>
        {demoMode && (
          <details open>
            <summary>Demo accounts</summary>
            {Object.keys(nav).filter(role => catalog.data?.demoRoles?.includes(role)).map((role) => (
              <button
                key={role}
                className="op-item"
                disabled={busy}
                onClick={() => demoLogin(role)}
              >
                <div>
                  <strong>{role === "owner" ? "Admin & Owner" : words(role)}</strong>
                  <small aria-hidden="true">
                    {
                      {
                        owner: "Scheduling, fleet, revenue & payroll",
                        instructor: "Lessons & assessments",
                        officer: "Enquiries & licences",
                        learner: "Bookings & practice",
                      }[role]
                    }
                  </small>
                </div>{" "}
                <ArrowRight size={17} />
              </button>
            ))}
          </details>
        )}
      </section>
    </div>
  );
}
function Accounts() {
  const { s, me, post } = useDesk();
  const client = useQueryClient();
  const [role, setRole] = useState("instructor");
  const [resetId, setResetId] = useState<number | null>(null);
  const usersQuery = useQuery({
    queryKey: ["opusers", me?.id],
    queryFn: () => api("users"),
    retry: false,
  });
  const rows: Row[] = usersQuery.data ?? [];
  return (
    <div className="op-columns">
      <section>
        <h3>Database accounts ({rows.length})</h3>
        {usersQuery.isError && <Warning>{usersQuery.error.message}</Warning>}
        {rows.map((u) => (
          <article className="op-log" key={u.id}>
            <div className="op-bar">
              <div>
                <strong>{u.name}</strong>
                <small>
                  {u.email} · {words(u.role)}
                  {u.instructorId ? ` · Instructor #${u.instructorId}` : ""}
                  {u.learnerId ? ` · Learner #${u.learnerId}` : ""}
                </small>
              </div>
              <button
                type="button"
                onClick={() => setResetId(resetId === u.id ? null : u.id)}
              >
                {resetId === u.id ? "Cancel" : "Reset password"}
              </button>
            </div>
            {resetId === u.id && (
              <form
                onSubmit={async (e) => {
                  const d = dataOf(e);
                  if (
                    await post(
                      `users/${u.id}/password`,
                      { password: d.password },
                      "Password updated",
                    )
                  )
                    setResetId(null);
                }}
              >
                <label>
                  New password (min 8 chars)
                  <input
                    type="password"
                    name="password"
                    minLength={8}
                    required
                    autoComplete="new-password"
                  />
                </label>
                <button className="op-hot" type="submit">
                  Save password
                </button>
              </form>
            )}
          </article>
        ))}
      </section>
      <section className="op-panel">
        <h2>Create account</h2>
        <p>
          Add a real database login for an instructor, learner, parent, or staff
          member.
        </p>
        <form
          onSubmit={async (e) => {
            const form = e.currentTarget;
            const d = dataOf(e);
            const payload: Row = {
              name: d.name,
              email: d.email,
              password: d.password,
              role,
            };
            if (role === "instructor") payload.instructorId = +d.instructorId;
            if (role === "learner" || role === "parent")
              payload.learnerId = +d.learnerId;
            const res = await post(
              "users",
              payload,
              "Account created in database",
            );
            if (res) {
              form.reset();
              void client.invalidateQueries({ queryKey: ["opusers"] });
            }
          }}
        >
            <label>
              Role
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="officer">Officer</option>
                <option value="instructor">Instructor</option>
                <option value="learner">Learner</option>
                <option value="parent">Parent</option>
                <option value="admin">Admin</option>
                {me.role === "owner" && <option value="owner">Owner</option>}
              </select>
            </label>
          {role === "instructor" &&
            (s.instructors.length ? (
              <label>
                Link to instructor profile
                <select name="instructorId" required>
                  {s.instructors.map((i: Row) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.start}–{i.end})
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <Warning>
                No instructor profiles exist yet. Add one under Instructors
                first.
              </Warning>
            ))}
          {(role === "learner" || role === "parent") &&
            (s.learners.length ? (
              <label>
                Link to learner profile
                <select name="learnerId" required>
                  {s.learners.map((l: Row) => (
                    <option key={l.id} value={l.id}>
                      {l.name} · {l.phone}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <Warning>
                No learners exist yet. Add an enquiry or have the learner sign
                up first.
              </Warning>
            ))}
          <label>
            Full name
            <input name="name" required minLength={2} maxLength={80} />
          </label>
          <label>
            Email
            <input type="email" name="email" required autoComplete="off" />
          </label>
          <label>
            Password (min 8 chars)
            <input
              type="password"
              name="password"
              required
              minLength={8}
              autoComplete="new-password"
            />
          </label>
          <button
            className="op-hot"
            type="submit"
            disabled={
              (role === "instructor" && !s.instructors.length) ||
              ((role === "learner" || role === "parent") && !s.learners.length)
            }
          >
            <UserPlus size={18} />
            Create account
          </button>
        </form>
      </section>
    </div>
  );
}
function Log({ audit }: { audit: boolean }) {
  const { s } = useDesk();
  return (
    <>
      <p>
        {audit
          ? "Recent school activity"
          : "Demo delivery · Messages are queued locally. No SMS, email or WhatsApp is sent."}
      </p>
      {!s[audit ? "audit" : "outbox"].length && <p>Nothing recorded yet.</p>}
      {[...s[audit ? "audit" : "outbox"]]
        .sort((a, b) => b.id - a.id)
        .map((r) => (
          <article className="op-log" key={r.id}>
            <small>
              {day(r.date, true)} · {r.time}
              {!audit && r.sendOn && " / Due " + day(r.sendOn, true)}
            </small>
            <strong>{audit ? r.actor + " · " + r.action : r.to}</strong>
            <p>{audit ? r.detail : r.message}</p>
          </article>
        ))}
    </>
  );
}
const adminPaths: Record<string, string> = {
  overview: "", reports: "reports", fleet: "fleet", fleetAlerts: "fleet/alerts", fleetRescue: "fleet/rescue", fines: "fleet/fines",
  billing: "finance", invoices: "finance/invoices", payments: "finance/payments", payroll: "finance/payroll", schedule: "schedule",
  enquiries: "enquiries", learners: "learners", licences: "licences", accounts: "accounts",
  instructors: "instructors", outbox: "outbox", audit: "audit",
};
function routeFromLocation() {
  const hash = location.hash.slice(1);
  const route = hash.startsWith("/admin") ? hash.slice(6) :
    location.pathname.startsWith("/admin") ? location.pathname.slice(6) : hash.slice(1);
  const clean = route.replace(/^\/+|\/+$/g, "");
  if (!clean) return "overview";
  if (clean.startsWith("fleet/")) return clean === "fleet/fines" ? "fines" : clean === "fleet/alerts" ? "fleetAlerts" : clean === "fleet/rescue" ? "fleetRescue" : "fleet";
  if (clean.startsWith("finance/")) return clean === "finance/payroll" ? "payroll" : clean === "finance/invoices" ? "invoices" : clean === "finance/payments" ? "payments" : "billing";
  if (clean === "finance") return "billing";
  return clean;
}
function go(r: string, owner = false) {
  location.hash = owner ? "/admin" + (adminPaths[r] ? "/" + adminPaths[r] : "") : "/" + r;
}
export default function Ops() {
  const [route, setRoute] = useState(routeFromLocation()),
    [error, setError] = useState(""),
    [toast, notify] = useState(""),
    [menu, setMenu] = useState(false),
    [busy, setBusy] = useState(false),
    [modal, show] = useState<Row | null>(null),
    [theme, setThemeState] = useState<"dark" | "light">(() => {
      try {
        return localStorage.getItem("fg-theme") === "light" ? "light" : "dark";
      } catch {
        return "dark";
      }
    });
  const setTheme = (next: "dark" | "light") => {
    setThemeState(next);
    try {
      localStorage.setItem("fg-theme", next);
    } catch {
      // Ignore storage errors (e.g. private browsing)
    }
  };
  const client = useQueryClient();
  const shared = route.startsWith("share/");
  const auth = useQuery({
    queryKey: ["opauth"],
    queryFn: () => api("session"),
    retry: false,
    enabled: !shared,
    staleTime: 30000,
  });
  const me = auth.data;
  const isPendingApproval = me?.role === "learner" && me?.approved === false;
  const state = useQuery({
    queryKey: ["opstate", me?.id],
    queryFn: () => api("state"),
    enabled: !!me && !shared && !isPendingApproval,
    refetchInterval: 60000,
    retry: false,
  });
  const s = state.data;
  useEffect(() => {
    const err = state.error as (Error & { status?: number }) | null;
    if (err?.status === 401 || err?.message?.startsWith("Please sign in")) {
      client.setQueryData(["opauth"], null);
      show(null);
      go("login");
    }
  }, [state.error, client]);
  const close = () => {
    show(null);
    setError("");
  };
  const open = (kind: string, id?: number, extra?: Row) => {
    setError("");
    show({ kind, id, ...extra });
  };
  useEffect(() => {
    function hash() {
      setRoute(routeFromLocation());
      close();
      setMenu(false);
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", hash);
    return () => window.removeEventListener("hashchange", hash);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => notify(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);
  async function post(path: string, body: Row = {}, success = "", method = "POST") {
    if (busy) return null;
    setError("");
    setBusy(true);
    try {
      const r = path.startsWith("admin/")
        ? await adminApi(path.slice("admin/".length), body, method)
        : await api(path, body);
      if (
        path === "login" ||
        path === "register" ||
        path === "setup" ||
        path === "demo-login" ||
        path === "logout"
      ) {
        close();
        setMenu(false);
        notify("");
        client.removeQueries({ predicate: (q) => q.queryKey[0] !== "opauth" });
        if (path === "register") {
          const { phone, courseId, address } = body;
          client.setQueryData(["registration", r.id], {
            phone,
            courseId,
            address,
          });
          sessionStorage.setItem("fgCourse", String(courseId - 1));
        } else if (path === "logout") {
          sessionStorage.removeItem("fgCourse");
          sessionStorage.removeItem("fgTrial");
        }
        client.setQueryData(["opauth"], path === "logout" ? null : r);
        void client.invalidateQueries({ queryKey: ["public-courses"] });
        go(path === "logout" ? "login" : "app");
      } else if (!path.startsWith("practice/start")) {
        await state.refetch();
        void client.invalidateQueries({ queryKey: ["opreport"] });
      }
      if (success) notify(success);
      return r || true;
    } catch (e: any) {
      setError(e.message);
      return null;
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!menu) return;
    const navigation =
      document.querySelector<HTMLButtonElement>(".op-mobile button");
    document
      .querySelector<HTMLAnchorElement>(".op nav a[aria-current]")
      ?.focus();
    function hide() {
      setMenu(false);
      navigation?.focus();
    }
    const wide = matchMedia("(min-width: 1101px)");
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") hide();
    }
    window.addEventListener("keydown", escape);
    wide.addEventListener("change", hide);
    return () => {
      window.removeEventListener("keydown", escape);
      wide.removeEventListener("change", hide);
    };
  }, [menu]);
  const links = nav[me?.role] || {};
  const key = Object.hasOwn(links, route) ? route : Object.keys(links)[0];
  const pages: Record<string, any> = {
    home: Home,
    overview: OwnerOverview,
    schedule: Schedule,
    enquiries: Leads,
    learners: People,
    licences: People,
    instructors: Staff,
    fleet: Garage,
    fleetAlerts: Garage,
    fleetRescue: Garage,
    fines: Fines,
    billing: Money,
    invoices: Money,
    payments: Payments,
    practice: Quiz,
    payroll: Payroll,
    reports: Report,
    outbox: Log,
    accounts: Accounts,
    audit: Log,
  };
  const Page = pages[key],
    Dialog = (
      {
        lesson: Lesson,
        book: Booking,
        lead: Intake,
        person: Person,
        bill: Bill,
        removeVehicle: RemoveVehicleDialog,
      } as Record<string, any>
    )[modal?.kind];
  return (
    <Desk.Provider
      value={{
        s,
        me,
        error,
        open,
        close,
        modal,
        post,
        go: (r) => go(r, me?.role === "owner"),
        busy,
        notify,
        theme,
        setTheme,
      }}
    >
      <div
        data-theme={theme}
        className={
          "op" +
          (me?.role === "instructor"
            ? " op-instructor op-tactile"
            : me?.role === "learner" || me?.role === "parent"
              ? " op-tactile"
              : "")
        }
      >
        {shared ? (
          <main className="op-public">
            <Wordmark />
            <Report token={route.slice(6)} />
          </main>
        ) : auth.isFetching && !me ? (
          <p>Checking access…</p>
        ) : auth.isError ? (
          <main className="op-public">
            <Warning>School service unavailable. Check the local API.</Warning>
            <button onClick={() => void auth.refetch()}>Try again</button>
          </main>
        ) : !me ? (
          <Login
            busy={busy}
            error={error}
            login={(d) => void post("login", d)}
            register={(d) => void post("register", d)}
            setup={(d) => void post("setup", d)}
            demoLogin={(role) => void post("demo-login", { role })}
          />
        ) : isPendingApproval ? (
          <div className="op-login">
            <section>
              <Wordmark />
              <div>
                <div className="op-kicker">
                  {me.enquiryId ? `Enquiry #${me.enquiryId}` : "Next step"}
                </div>
                <h1>
                  {me.enquiryId
                    ? "Waiting for confirmation."
                    : "Send your enquiry."}
                </h1>
                <p>
                  {me.enquiryId
                    ? `Your enquiry (${me.enquiryStatus || "New"}) is with the owner. Choose Refresh status to check for approval.`
                    : `Welcome, ${me.name}! Your account is ready. Confirm your course and preferred time to send your enquiry.`}
                </p>
                <div className="op-bar" style={{ marginTop: 20 }}>
                  <a
                    className="op-hot"
                    href={me.enquiryId ? "#home" : "#enquiry"}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      minHeight: 44,
                      padding: "9px 18px",
                      borderRadius: 5,
                      background: "var(--tone)",
                      color: "var(--bg)",
                      fontWeight: 600,
                    }}
                  >
                    {me.enquiryId ? "View landing page" : "Go to enquiry form"}{" "}
                    <ArrowRight size={18} />
                  </a>
                  <button
                    type="button"
                    disabled={auth.isFetching}
                    onClick={() => void auth.refetch()}
                  >
                    {auth.isFetching ? "Checking…" : "Refresh status"}
                  </button>
                  <button type="button" onClick={() => void post("logout")}>
                    <LogOut size={16} /> Sign out
                  </button>
                </div>
              </div>
              <a href="#home">← Return to school</a>
            </section>
            <section>
              <div className="op-kicker">Account</div>
              <h2>{me.name}</h2>
              <p>{me.email}</p>
              <p>
                Status:{" "}
                <strong>
                  {me.enquiryId
                    ? `Pending owner approval (${me.enquiryStatus || "New"})`
                    : "Enquiry not sent yet"}
                </strong>
              </p>
            </section>
          </div>
        ) : (
          <>
            <header className="op-mobile">
              <Wordmark />
              <button
                aria-label="Navigation"
                aria-expanded={menu}
                onClick={() => setMenu(!menu)}
              >
                {menu ? <X /> : <Menu />}
              </button>
            </header>
            {menu && (
              <button
                className="op-mask"
                aria-label="Close navigation"
                onClick={() => setMenu(false)}
              />
            )}
            <aside className={menu ? "expanded" : ""}>
              <Wordmark />
              <div className="op-kicker">{me.role} / Pune</div>
              <nav>
                {Object.entries(links).map(([id, [title, Icon]]) => (
                  <a
                    href={me.role === "owner" ? "#/admin" + (adminPaths[id] ? "/" + adminPaths[id] : "") : "#/" + id}
                    onClick={() => setMenu(false)}
                    aria-current={id === key ? "page" : undefined}
                    key={id}
                  >
                    <Icon size={18} />
                    {title}
                  </a>
                ))}
              </nav>
              <div className="op-account">
                <span>{me.name}</span>
                <button
                  title="Sign out"
                  aria-label="Sign out"
                  onClick={() => post("logout")}
                >
                  <LogOut size={17} />
                </button>
              </div>
            </aside>
            <main className="op-main" inert={menu}>
              {state.isError ? (
                <>
                  <Warning>{state.error.message}</Warning>
                  <button onClick={() => void state.refetch()}>
                    Try again
                  </button>
                </>
              ) : !s ? (
                <p>Opening school…</p>
              ) : (
                <>
                  <div className="op-header">
                    <h1>{links[key]?.[0]}</h1>
                    <div className="op-header-right">
                      <span>{day(s.today, true)} · IST</span>
                      <span className="op-avatar-chip" aria-label={`Signed in as ${me.name}`}>
                        <span className="op-avatar-dot">
                          {String(me.name || "FG")
                            .trim()
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((w: string) => w[0]?.toUpperCase() ?? "")
                            .join("")}
                        </span>
                        <span>{String(me.name || "").split(/\s+/)[0]}</span>
                      </span>
                    </div>
                  </div>
                  {error && !modal && <Warning>{error}</Warning>}
                  {me.role === "instructor" ? (
                    <InstructorPortal key={key} view={key} />
                  ) : me.role === "learner" || me.role === "parent" ? (
                    <UserPortal key={key} view={key} />
                  ) : me.role === "officer" &&
                    ["overview", "enquiries", "kyc", "licences"].includes(
                      key,
                    ) ? (
                    <OfficerPortal key={key} view={key} />
                  ) : (
                    <Page
                      key={key}
                      licences={key === "licences"}
                      audit={key === "audit"}
                      focus={key === "fleetAlerts" ? "alerts" : key === "fleetRescue" ? "rescue" : undefined}
                    />
                  )}
                  {Dialog && <Dialog key={modal!.kind + modal!.id} />}
                </>
              )}
            </main>
          </>
        )}
        {toast && !modal && (
          <div className="op-toast" role="status">
            {toast}
          </div>
        )}
      </div>
    </Desk.Provider>
  );
}
