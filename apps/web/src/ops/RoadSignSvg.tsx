export function RoadSignSvg({ sign }: { sign?: string }) {
  if (!sign) return null;
  return (
    <div
      className="fg-road-sign"
      style={{
        display: "grid",
        placeItems: "center",
        width: 96,
        height: 96,
        margin: "8px 0 10px",
        borderRadius: 16,
        background: "var(--t-surface-2, #191d23)",
        border: "1px solid var(--t-border-soft, #262b31)",
        padding: 10,
      }}
      aria-label={`Traffic sign: ${sign.replace(/-/g, " ")}`}
    >
      <svg viewBox="0 0 100 100" width="76" height="76" role="img" aria-hidden="true">
        {sign === "stop" && (
          <>
            <polygon
              points="31,6 69,6 94,31 94,69 69,94 31,94 6,69 6,31"
              fill="#d92d20"
              stroke="#ffffff"
              strokeWidth="4"
            />
            <text
              x="50"
              y="58"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="24"
              fontWeight="800"
              fontFamily="sans-serif"
            >
              STOP
            </text>
          </>
        )}

        {sign === "give-way" && (
          <polygon
            points="10,16 90,16 50,86"
            fill="#ffffff"
            stroke="#d92d20"
            strokeWidth="10"
            strokeLinejoin="round"
          />
        )}

        {sign === "no-entry" && (
          <>
            <circle cx="50" cy="50" r="42" fill="#d92d20" />
            <rect x="20" y="42" width="60" height="16" rx="2" fill="#ffffff" />
          </>
        )}

        {sign === "speed-40" && (
          <>
            <circle cx="50" cy="50" r="40" fill="#ffffff" stroke="#d92d20" strokeWidth="10" />
            <text
              x="50"
              y="60"
              textAnchor="middle"
              fill="#111111"
              fontSize="32"
              fontWeight="800"
              fontFamily="sans-serif"
            >
              40
            </text>
          </>
        )}

        {sign === "no-uturn" && (
          <>
            <circle cx="50" cy="50" r="40" fill="#ffffff" stroke="#d92d20" strokeWidth="10" />
            <path
              d="M36 70 V42 A14 14 0 0 1 64 42 V62"
              fill="none"
              stroke="#111111"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <polygon points="56,58 72,58 64,70" fill="#111111" />
            <line x1="22" y1="22" x2="78" y2="78" stroke="#d92d20" strokeWidth="8" />
          </>
        )}

        {sign === "no-horn" && (
          <>
            <circle cx="50" cy="50" r="40" fill="#ffffff" stroke="#d92d20" strokeWidth="10" />
            <path
              d="M28 54 H44 L66 66 V34 L44 46 H28 Z"
              fill="#111111"
            />
            <line x1="22" y1="22" x2="78" y2="78" stroke="#d92d20" strokeWidth="8" />
          </>
        )}

        {sign === "no-left" && (
          <>
            <circle cx="50" cy="50" r="40" fill="#ffffff" stroke="#d92d20" strokeWidth="10" />
            <path d="M62 72 V44 H36" fill="none" stroke="#111111" strokeWidth="8" strokeLinecap="round" />
            <polygon points="38,34 38,54 24,44" fill="#111111" />
            <line x1="22" y1="22" x2="78" y2="78" stroke="#d92d20" strokeWidth="8" />
          </>
        )}

        {sign === "no-right" && (
          <>
            <circle cx="50" cy="50" r="40" fill="#ffffff" stroke="#d92d20" strokeWidth="10" />
            <path d="M38 72 V44 H64" fill="none" stroke="#111111" strokeWidth="8" strokeLinecap="round" />
            <polygon points="62,34 62,54 76,44" fill="#111111" />
            <line x1="22" y1="22" x2="78" y2="78" stroke="#d92d20" strokeWidth="8" />
          </>
        )}

        {sign === "compulsory-straight" && (
          <>
            <circle cx="50" cy="50" r="42" fill="#1570ef" />
            <line x1="50" y1="76" x2="50" y2="34" stroke="#ffffff" strokeWidth="9" strokeLinecap="round" />
            <polygon points="36,38 64,38 50,20" fill="#ffffff" />
          </>
        )}

        {sign === "compulsory-keep-left" && (
          <>
            <circle cx="50" cy="50" r="42" fill="#1570ef" />
            <line x1="66" y1="34" x2="38" y2="62" stroke="#ffffff" strokeWidth="9" strokeLinecap="round" />
            <polygon points="30,52 48,70 28,72" fill="#ffffff" />
          </>
        )}

        {[
          "school-ahead",
          "speed-breaker",
          "narrow-road",
          "slippery-road",
          "men-at-work",
          "pedestrian-crossing",
          "railway-unguarded",
          "crossroads",
          "t-junction",
        ].includes(sign) && (
          <polygon
            points="50,10 92,86 8,86"
            fill="#ffffff"
            stroke="#d92d20"
            strokeWidth="9"
            strokeLinejoin="round"
          />
        )}

        {sign === "school-ahead" && (
          <>
            <circle cx="43" cy="48" r="5" fill="#111111" />
            <path d="M43 54 V68 M37 60 L49 58 M43 68 L38 78 M43 68 L48 78" stroke="#111111" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="58" cy="52" r="4.5" fill="#111111" />
            <path d="M58 57 V69 M52 62 L63 60 M58 69 L54 78 M58 69 L62 78" stroke="#111111" strokeWidth="3.2" strokeLinecap="round" />
          </>
        )}

        {sign === "speed-breaker" && (
          <>
            <path d="M24 74 Q50 50 76 74 Z" fill="#111111" />
            <line x1="20" y1="75" x2="80" y2="75" stroke="#111111" strokeWidth="4" />
          </>
        )}

        {sign === "narrow-road" && (
          <>
            <path d="M36 78 V58 L43 44 V32" fill="none" stroke="#111111" strokeWidth="5" strokeLinecap="round" />
            <path d="M64 78 V58 L57 44 V32" fill="none" stroke="#111111" strokeWidth="5" strokeLinecap="round" />
          </>
        )}

        {sign === "slippery-road" && (
          <>
            <rect x="38" y="38" width="24" height="12" rx="3" fill="#111111" />
            <path d="M42 54 C36 62 54 66 44 76" fill="none" stroke="#111111" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M58 54 C52 62 70 66 60 76" fill="none" stroke="#111111" strokeWidth="3.5" strokeLinecap="round" />
          </>
        )}

        {sign === "men-at-work" && (
          <>
            <circle cx="48" cy="44" r="5" fill="#111111" />
            <path d="M48 50 L42 66 M48 52 L58 62 M42 66 L36 76 M42 66 L50 76" stroke="#111111" strokeWidth="4" strokeLinecap="round" />
            <path d="M58 62 L68 74 H54 Z" fill="#111111" />
          </>
        )}

        {sign === "pedestrian-crossing" && (
          <>
            <circle cx="50" cy="42" r="4.5" fill="#111111" />
            <path d="M50 48 V60 M43 53 L57 54 M50 60 L43 71 M50 60 L57 71" stroke="#111111" strokeWidth="3.8" strokeLinecap="round" />
            <path d="M28 76 H38 M45 76 H55 M62 76 H72" stroke="#111111" strokeWidth="4" />
          </>
        )}

        {sign === "railway-unguarded" && (
          <>
            <rect x="34" y="48" width="32" height="18" rx="3" fill="#111111" />
            <rect x="52" y="38" width="8" height="10" fill="#111111" />
            <circle cx="41" cy="70" r="4" fill="#111111" />
            <circle cx="59" cy="70" r="4" fill="#111111" />
            <line x1="24" y1="76" x2="76" y2="76" stroke="#111111" strokeWidth="3" />
          </>
        )}

        {sign === "crossroads" && (
          <>
            <line x1="50" y1="38" x2="50" y2="74" stroke="#111111" strokeWidth="8" strokeLinecap="round" />
            <line x1="32" y1="56" x2="68" y2="56" stroke="#111111" strokeWidth="8" strokeLinecap="round" />
          </>
        )}

        {sign === "t-junction" && (
          <>
            <line x1="50" y1="48" x2="50" y2="76" stroke="#111111" strokeWidth="8" strokeLinecap="round" />
            <line x1="32" y1="48" x2="68" y2="48" stroke="#111111" strokeWidth="8" strokeLinecap="round" />
          </>
        )}

        {sign === "parking" && (
          <>
            <rect x="12" y="12" width="76" height="76" rx="10" fill="#1570ef" />
            <text
              x="50"
              y="68"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="54"
              fontWeight="800"
              fontFamily="sans-serif"
            >
              P
            </text>
          </>
        )}

        {sign === "hospital" && (
          <>
            <rect x="14" y="10" width="72" height="80" rx="8" fill="#1570ef" />
            <line x1="50" y1="24" x2="50" y2="46" stroke="#ffffff" strokeWidth="7" />
            <line x1="39" y1="35" x2="61" y2="35" stroke="#ffffff" strokeWidth="7" />
            <rect x="26" y="58" width="48" height="10" rx="2" fill="#ffffff" />
            <line x1="28" y1="68" x2="28" y2="78" stroke="#ffffff" strokeWidth="5" />
            <line x1="72" y1="68" x2="72" y2="78" stroke="#ffffff" strokeWidth="5" />
          </>
        )}

        {sign === "petrol-pump" && (
          <>
            <rect x="14" y="10" width="72" height="80" rx="8" fill="#1570ef" />
            <rect x="30" y="28" width="28" height="44" rx="4" fill="#ffffff" />
            <rect x="35" y="34" width="18" height="12" fill="#1570ef" />
            <path d="M58 38 H66 V64 H60" fill="none" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" />
          </>
        )}
      </svg>
    </div>
  );
}
