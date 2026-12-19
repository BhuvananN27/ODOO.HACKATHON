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
import { Money, Bill, Report, Payroll } from "./Money";
import "./ops.css";
import { Access, Register } from "../pages/auth/Access";
import { Portal } from "../pages/user/Portal";
const staff = {
  schedule: ["Day board", CalendarRange],
  enquiries: ["Enquiries", Contact],
  learners: ["Learners", Users],
  licences: ["Licences", IdCard],
  instructors: ["Instructors", UserRoundCheck],
  fleet: ["Fleet garage", Car],
  fines: ["Fine tracing", TrafficCone],
  billing: ["Billing", Wallet],
  outbox: ["Outbox", Send],
  audit: ["Audit log", ClipboardList],
};
const personal = {
  home: ["My road", Route],
  progress: ["Learning progress", ChartNoAxesCombined],
  schedule: ["Lessons", CalendarRange],
  billing: ["Invoices", Wallet],
};
const nav: Record<string, Record<string, any>> = {
  admin: staff,
  owner: {
    reports: ["School report", ChartNoAxesCombined],
    payroll: ["Payroll", Clock3],
    ...staff,
  },
  parent: { ...personal, home: ["Parent overview", Route] },
  learner: { ...personal, practice: ["Practice test", BookOpen] },
  instructor: {
    schedule: ["My lessons", CalendarRange],
    learners: ["Progress", Users],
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
  live,
  login,
  error,
  busy,
}: {
  live: boolean;
  login: (data: Row) => void;
  error: string;
  busy: boolean;
}) {
  const [registering, setRegistering] = useState(false);
  return (
    <div className="op-login">
      <section>
        <Wordmark />
        <div>
          <div className="op-kicker">FirstGear · Pune</div>
          {live && registering ? (
            <Register login={login} back={() => setRegistering(false)} />
          ) : (
            <>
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
              {live && (
                <button
                  type="button"
                  style={{ marginTop: 16, width: "100%" }}
                  disabled={busy}
                  onClick={() => setRegistering(true)}
                >
                  New member? Register
                </button>
              )}
            </>
          )}
        </div>
        <a href="#home">← Return to school</a>
      </section>
      {live ? (
        <Access />
      ) : (
        <section>
          <div className="op-kicker">Demo access</div>
          <h2>Step inside.</h2>
          <p>
            Explore a role with sample data. Changes stay in this local school.
          </p>
          {Object.keys(nav).map((role) => (
            <button
              key={role}
              className="op-item"
              disabled={busy}
              onClick={() =>
                login({
                  email: role + "@firstgear.test",
                  password: "FirstGear!",
                })
              }
            >
              <div>
                <strong>{words(role)}</strong>
                <small aria-hidden="true">
                  {
                    {
                      admin: "Schedule & fleet recovery",
                      owner: "Revenue & payroll",
                      instructor: "Lessons & assessments",
                      parent: "Progress & invoices",
                      learner: "Bookings & practice",
                    }[role]
                  }
                </small>
              </div>{" "}
              <ArrowRight size={17} />
            </button>
          ))}
        </section>
      )}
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
function go(r: string) {
  location.hash = "/" + r;
}
export default function Ops() {
  const [route, setRoute] = useState(location.hash.slice(2)),
    [error, setError] = useState(""),
    [toast, notify] = useState(""),
    [menu, setMenu] = useState(false),
    [busy, setBusy] = useState(false),
    [modal, show] = useState<Row | null>(null);
  const client = useQueryClient();
  const shared = route.startsWith("share/");
  const auth = useQuery({
    queryKey: ["opauth"],
    queryFn: () => api("session"),
    retry: false,
    enabled: !shared,
    staleTime: Infinity,
  });
  const mode = useQuery({
    queryKey: ["schoolMode"],
    queryFn: () => api("auth/mode"),
    enabled: !shared,
    staleTime: Infinity,
  });
  const me = auth.data;
  const personalView =
    mode.data?.live && (me?.role === "learner" || me?.role === "parent");
  const state = useQuery({
    queryKey: ["opstate", me?.id],
    queryFn: () => api("state"),
    enabled: !!me && !shared,
    refetchInterval: personalView ? 15000 : 60000,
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
      setRoute(location.hash.slice(2));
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
      const r = await api(path, body);
      if (path === "login" || path === "logout") {
        close();
        setMenu(false);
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
  const links = { ...(nav[me?.role] || {}) };
  if (!personalView && (me?.role === "learner" || me?.role === "parent"))
    delete links.progress;
  const key = Object.hasOwn(links, route) ? route : Object.keys(links)[0];
  const pages: Record<string, any> = {
    home: Home,
    schedule: Schedule,
    enquiries: Leads,
    learners: People,
    licences: People,
    instructors: Staff,
    fleet: Garage,
    fines: Fines,
    billing: Money,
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
      value={{ s, me, error, open, close, modal, post, go, busy, notify }}
    >
      <div className="op">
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
            live={mode.data?.live !== false}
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
              <div className="op-kicker">
                {me.role} / {mode.data?.live === false ? "Demo" : "School"}
              </div>
              <nav>
                {Object.entries(links).map(([id, [title, Icon]]) => (
                  <a
                    href={"#/" + id}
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
                  {personalView ? (
                    <Portal key={key} page={key} />
                  ) : (
                    <Page
                      key={key}
                      licences={key === "licences"}
                      audit={key === "audit"}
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
