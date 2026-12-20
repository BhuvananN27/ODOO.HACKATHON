import { useEffect, useState } from "react";
import "./loader.css";

const MARK_OUTER = "M0 36 13 2h35l-3 8H20L10 36z";
const MARK_INNER = "M15 36l8-21h19l-3 8H29l-5 13z";

export function CinematicMark({
  label = "First Light · Pune",
  inline = false,
  exiting = false,
}: {
  label?: string;
  inline?: boolean;
  exiting?: boolean;
}) {
  return (
    <div
      className="fg-loader"
      data-inline={inline || undefined}
      data-exiting={exiting || undefined}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="fg-loader-grid" aria-hidden="true" />
      <div className="fg-loader-horizon" aria-hidden="true" />
      <div className="fg-loader-stage">
        <div className="fg-loader-emblem" aria-hidden="true">
          <svg viewBox="-2 -2 52 42" width="96" height="76">
            <defs>
              <linearGradient id="fg-amber-grad" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#d97706" />
                <stop offset="55%" stopColor="#f5a524" />
                <stop offset="100%" stopColor="#ffd480" />
              </linearGradient>
              <linearGradient id="fg-sheen-grad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                <stop offset="50%" stopColor="#ffffff" stopOpacity="0.68" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
              <clipPath id="fg-mark-clip">
                <path d={`${MARK_OUTER} ${MARK_INNER}`} />
              </clipPath>
            </defs>

            <path className="fg-loader-stroke" d={MARK_OUTER} />
            <path className="fg-loader-stroke" d={MARK_INNER} />

            <g className="fg-loader-fill">
              <path fill="url(#fg-amber-grad)" d={`${MARK_OUTER} ${MARK_INNER}`} />
              <g clipPath="url(#fg-mark-clip)">
                <rect
                  className="fg-loader-sheen"
                  x="-10"
                  y="-4"
                  width="24"
                  height="46"
                  transform="skewX(-20)"
                  fill="url(#fg-sheen-grad)"
                />
              </g>
            </g>
          </svg>
        </div>

        <p className="fg-loader-wordmark">
          First<b>Gear</b>
        </p>
        <p className="fg-loader-kicker">{label}</p>
        <div className="fg-loader-track" aria-hidden="true">
          <i className="fg-loader-bar" />
        </div>
      </div>
    </div>
  );
}

/**
 * Plays a brief, non-blocking cinematic logo intro once per browser session.
 * Skips immediately when prefers-reduced-motion is enabled.
 */
export function CinematicIntro() {
  const [phase, setPhase] = useState<"show" | "exit" | "done">(() => {
    if (typeof window === "undefined") return "done";
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduced) return "done";
    try {
      if (sessionStorage.getItem("fg-intro-seen") === "1") return "done";
    } catch {
      /* ignore storage errors */
    }
    return "show";
  });

  useEffect(() => {
    if (phase === "done") return;
    if (phase === "show") {
      try {
        sessionStorage.setItem("fg-intro-seen", "1");
      } catch {
        /* ignore storage errors */
      }
      const t = window.setTimeout(() => setPhase("exit"), 1150);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => setPhase("done"), 480);
    return () => window.clearTimeout(t);
  }, [phase]);

  if (phase === "done") return null;
  return <CinematicMark exiting={phase === "exit"} />;
}
