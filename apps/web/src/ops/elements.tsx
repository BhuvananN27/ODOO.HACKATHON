import {
  createContext,
  useContext,
  useRef,
  useEffect,
  type ReactNode,
  type FormEvent,
} from "react";
import { ArrowUpRight, ChevronLeft, X, TriangleAlert } from "lucide-react";

export type Row = Record<string, any>;
async function schoolRequest(url: string, options: RequestInit) {
  try {
    return await fetch(url, { ...options, signal: AbortSignal.timeout(20000) });
  } catch {
    throw new Error(
      options.method
        ? "No confirmation received. Check the record before trying again."
        : "School service unavailable. Check your connection and retry.",
    );
  }
}
export const api = async (path: string, body?: Row) => {
  const r = await schoolRequest(
    "/api/v1/" + path,
    body === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const data = await r.json().catch(() => undefined);
  if (!r.ok || (data === undefined && r.status !== 204)) {
    throw Object.assign(
      new Error(data?.error || "Unable to reach the school"),
      { status: r.status },
    );
  }
  return data;
};
export const adminApi = async (path: string, body?: Row, method = "POST") => {
  const r = await schoolRequest(
    "/api/admin/" + path,
    body === undefined
      ? {}
      : {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const data = await r.json().catch(() => undefined);
  if (!r.ok || (data === undefined && r.status !== 204)) {
    throw Object.assign(new Error(data?.error || "Unable to load owner data"), {
      status: r.status,
    });
  }
  return data;
};
export const rupee = (n: number) =>
  "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const words = (s: string) =>
  s?.replace(/[_-]/g, " ").replace(/(^|\s)\w/g, (a) => a.toUpperCase());
export const day = (s: string, long = false) =>
  s
    ? new Date(s.slice(0, 10) + "T00:00:00+05:30").toLocaleDateString(
        "en-IN",
        long
          ? {
              timeZone: "Asia/Kolkata",
              day: "numeric",
              month: "short",
              year: "numeric",
            }
          : {
              timeZone: "Asia/Kolkata",
              weekday: "short",
              day: "numeric",
              month: "short",
            },
      )
    : "—";
export const plus = (s: string, n: number) => {
  const date = new Date(`${s.slice(0, 10)}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
};
export const dateTime = (s?: string) =>
  s
    ? new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date(s))
    : "";
export const dataOf = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(
    [...new FormData(e.currentTarget)].filter(([, value]) => value !== ""),
  ) as Row;
};
export const find = (rows: Row[] | undefined, id: number) =>
  rows?.find((r) => r.id === id);
export function useDesk() {
  return useContext(Desk)!;
}
export const Desk = createContext<{
  s: Row;
  me: Row;
  post: (
    path: string,
    body?: Row,
    success?: string,
    method?: string,
  ) => Promise<any>;
  busy: boolean;
  open: (kind: string, id?: number, extras?: Row) => void;
  close: () => void;
  modal: Row | null;
  go: (route: string) => void;
  error: string;
  toast: string;
  notify: (text: string) => void;
  theme: "dark" | "light";
  setTheme: (next: "dark" | "light") => void;
} | null>(null);

export function Sheet({
  title,
  sub,
  children,
  back,
  onDismiss,
  wide = false,
}: {
  title: string;
  sub: string;
  children: ReactNode;
  back?: () => void;
  onDismiss?: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { error, close, busy } = useDesk();
  function dismiss() {
    if (busy) return;
    close();
    onDismiss?.();
  }
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      className={wide ? "op-wide" : ""}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      aria-label={title}
    >
      <div className="op-sheet-head">
        {back && (
          <button onClick={back} aria-label="Go back">
            <ChevronLeft />
          </button>
        )}
        <div>
          <div className="op-kicker">{sub}</div>
          <h2>{title}</h2>
        </div>
        <button aria-label="Close" onClick={dismiss} disabled={busy}>
          <X size={19} />
        </button>
      </div>
      {error && <Warning>{error}</Warning>}
      <div className="op-sheet">{children}</div>
    </dialog>
  );
}
export function Warning({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="op-warning">
      <TriangleAlert size={18} />
      {children}
    </div>
  );
}
export function Action({
  children,
  primary = true,
  danger = false,
  disabled = false,
  click,
}: {
  children: ReactNode;
  primary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  click?: () => void;
}) {
  const { busy } = useDesk();
  return (
    <button
      type={click ? "button" : "submit"}
      className={danger ? "op-danger" : primary ? "op-hot" : ""}
      onClick={click}
      disabled={busy || disabled}
    >
      {children}
    </button>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="op-empty">{children}</p>;
}
export function Tabs({
  list,
  value,
  set,
}: {
  list: string[];
  value: string;
  set: (v: string) => void;
}) {
  return (
    <div className="op-tabs">
      {list.map((t) => (
        <button
          type="button"
          aria-pressed={t === value}
          key={t}
          onClick={() => set(t)}
        >
          {words(t)}
        </button>
      ))}
    </div>
  );
}
export function Stat({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="op-stat">
      <span>{label}</span>
      <b>{children}</b>
    </div>
  );
}
export function LinkRow({
  children,
  onClick,
  sub,
  extra,
}: {
  children: ReactNode;
  onClick?: () => void;
  sub?: ReactNode;
  extra?: ReactNode;
}) {
  const content = (
    <>
      <div>
        <strong>{children}</strong>
        {sub && <small>{sub}</small>}
      </div>
      {extra && <span>{extra}</span>}
      {onClick && <ArrowUpRight size={16} />}
    </>
  );
  return onClick ? (
    <button className="op-item" onClick={onClick} type="button">
      {content}
    </button>
  ) : (
    <div className="op-item">{content}</div>
  );
}
