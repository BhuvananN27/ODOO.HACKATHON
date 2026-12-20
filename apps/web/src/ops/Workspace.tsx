import { useState, useEffect, useRef } from "react";
import {
  AlertTriangle,
  Search,
  ArrowUpRight,
  LogOut,
  Sunrise,
  Menu,
  X,
  ChevronRight,
} from "lucide-react";
import { Sheet, useDesk, day, words, type Row } from "./elements";

type Links = Record<
  string,
  [
    string,
    React.ComponentType<{
      size?: number | string;
      strokeWidth?: number | string;
    }>,
  ]
>;
type Navigation = {
  links: Links;
  active: string;
  href: (id: string) => string;
};
const groups = [
  [
    "Workspace",
    "overview",
    "home",
    "schedule",
    "trips",
    "practice",
    "enquiries",
    "learners",
    "inbox",
    "kyc",
    "licences",
    "incidents",
    "shift",
  ],
  ["Learner services", "enquiries", "learners", "kyc", "licences"],
  ["School", "fleet", "instructors", "billing", "reports", "payroll"],
  ["Records", "outbox", "accounts", "audit", "profile"],
];
const context = [
  ["fleet", "fleetAlerts", "fleetRescue", "fines"],
  ["billing", "invoices", "payments"],
];
const quick: Record<string, string[]> = {
  owner: ["overview", "learners", "instructors", "reports"],
  admin: ["overview", "schedule", "fleet", "enquiries"],
  learner: ["home", "schedule", "practice", "billing", "profile"],
  parent: ["home", "schedule", "billing", "profile"],
  instructor: ["schedule", "trips", "learners", "inbox", "incidents", "shift"],
  officer: ["overview", "enquiries", "kyc", "licences"],
};
const compact: Record<string, string> = {
  overview: "Today",
  instructors: "Team",
  learners: "Learners",
  reports: "Reports",
  schedule: "Lessons",
  trips: "My trips",
  inbox: "Inbox",
  enquiries: "Leads",
  fleet: "Fleet",
  practice: "Practice",
  shift: "Pay",
  incidents: "Alerts",
  licences: "Licences",
  kyc: "Docs",
};
function Finder({ links, exit }: { links: Links; exit: () => void }) {
  const { go, s, open, me } = useDesk();
  const [q, set] = useState("");
  const [index, pick] = useState(0);
  const term = q.toLowerCase().trim();
  const options = Object.entries(links).map(([k, [name]]) => ({
    name,
    detail: "Go to page",
    run: () => go(k),
  }));
  if (["officer", "admin"].includes(me.role)) {
    options.unshift(
      { name: "Book lesson", detail: "New booking", run: () => open("book") },
      { name: "New enquiry", detail: "Add contact", run: () => open("lead") },
    );
    if (term.length >= 2)
      s.vehicles.forEach((v: Row) =>
        options.push({
          name: v.name,
          detail: v.plate + " · " + v.gearbox,
          run: () => {
            if (document.querySelector(".vr-tools"))
              window.dispatchEvent(
                new CustomEvent("fg:inspect", { detail: v.id }),
              );
            else {
              sessionStorage.setItem("fg:inspect", String(v.id));
              go("fleet");
            }
          },
        }),
      );
  }
  if (["admin", "officer", "owner"].includes(me.role)) {
    if (term.length >= 2) {
      s.learners.forEach((l: Row) =>
        options.push({
          name: l.name,
          detail: "Learner",
          run: () => open("person", l.id, { tab: "progress" }),
        }),
      );
      if (me.role !== "owner")
        s.enquiries.forEach((l: Row) =>
          options.push({
            name: l.name,
            detail: "Enquiry · " + l.status,
            run: () => open("lead", l.id),
          }),
        );
      s.invoices.forEach((l: Row) =>
        options.push({
          name: "Invoice #" + l.id,
          detail:
            s.learners.find((a: Row) => a.id === l.learnerId)?.name ||
            "Billing",
          run: () => open("bill", l.id),
        }),
      );
    }
  }
  const results = options
    .filter((o) => (o.name + " " + o.detail).toLowerCase().includes(term))
    .slice(0, 24);
  function choose(i: number) {
    if (results[i]) {
      exit();
      results[i].run();
    }
  }
  return (
    <Sheet title="Quick find" sub={words(me.role)} onDismiss={exit}>
      <div className="os-finder">
        <input
          type="search"
          autoFocus
          aria-label="Search workspace"
          placeholder={
            ["admin", "officer"].includes(me.role)
              ? "Find pages, people or vehicles"
              : "Find a page"
          }
          value={q}
          onChange={(e) => {
            set(e.target.value);
            pick(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              choose(index);
            }
            if (["ArrowDown", "ArrowUp"].includes(e.key) && results.length) {
              e.preventDefault();
              const i =
                (index + (e.key === "ArrowDown" ? 1 : -1) + results.length) %
                results.length;
              pick(i);
              document
                .getElementById("os-result-" + i)
                ?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
        <small aria-live="polite">
          {results.length
            ? results.length + " matches · " + results[index]?.name
            : "No matches. Try a shorter search."}
        </small>
        {results.map(({ name, detail }, i) => (
          <button
            type="button"
            key={i}
            id={"os-result-" + i}
            data-active={index === i}
            onClick={() => choose(i)}
          >
            {name}
            <small>{detail}</small>
            <ArrowUpRight size={16} />
          </button>
        ))}
      </div>
    </Sheet>
  );
}
export function Rail({
  links,
  active,
  href,
  menu,
  setMenu,
}: { menu: boolean; setMenu: (show: boolean) => void } & Navigation) {
  const { me, post, open, modal, s } = useDesk();
  const [finding, search] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const rail = useRef<HTMLElement>(null);
  const top = context.find((g) => g.includes(active))?.[0] || active;
  const hide = () => {
    setMenu(false);
    toggle.current?.focus();
  };
  function find() {
    setMenu(false);
    search(true);
  }
  useEffect(() => {
    if (menu)
      rail.current
        ?.querySelector<HTMLElement>("a[aria-current],.os-find")
        ?.focus();
    function keys(e: KeyboardEvent) {
      if (e.key === "Escape" && menu) hide();
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        s &&
        !modal &&
        !document.querySelector("dialog[open],[aria-modal=true]")
      ) {
        e.preventDefault();
        find();
      }
    }
    const mq = matchMedia("(min-width:1101px)");
    const resize = () => {
      if (mq.matches) setMenu(false);
    };
    mq.addEventListener("change", resize);
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("keydown", keys);
      mq.removeEventListener("change", resize);
    };
  }, [menu, s, modal]);
  useEffect(() => {
    search(false);
  }, [active]);
  const mark = (
    <a
      className="op-logo"
      href={href(Object.keys(links)[0])}
      onClick={() => setMenu(false)}
    >
      <svg width="33" height="28" viewBox="0 0 33 28" aria-hidden="true">
        <path
          fill="#dd4027"
          d="M11 2h22l-3 6H15L6 26H0zM17 11h12l-3 6h-6l-4 9h-6z"
        />
      </svg>
      FirstGear
    </a>
  );
  function link(id: string, mini = false) {
    const [title, Icon] = links[id];
    return (
      <a
        key={id}
        href={href(id)}
        onClick={() => setMenu(false)}
        aria-current={id === top ? "page" : undefined}
      >
        <Icon size={mini ? 20 : 18} strokeWidth={1.8} />
        {mini ? compact[id] || title : title}
      </a>
    );
  }
  return (
    <>
      <header className="op-mobile">
        {mark}
        <button onClick={find} disabled={!s} aria-label="Quick find">
          <Search size={19} />
        </button>
        <button
          ref={toggle}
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
          onClick={hide}
        />
      )}
      <aside ref={rail} className={"os-side " + (menu ? "expanded" : "")}>
        {mark}
        <button className="os-find" onClick={find} disabled={!s}>
          <Search size={16} />
          Quick find <kbd>Ctrl K</kbd>
        </button>
        <nav aria-label="Main">
          {groups.map(([name, ...ids]) => {
            const sectionIds = ids;
            const available = sectionIds.filter((id) => links[id]);
            return available.length ? (
              <section key={name}>
                <div>{name === "Workspace" ? words(me.role) : name}</div>
                {available.map((id) => link(id))}
              </section>
            ) : null;
          })}
        </nav>
        <div className="op-account">
          <button
            disabled={!s}
            onClick={() => {
              setMenu(false);
              open("account");
            }}
            title="Account & appearance"
          >
            <span>{me.name.slice(0, 1)}</span>
            <b>{me.name}</b>
          </button>
          <button
            title="Sign out"
            aria-label="Sign out"
            onClick={() => post("logout")}
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <nav className="os-quick" aria-label="Quick navigation" inert={menu}>
        {quick[me.role]?.filter((id) => links[id]).map((id) => link(id, true))}
      </nav>
      {finding && s && <Finder links={links} exit={() => search(false)} />}
    </>
  );
}

export function Masthead({ links, active, href }: Navigation) {
  const { s, open, me } = useDesk();
  const section = context
    .find((g) => g.includes(active))
    ?.filter((k) => links[k]);
  return (
    <>
      <div className="op-header">
        <div className="desk-title">
          <small>{words(me.role)} / FirstGear</small>
          <h1>{links[active][0]}</h1>
        </div>
        <div className="os-today">
          <Sunrise size={18} />
          {day(s.today, true)} · IST
          {me.role === "instructor" && (
            <button
              type="button"
              className="fg-inst-sos-btn"
              title="Emergency vehicle breakdown"
              aria-label="Emergency vehicle breakdown"
              onClick={() =>
                window.dispatchEvent(new CustomEvent("fg:instructor-breakdown"))
              }
            >
              <AlertTriangle size={17} />
            </button>
          )}
          <button
            title="Account & appearance"
            aria-label="Account & appearance"
            onClick={() => open("account")}
          >
            {me.name
              .split(/\s+/)
              .slice(0, 2)
              .map((x: string) => x[0])
              .join("")}
          </button>
        </div>
      </div>
      {section && section.length > 1 && (
        <div className="os-sections">
          {section.map((id) => (
            <a
              href={href(id)}
              key={id}
              aria-current={id === active ? "page" : undefined}
            >
              {links[id][0]}
            </a>
          ))}
        </div>
      )}
    </>
  );
}
