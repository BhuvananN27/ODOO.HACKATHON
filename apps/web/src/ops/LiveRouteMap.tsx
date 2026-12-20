import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed, Minus, Plus } from "lucide-react";

type Coords = [number, number];

// FirstGear Driving School Academy (Kothrud, Pune)
export const ACADEMY_COORDS: Coords = [18.5074, 73.8077];

const PUNE_LOCALITIES: Array<[string, Coords, string]> = [
  ["kalyani nagar", [18.5463, 73.9033], "Kalyani Nagar"],
  ["viman nagar", [18.5679, 73.9143], "Viman Nagar"],
  ["koregaon park", [18.5362, 73.8939], "Koregaon Park"],
  ["karve nagar", [18.4896, 73.8213], "Karve Nagar"],
  ["shivaji nagar", [18.5308, 73.8475], "Shivaji Nagar"],
  ["shivajinagar", [18.5308, 73.8475], "Shivaji Nagar"],
  ["magarpatta", [18.5158, 73.9272], "Magarpatta"],
  ["hinjewadi", [18.5913, 73.7389], "Hinjewadi"],
  ["chinchwad", [18.6279, 73.783], "Chinchwad"],
  ["hadapsar", [18.5089, 73.9259], "Hadapsar"],
  ["swargate", [18.5018, 73.8636], "Swargate"],
  ["fc road", [18.5284, 73.8415], "FC Road"],
  ["kothrud", [18.5074, 73.8077], "Kothrud"],
  ["deccan", [18.5167, 73.8414], "Deccan"],
  ["kondhwa", [18.477, 73.8907], "Kondhwa"],
  ["bavdhan", [18.5135, 73.7798], "Bavdhan"],
  ["pashan", [18.5416, 73.7924], "Pashan"],
  ["pimpri", [18.6298, 73.7997], "Pimpri"],
  ["aundh", [18.558, 73.8075], "Aundh"],
  ["baner", [18.559, 73.7868], "Baner"],
  ["wakad", [18.5987, 73.7627], "Wakad"],
  ["warje", [18.4865, 73.7968], "Warje"],
  ["camp", [18.5133, 73.8794], "Camp"],
  ["rto", [18.5314, 73.8553], "Pune RTO"],
];

export function resolvePuneAddress(address?: string): {
  coords: Coords;
  label: string;
} {
  const raw = String(address || "").toLowerCase();
  if (!raw) {
    return { coords: ACADEMY_COORDS, label: "FirstGear Academy" };
  }
  for (const [needle, coords, label] of PUNE_LOCALITIES) {
    if (raw.includes(needle)) {
      return { coords, label };
    }
  }
  return { coords: ACADEMY_COORDS, label: "FirstGear Academy" };
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (ch) =>
    ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[ch]!,
  );
}

function distanceKm(a: Coords, b: Coords): number {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad;
  const dLng = (b[1] - a[1]) * rad;
  const lat1 = a[0] * rad;
  const lat2 = b[0] * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function curvedRoute(start: Coords, end: Coords): Coords[] {
  const dLat = end[0] - start[0];
  const dLng = end[1] - start[1];
  const len = Math.hypot(dLat, dLng);
  if (len < 0.0005) return [start, end];
  const mid: Coords = [
    (start[0] + end[0]) / 2 - (dLng / len) * Math.min(len * 0.22, 0.015),
    (start[1] + end[1]) / 2 + (dLat / len) * Math.min(len * 0.22, 0.015),
  ];
  const pts: Coords[] = [];
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    pts.push([
      inv * inv * start[0] + 2 * inv * t * mid[0] + t * t * end[0],
      inv * inv * start[1] + 2 * inv * t * mid[1] + t * t * end[1],
    ]);
  }
  return pts;
}

export function LiveRouteMap({
  kicker,
  title,
  subtitle,
  destinationAddress,
  destinationLabel,
  destinationCoords,
  destinationLive = false,
  originLabel = "Your location",
  instructorCoords,
  instructorLabel,
  instructorLive = false,
  instructorMode = false,
  instructorUpdatedAt,
  metaText,
  ctaLabel,
  onCta,
  ariaLabel = "Live trip map",
}: {
  kicker: string;
  title: string;
  subtitle?: string;
  destinationAddress?: string;
  destinationLabel?: string;
  destinationCoords?: Coords | null;
  destinationLive?: boolean;
  originLabel?: string;
  instructorCoords?: Coords | null;
  instructorLabel?: string;
  instructorLive?: boolean;
  instructorMode?: boolean;
  instructorUpdatedAt?: string | null;
  metaText?: string;
  ctaLabel?: string;
  onCta?: () => void;
  ariaLabel?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  const destination = useMemo(() => {
    const resolved = resolvePuneAddress(destinationAddress);
    if (destinationLive && destinationCoords) {
      return {
        coords: destinationCoords,
        label: `${destinationLabel || resolved.label} · Live`,
      };
    }
    return {
      coords: resolved.coords,
      label: destinationLabel || resolved.label,
    };
  }, [destinationAddress, destinationLabel, destinationCoords, destinationLive]);

  const [liveCoords, setLiveCoords] = useState<Coords | null>(null);
  const [gpsState, setGpsState] = useState<
    "idle" | "locating" | "live" | "fallback"
  >("idle");

  // Default origin before live GPS locks: Pune Shivaji Nagar / Deccan hub when destination is Academy,
  // or Academy when destination is a learner pickup address, so the dashed route always reads clearly.
  const fallbackOrigin: Coords = useMemo(() => {
    if (distanceKm(ACADEMY_COORDS, destination.coords) > 0.4) {
      return ACADEMY_COORDS;
    }
    return [18.5204, 73.8567];
  }, [destination.coords]);

  const origin: Coords =
    instructorLive && instructorCoords
      ? instructorCoords
      : liveCoords ?? fallbackOrigin;

  const hasInstructorOrigin = Boolean(instructorLive && instructorCoords);

  const requestLocation = (highAccuracy = false) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsState("fallback");
      return;
    }
    setGpsState("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLiveCoords([pos.coords.latitude, pos.coords.longitude]);
        setGpsState("live");
      },
      () => {
        setGpsState("fallback");
      },
      {
        enableHighAccuracy: highAccuracy,
        timeout: highAccuracy ? 8000 : 4500,
        maximumAge: highAccuracy ? 0 : 60000,
      },
    );
  };

  useEffect(() => {
    requestLocation(false);
  }, []);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: ACADEMY_COORDS,
      zoom: 12,
      zoomControl: false,
      scrollWheelZoom: false,
      attributionControl: true,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    map.attributionControl.setPrefix(false);
    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = layer;

    const timer = setTimeout(() => map.invalidateSize(), 150);
    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  // Redraw route & pins whenever origin or destination updates
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    const routePts = curvedRoute(origin, destination.coords);
    L.polyline(routePts, {
      className: "fg-route-line",
      color: "#f5a524",
      weight: 3,
      opacity: 0.92,
      dashArray: "6 7",
    }).addTo(layer);

    const originIcon = hasInstructorOrigin
      ? L.divIcon({
          className: "",
          html: `<div class="fg-pin-inst"><span class="fg-pin-label fg-pin-label-live">${escapeHtml(
            instructorLabel || "Instructor",
          )}</span><span class="fg-pin-inst-ring"><i></i></span></div>`,
          iconSize: [148, 48],
          iconAnchor: [74, 38],
        })
      : L.divIcon({
          className: "",
          html: `<div class="fg-pin-user"><span class="fg-pin-label">${escapeHtml(
            liveCoords
              ? originLabel
              : instructorMode
                ? instructorLabel || "Academy start"
                : "Academy / Start",
          )}</span><span class="fg-pin-user-ring"></span></div>`,
          iconSize: [140, 42],
          iconAnchor: [70, 32],
        });

    const destIcon = L.divIcon({
      className: "",
      html: `<div class="fg-pin-dest"><span class="fg-pin-label">${escapeHtml(
        destination.label,
      )}</span><span class="fg-pin-dest-badge"><span class="fg-pin-dest-core"></span></span></div>`,
      iconSize: [140, 56],
      iconAnchor: [70, 52],
    });

    L.marker(origin, { icon: originIcon, keyboard: false }).addTo(layer);
    L.marker(destination.coords, { icon: destIcon, keyboard: false }).addTo(
      layer,
    );

    const bounds = L.latLngBounds([origin, destination.coords]);
    if (bounds.isValid()) {
      const dist = distanceKm(origin, destination.coords);
      if (dist > 0.25 && dist < 80) {
        map.fitBounds(bounds, {
          paddingTopLeft: [46, 86],
          paddingBottomRight: [46, 72],
          maxZoom: 14,
        });
      } else if (dist >= 80) {
        // Real GPS far from Pune: show both without losing readability
        map.fitBounds(bounds, {
          paddingTopLeft: [40, 82],
          paddingBottomRight: [40, 68],
          maxZoom: 12,
        });
      } else {
        map.setView(destination.coords, 13);
      }
    }
  }, [
    origin,
    destination,
    liveCoords,
    originLabel,
    hasInstructorOrigin,
    instructorLabel,
    instructorMode,
  ]);

  const km = distanceKm(origin, destination.coords);
  const etaMins = Math.max(1, Math.round((km / 22) * 60));
  const updatedTime = instructorUpdatedAt
    ? new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date(instructorUpdatedAt))
    : null;
  const statusLabel = hasInstructorOrigin
    ? `Live · ${km >= 0.2 ? `${km.toFixed(1)} km · ~${etaMins}m` : "Arriving"}`
    : instructorMode
      ? gpsState === "live"
        ? `Awaiting GPS · ${km.toFixed(1)} km away`
        : "Live map · Awaiting GPS"
      : gpsState === "live"
        ? `Live GPS${km >= 0.2 ? ` · ${km.toFixed(1)} km` : ""}`
        : gpsState === "locating"
          ? "Finding location…"
          : metaText || `Pune · ${km >= 0.2 ? `${km.toFixed(1)} km` : "Academy"}`;

  return (
    <section className="fg-t-map-card" aria-label={ariaLabel}>
      <div ref={containerRef} className="fg-t-map-canvas" />
      <div className="fg-t-map-grad-top" />
      <div className="fg-t-map-grad-bot" />

      <div className="fg-t-map-head">
        <span className="fg-t-map-kicker">{kicker}</span>
        <strong>{title}</strong>
        {subtitle && <span>{subtitle}</span>}
      </div>

      <div className="fg-t-map-tools">
        <button
          type="button"
          className="fg-t-map-tool"
          aria-label="Zoom in map"
          onClick={() => mapRef.current?.zoomIn()}
        >
          <Plus size={15} />
        </button>
        <button
          type="button"
          className="fg-t-map-tool"
          aria-label="Zoom out map"
          onClick={() => mapRef.current?.zoomOut()}
        >
          <Minus size={15} />
        </button>
        <button
          type="button"
          className="fg-t-map-tool"
          aria-label="Use my live location"
          title="Use my live location"
          onClick={() => requestLocation(true)}
        >
          <LocateFixed size={15} />
        </button>
      </div>

      <div className="fg-t-map-foot">
        <span
          className="fg-t-map-chip"
          title={updatedTime ? `Last updated ${updatedTime} IST` : undefined}
        >
          <i
            className="fg-t-map-dot"
            data-live={hasInstructorOrigin || gpsState === "live" ? "true" : undefined}
          />
          {statusLabel}
        </span>
        {ctaLabel && onCta && (
          <button type="button" className="fg-t-map-cta" onClick={onCta}>
            {ctaLabel}
          </button>
        )}
      </div>
    </section>
  );
}
