export type AgriSVGKind =
  | 'tractor'
  | 'seed_drill'
  | 'combine'
  | 'straw_reaper'
  | 'rotavator'
  | 'sprayer'
  | 'pump';

export function pickAgriSVG(codeOrType: string): AgriSVGKind {
  const s = (codeOrType || '').toUpperCase();
  if (s.includes('COMBINE')) return 'combine';
  if (s.includes('REAPER')) return 'straw_reaper';
  if (s.includes('SEED')) return 'seed_drill';
  if (s.includes('ROTA')) return 'rotavator';
  if (s.includes('SPRAY')) return 'sprayer';
  if (s.includes('PUMP')) return 'pump';
  return 'tractor';
}

export function AgriSVG({ kind, className = 'w-full h-full' }: { kind: AgriSVGKind; className?: string }) {
  switch (kind) {
    case 'combine':
      return (
        <svg viewBox="0 0 220 130" className={className} fill="none">
          <rect x="44" y="42" width="110" height="44" rx="8" fill="#F5B700" stroke="#141619" strokeWidth="2.5" />
          <path d="M126 24 H158 L166 56 H126 Z" fill="#141619" />
          <rect x="132" y="30" width="24" height="18" rx="3" fill="#E0F2FE" />
          <path d="M44 50 L20 26" stroke="#141619" strokeWidth="8" strokeLinecap="round" />
          <rect x="166" y="72" width="38" height="26" rx="4" fill="#23272D" />
          <circle cx="186" cy="85" r="10" stroke="#F5B700" strokeWidth="2.5" />
          <line x1="176" y1="85" x2="196" y2="85" stroke="#F5B700" strokeWidth="2" />
          <line x1="186" y1="75" x2="186" y2="95" stroke="#F5B700" strokeWidth="2" />
          <circle cx="72" cy="96" r="16" fill="#141619" />
          <circle cx="72" cy="96" r="7" fill="#F5B700" />
          <circle cx="136" cy="92" r="22" fill="#141619" />
          <circle cx="136" cy="92" r="9" fill="#F5B700" />
        </svg>
      );
    case 'seed_drill':
      return (
        <svg viewBox="0 0 220 130" className={className} fill="none">
          <rect x="48" y="36" width="124" height="32" rx="6" fill="#F5B700" stroke="#141619" strokeWidth="2.5" />
          <path d="M62 68 L158 68 L168 82 H52 Z" fill="#141619" />
          <path d="M72 82 L66 106 M92 82 L88 106 M112 82 L110 106 M132 82 L134 106 M152 82 L156 106" stroke="#141619" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M62 106 H70 M84 106 H92 M106 106 H114 M130 106 H138 M152 106 H160" stroke="#F5B700" strokeWidth="3" strokeLinecap="round" />
          <circle cx="44" cy="92" r="14" fill="#141619" />
          <circle cx="44" cy="92" r="6" fill="#F5B700" />
          <circle cx="176" cy="92" r="14" fill="#141619" />
          <circle cx="176" cy="92" r="6" fill="#F5B700" />
          <path d="M18 76 H48" stroke="#141619" strokeWidth="5" strokeLinecap="round" />
        </svg>
      );
    case 'straw_reaper':
      return (
        <svg viewBox="0 0 220 130" className={className} fill="none">
          <rect x="52" y="54" width="118" height="36" rx="8" fill="#F5B700" stroke="#141619" strokeWidth="2.5" />
          <path d="M98 54 L140 24 L156 28 L120 54 Z" fill="#141619" />
          <path d="M52 70 L28 84 L38 98 L62 84 Z" fill="#23272D" stroke="#141619" strokeWidth="2" />
          <circle cx="88" cy="98" r="15" fill="#141619" />
          <circle cx="88" cy="98" r="6" fill="#F5B700" />
          <circle cx="146" cy="98" r="15" fill="#141619" />
          <circle cx="146" cy="98" r="6" fill="#F5B700" />
        </svg>
      );
    case 'rotavator':
      return (
        <svg viewBox="0 0 220 130" className={className} fill="none">
          <path d="M40 58 H180 L190 90 H30 Z" fill="#F5B700" stroke="#141619" strokeWidth="2.5" />
          <rect x="92" y="34" width="36" height="24" rx="4" fill="#141619" />
          <circle cx="64" cy="96" r="14" fill="#141619" />
          <circle cx="110" cy="96" r="14" fill="#141619" />
          <circle cx="156" cy="96" r="14" fill="#141619" />
          <circle cx="64" cy="96" r="5" fill="#F5B700" />
          <circle cx="110" cy="96" r="5" fill="#F5B700" />
          <circle cx="156" cy="96" r="5" fill="#F5B700" />
        </svg>
      );
    case 'sprayer':
      return (
        <svg viewBox="0 0 220 130" className={className} fill="none">
          <rect x="74" y="28" width="72" height="80" rx="18" fill="#F5B700" stroke="#141619" strokeWidth="2.5" />
          <rect x="96" y="16" width="28" height="12" rx="4" fill="#141619" />
          <rect x="86" y="46" width="48" height="22" rx="4" fill="#141619" />
          <path d="M146 84 L188 46" stroke="#141619" strokeWidth="5" strokeLinecap="round" />
          <path d="M188 46 L198 40 M188 46 L200 49 M188 46 L194 36" stroke="#F5B700" strokeWidth="3" strokeLinecap="round" />
          <path d="M64 42 C54 42 54 92 64 92" stroke="#141619" strokeWidth="5" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'pump':
      return (
        <svg viewBox="0 0 220 130" className={className} fill="none">
          <rect x="46" y="54" width="96" height="44" rx="8" fill="#141619" />
          <rect x="56" y="62" width="58" height="28" rx="4" fill="#F5B700" />
          <circle cx="146" cy="76" r="24" fill="#F5B700" stroke="#141619" strokeWidth="2.5" />
          <circle cx="146" cy="76" r="10" fill="#141619" />
          <path d="M146 52 V28 H178" stroke="#141619" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="40" y="98" width="136" height="10" rx="4" fill="#23272D" />
        </svg>
      );
    default: // tractor
      return (
        <svg viewBox="0 0 220 130" className={className} fill="none">
          <rect x="46" y="54" width="92" height="32" rx="6" fill="#F5B700" stroke="#141619" strokeWidth="2.5" />
          <path d="M104 28 H138 L146 56 H104 Z" fill="#141619" />
          <rect x="110" y="33" width="24" height="18" rx="2" fill="#E0F2FE" />
          <rect x="52" y="38" width="8" height="18" rx="2" fill="#141619" />
          <path d="M140 82 H182" stroke="#141619" strokeWidth="6" strokeLinecap="round" />
          <circle cx="66" cy="96" r="15" fill="#141619" />
          <circle cx="66" cy="96" r="6" fill="#F5B700" />
          <circle cx="128" cy="88" r="26" fill="#141619" />
          <circle cx="128" cy="88" r="11" fill="#F5B700" />
          <circle cx="182" cy="82" r="5" fill="#F5B700" stroke="#141619" strokeWidth="2" />
        </svg>
      );
  }
}
