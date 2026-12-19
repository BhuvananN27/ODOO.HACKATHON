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
import { Garage, Fines } from "./Garage";
import { Money, Payments, Bill, Report, Payroll } from "./Money";
import { OwnerOverview } from "./Owner";
import "./ops.css";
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
  audit: ["Audit log", ClipboardList],
};
const personal = {
  home: ["My road", Route],
  schedule: ["Lessons", CalendarRange],
  billing: ["Invoices", Wallet],
};
const nav: Record<string, Record<string, any>> = {
  admin: { overview: ["Overview", ChartNoAxesCombined], ...staff },
  owner: {
    overview: ["Overview", ChartNoAxesCombined],
    reports: ["Business reports", ChartNoAxesCombined],
    payroll: ["Payroll", Clock3],
    ...staff,
  },
  parent: { ...personal, home: ["Progress", Route] },
  learner: { ...personal, practice: ["Practice test", BookOpen] },
  instructor: {
    schedule: ["My lessons", CalendarRange],
    learners: ["Progress", Users],
  },
};
function Wordmark() {
  return (
    <a className="op-logo" href="#home">
      <i />
      FirstGear
    </a>
  );
}
function Login({
  login,
  error,
  busy,
}: {
  login: (data: Row) => void;
  error: string;
  busy: boolean;
}) {
  return (
    <div className="op-login">
      <section>
        <Wordmark />
        <div>
          <div className="op-kicker">First light / Pune</div>
          <h1>Welcome back.</h1>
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
        </div>
        <a href="#home">← Return to school</a>
      </section>
      <section>
        <div className="op-kicker">Demo access</div>
        <h2>Choose a role</h2>
        <p>Try a sample account with saved school data.</p>
        {Object.keys(nav).map((role) => (
          <button
            key={role}
            className="op-item"
            disabled={busy}
            onClick={() =>
              login({ email: role + "@firstgear.test", password: "FirstGear!" })
            }
          >
            {words(role)} <ArrowRight size={17} />
          </button>
        ))}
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
  enquiries: "enquiries", learners: "learners", licences: "licences",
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
    [modal, show] = useState<Row | null>(null);
  const client = useQueryClient();
  const shared = route.startsWith("share/");
  const auth = useQuery({
    queryKey: ["opauth"],
    queryFn: () => api("session").catch(() => null),
    retry: false,
    enabled: !shared,
    staleTime: Infinity,
  });
  const me = auth.data;
  const state = useQuery({
    queryKey: ["opstate", me?.id],
    queryFn: () => api("state"),
    enabled: !!me && !shared,
    refetchInterval: 60000,
    retry: false,
  });
  const s = state.data;
  useEffect(() => {
    if (state.error?.message === "Please sign in") {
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
  async function post(path: string, body: Row = {}, success = "") {
    if (busy) return null;
    setError("");
    setBusy(true);
    try {
      const r = path.startsWith("admin/")
        ? await adminApi(path.slice("admin/".length), body)
        : await api(path, body);
      if (path === "login" || path === "logout") {
        notify("");
        client.removeQueries({ predicate: (q) => q.queryKey[0] !== "opauth" });
        client.setQueryData(["opauth"], path === "logout" ? null : r);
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
      } as Record<string, any>
    )[modal?.kind];
  return (
    <Desk.Provider
      value={{ s, me, error, open, close, modal, post, go: (r) => go(r, me?.role === "owner"), busy, notify }}
    >
      <div className="op">
        {shared ? (
          <main className="op-public">
            <Wordmark />
            <Report token={route.slice(6)} />
          </main>
        ) : auth.isFetching && !me ? (
          <p>Checking access…</p>
        ) : !me ? (
          <Login
            busy={busy}
            error={error}
            login={(d) => void post("login", d)}
          />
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
            <main className="op-main">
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
                    <span>{day(s.today, true)} · IST</span>
                  </div>
                  {error && !modal && <Warning>{error}</Warning>}
                  <Page
                    key={key}
                    licences={key === "licences"}
                    audit={key === "audit"}
                    focus={key === "fleetAlerts" ? "alerts" : key === "fleetRescue" ? "rescue" : undefined}
                  />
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
