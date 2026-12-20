import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { ArrowUpRight, ArrowLeft, ArrowRight, X } from "lucide-react";
import { SafeScene, canRender } from "./Landing";
import "./lot.css";

const Garage = lazy(() => import("./Fleet"));
// Art direction for the public installation, independent of the school inventory.
const paint = [
  "#f4eed9",
  "#45778d",
  "#ca5434",
  "#c8d0cb",
  "#79a499",
  "#d2ab83",
  "#ffaf2d",
  "#46716a",
  "#dd4027",
];
const exhibits = Array.from({ length: 18 }, (_, i) => {
  const type = i < 12 ? ("car" as const) : ("scooter" as const);
  const id = (i < 12 ? "C" : "S") + String((i % 12) + 1).padStart(2, "0");
  return {
    id,
    type,
    name: (i < 12 ? "Car" : "Scooter") + " · " + id,
    color: paint[i % paint.length],
  };
});
type Props = {
  lot: RefObject<HTMLDivElement | null>;
  pause: (paused: boolean) => void;
  live: boolean;
  final: boolean;
};
export function LotEntry({ lot, pause, live, final }: Props) {
  useEffect(() => {
    if (!live && lot.current) {
      delete lot.current.dataset.settled;
      lot.current.removeAttribute("style");
    }
  }, [live, lot]);
  const [open, set] = useState(false),
    [leaving, leave] = useState(false);
  const [index, select] = useState(6);
  const [interactive, render] = useState(false),
    [unsupported, fail] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  const start = useRef<[number, number] | null>(null);
  const model = exhibits[index];
  const car = model.type === "car";
  const step = (d: number) =>
    select((i) => (i + exhibits.length + d) % exhibits.length);
  function launch() {
    if (open || !final) return;
    const rect = trigger
      .current!.querySelector("span")!
      .getBoundingClientRect();
    const el = dialog.current!;
    el.style.setProperty(
      "--cx",
      ((rect.left + rect.width / 2) / innerWidth) * 100 + "%",
    );
    el.style.setProperty("--cy", (rect.bottom / innerHeight) * 100 + "%");
    history.pushState({ ...history.state, fgExhibit: true }, "");
    render(live && !unsupported);
    pause(true);
    set(true);
  }
  function dismiss() {
    if (leaving) return;
    if (history.state?.fgExhibit) history.back();
    else leave(true);
  }
  useEffect(() => {
    if (!open) return;
    const el = dialog.current!,
      offset = scrollY;
    const back = () => leave(true);
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    el.showModal();
    addEventListener("popstate", back);
    return () => {
      removeEventListener("popstate", back);
      el.close();
      document.documentElement.style.overflow = overflow;
      scrollTo({ top: offset, behavior: "instant" });
      trigger.current?.focus({ preventScroll: true });
    };
  }, [open]);
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(
      () => {
        set(false);
        leave(false);
        pause(false);
      },
      matchMedia("(prefers-reduced-motion:reduce)").matches ? 0 : 360,
    );
    return () => clearTimeout(timer);
  }, [leaving, pause]);
  function fallback() {
    fail(true);
    render(false);
  }
  const poster = (
    <div className="lot-poster">
      <img
        src={"/training-" + model.type + ".webp"}
        alt={car ? "Gold learner car" : "Blue training scooter"}
      />
      {interactive ? (
        <span role="status">Opening the garage…</span>
      ) : unsupported ? (
        <span>Studio view · 3D unavailable</span>
      ) : (
        <button onClick={() => (canRender() ? render(true) : fallback())}>
          Enter 3D garage <ArrowUpRight size={18} />
        </button>
      )}
    </div>
  );
  return (
    <>
      <div
        ref={lot}
        className={
          "lot-entry" +
          (!live ? " lot-static" : "") +
          (final ? " lot-final" : "")
        }
        onPointerDown={(e) => {
          start.current = [e.clientX, e.clientY];
        }}
        onPointerCancel={() => {
          start.current = null;
        }}
        onClick={(e) => {
          if (
            e.detail &&
            (!start.current ||
              Math.hypot(
                e.clientX - start.current[0],
                e.clientY - start.current[1],
              ) > 8)
          )
            return;
          e.stopPropagation();
          launch();
        }}
      >
        <div className="lot-hit" aria-hidden />
        <button ref={trigger} className="lot-call" aria-haspopup="dialog">
          <span>
            Explore our fleet <ArrowUpRight size={22} />
          </span>
        </button>
      </div>
      <dialog
        ref={dialog}
        className="lot-window"
        data-leaving={leaving}
        aria-label="FirstGear public showroom"
        onClick={(e) => {
          if (e.target === dialog.current) dismiss();
        }}
        onCancel={(e) => {
          e.preventDefault();
          dismiss();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            if (interactive) step(e.key === "ArrowRight" ? 1 : -1);
            else select(car ? 12 : 6);
          }
        }}
      >
        {open && (
          <div className="lot-shell">
            <div className="lot-stage">
              {interactive ? (
                <SafeScene onError={fallback}>
                  <Suspense fallback={poster}>
                    <Garage
                      vehicles={exhibits}
                      selected={model.id}
                      onSelect={(id) =>
                        select(exhibits.findIndex((v) => v.id === id))
                      }
                      plan={poster}
                      fallback={fallback}
                    />
                  </Suspense>
                </SafeScene>
              ) : (
                poster
              )}
            </div>
            <button
              className="lot-exit"
              aria-label="Close showroom"
              onClick={dismiss}
            >
              <X size={22} />
            </button>
            <section className="lot-copy">
              <div className="lot-caption">
                <img width="30" src="/mark.svg" alt="FirstGear" /> Training
                fleet
              </div>
              <div aria-live="polite" key={model.id}>
                <small>{interactive ? "Bay " + model.id : "Studio view"}</small>
                <h2>{car ? "Learner car" : "Scooter"}</h2>
                <p>
                  {car
                    ? "Practise steering, junctions and parking with an instructor in a dual-control car."
                    : "Start with balance, low-speed turns and braking before moving into traffic."}
                </p>
              </div>
              <div className="lot-nav">
                {interactive && (
                  <button
                    aria-label="Previous vehicle"
                    onClick={() => step(-1)}
                  >
                    <ArrowLeft size={18} />
                  </button>
                )}
                <button aria-pressed={car} onClick={() => select(6)}>
                  Cars
                </button>
                <button aria-pressed={!car} onClick={() => select(12)}>
                  Scooters
                </button>
                {interactive && (
                  <button aria-label="Next vehicle" onClick={() => step(1)}>
                    <ArrowRight size={18} />
                  </button>
                )}
              </div>
              <small>Illustrative models</small>
            </section>
          </div>
        )}
      </dialog>
    </>
  );
}
