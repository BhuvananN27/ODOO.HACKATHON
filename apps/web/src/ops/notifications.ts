const SEEN_KEY = "fg-seen-notifs";
const SOUND_KEY = "fg-sound-enabled";
const BANNER_DISMISSED_KEY = "fg-notif-banner-dismissed";
const MAX_SEEN = 200;

export type NotifPermission = NotificationPermission | "unsupported";

export type NotificationPayload = {
  id: string | number;
  title: string;
  body: string;
  urgent?: boolean;
  url?: string;
};

let audioCtx: AudioContext | null = null;
let swRegistration: ServiceWorkerRegistration | null = null;

function canUseNotifications(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export function getNotificationPermission(): NotifPermission {
  if (!canUseNotifications()) return "unsupported";
  return Notification.permission;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  try {
    swRegistration = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
    });
    return swRegistration;
  } catch {
    return null;
  }
}

export async function requestNotificationPermission(): Promise<NotifPermission> {
  if (!canUseNotifications()) return "unsupported";
  try {
    const result = await Notification.requestPermission();
    try {
      window.dispatchEvent(new CustomEvent("fg:notif-perm", { detail: result }));
    } catch {
      /* ignore */
    }
    return result;
  } catch {
    return getNotificationPermission();
  }
}

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(SOUND_KEY) !== "false";
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_KEY, enabled ? "true" : "false");
  } catch {
    /* ignore storage quota/privacy errors */
  }
}

export function isPermissionBannerDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(BANNER_DISMISSED_KEY) === "true";
  } catch {
    return false;
  }
}

export function dismissPermissionBanner(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(BANNER_DISMISSED_KEY, "true");
  } catch {
    /* ignore */
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  return audioCtx;
}

export function unlockNotificationAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended") {
    ctx.resume().catch(() => undefined);
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  volume: number,
  type: OscillatorType = "sine",
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + startOffset;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playNotificationSound(urgent = false, force = false): void {
  if (!force && !isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const fire = () => {
    try {
      if (urgent) {
        // Double-pulse urgent alert tone
        playTone(ctx, 880, 0.0, 0.14, 0.22, "triangle");
        playTone(ctx, 660, 0.16, 0.14, 0.2, "triangle");
        playTone(ctx, 880, 0.36, 0.16, 0.22, "triangle");
        playTone(ctx, 660, 0.54, 0.2, 0.2, "triangle");
      } else {
        // Soft two-note chime
        playTone(ctx, 587.33, 0.0, 0.16, 0.15, "sine"); // D5
        playTone(ctx, 880.0, 0.13, 0.28, 0.14, "sine"); // A5
      }
    } catch {
      /* ignore Web Audio restrictions */
    }
  };
  if (ctx.state === "suspended") {
    ctx.resume().then(fire).catch(() => undefined);
  } else {
    fire();
  }
}

function getActiveSwWithTimeout(
  timeoutMs = 1200,
): Promise<ServiceWorkerRegistration | null> {
  if (swRegistration) return Promise.resolve(swRegistration);
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let done = false;
    const timer = setTimeout(() => {
      if (!done) {
        done = true;
        resolve(null);
      }
    }, timeoutMs);
    navigator.serviceWorker.ready
      .then((reg) => {
        if (!done) {
          done = true;
          clearTimeout(timer);
          swRegistration = reg;
          resolve(reg);
        }
      })
      .catch(() => {
        if (!done) {
          done = true;
          clearTimeout(timer);
          resolve(null);
        }
      });
  });
}

export async function showDeviceNotification(
  payload: NotificationPayload,
): Promise<boolean> {
  if (!canUseNotifications() || Notification.permission !== "granted") {
    return false;
  }
  const options: NotificationOptions & {
    vibrate?: number[];
    renotify?: boolean;
  } = {
    body: payload.body,
    icon: "/icon-192.png",
    badge: "/mark.svg",
    tag: `fg-${payload.id}`,
    renotify: Boolean(payload.urgent),
    requireInteraction: Boolean(payload.urgent),
    silent: !isSoundEnabled(),
    vibrate: payload.urgent ? [220, 100, 220, 100, 320] : [120, 60, 120],
    data: { url: payload.url || "/#/app" },
  };
  try {
    const reg = await getActiveSwWithTimeout(1200);
    if (reg && typeof reg.showNotification === "function") {
      await reg.showNotification(payload.title, options);
      return true;
    }
  } catch {
    /* fall through to Window Notification */
  }
  try {
    const n = new Notification(payload.title, options);
    n.onclick = () => {
      try {
        window.focus();
      } catch {
        /* ignore */
      }
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

function readSeenKey(userId: number | string): string {
  return `${SEEN_KEY}:${userId}`;
}

export function getSeenNotificationIds(userId: number | string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(readSeenKey(userId));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

export function hasSeenStore(userId: number | string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(readSeenKey(userId)) !== null;
  } catch {
    return false;
  }
}

export function markNotificationIdsSeen(
  userId: number | string,
  ids: Array<string | number>,
): void {
  if (typeof window === "undefined") return;
  try {
    const existing = Array.from(getSeenNotificationIds(userId));
    const merged = Array.from(new Set([...existing, ...ids.map(String)]));
    const trimmed = merged.slice(-MAX_SEEN);
    window.localStorage.setItem(readSeenKey(userId), JSON.stringify(trimmed));
  } catch {
    /* ignore */
  }
}
