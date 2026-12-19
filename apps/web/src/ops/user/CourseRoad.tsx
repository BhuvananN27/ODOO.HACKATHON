import { useId } from "react";

// Original vector cut-paper Pune panorama. The road is a course tally, not a GPS track.
const shades = ["#485f56", "#788147", "#2f4e48", "#676f38"];
function Tree({
  x,
  y,
  k = 1,
  ink = 0,
}: {
  x: number;
  y: number;
  k?: number;
  ink?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <path d="M-4 0L-2 -43H4L5 0Z" fill="#55433a" />
      <path
        d="M-5 -16Q-27 -14 -27 -31T-18 -49Q-19 -77 2 -78Q14 -78 16 -57Q30 -51 25 -36Q29 -20 17 -17Z"
        fill={shades[ink % 4]}
      />
      <path
        d="M-27 -30Q-28 -45 -18 -49Q-19 -77 2 -78Q9 -74 5 -66Q-7 -61 -4 -45T-27 -30"
        fill="#f3da78"
        opacity=".26"
      />
      <path
        d="M1 -6L1 -56M0 -25L12 -39M0 -38L-10 -49"
        fill="none"
        stroke="#27352f"
        strokeWidth="2.4"
      />
    </g>
  );
}
function Flat({
  x,
  y,
  k,
  plaster,
  trim,
}: {
  x: number;
  y: number;
  k: number;
  plaster: string;
  trim: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <path d="M14 -10H36V1H14Z M18 -14H34V-10H18Z" fill="#475758" />
      <path d="M0 0H100V109H0Z" fill={plaster} />
      <path d="M100 0L119 4V111H100Z" fill="#957a66" />
      {[0, 1, 2, 3].map((row) => (
        <g key={row} transform={`translate(0 ${row * 26})`}>
          <path d="M0 0H100V6H0Z" fill="#563e38" opacity=".22" />
          <path d="M-3 -2H103V2H-3Z" fill={trim} />
          {[9, 32, 55, 78].map((x, i) => (
            <g key={x}>
              <rect
                x={x}
                y="8"
                width="13"
                height="14"
                fill={(row + i) % 5 ? "#446061" : "#ffe9ae"}
              />
              <path d={`M${x + 5.5} 8v14`} stroke={plaster} strokeWidth="1.4" />
            </g>
          ))}
          <path
            d="M26 24v-8h49v8"
            stroke="#705a41"
            strokeWidth="1.6"
            fill="none"
          />
          <path d="M22 21h57v4H22Z" fill={trim} />
        </g>
      ))}
    </g>
  );
}
function Wheels({ x, r = 18 }: { x: number; r?: number }) {
  return (
    <g transform={`translate(${x} 0) scale(${r / 18})`}>
      <circle r="18" fill="#16272d" />
      <circle r="15.5" stroke="#36464a" strokeWidth="2" fill="#142432" />
      <circle r="11" fill="#e5dbbe" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <path
          key={a}
          transform={`rotate(${a})`}
          d="M0 3l-2 -10h4Z"
          fill="#606765"
        />
      ))}
      <circle r="3" fill="#172c35" />
    </g>
  );
}
function LearnerCar() {
  return (
    <g>
      <ellipse rx="103" ry="7" cy="17" fill="#152735" opacity=".5" />
      <path
        d="M-92 -12L-90 -42L-79 -66Q-75 -71 -58 -71H-6Q3 -71 15 -60L38 -42L84 -32Q91 -29 92 -20L92 1H-89Z"
        fill="#a22e20"
        stroke="#822a21"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M-90 -40L-78 -66Q-74 -70 -62 -70H-5Q5 -70 35 -41L84 -32Q90 -31 91 -22L92 -11H-90Z"
        fill="#e74329"
      />
      <path d="M-89 -40L38 -42L84 -32L35 -32L25 -36H-87Z" fill="#ff9571" />
      <path
        d="M-80 -42L-73 -62Q-72 -65 -66 -65H-39V-42ZM-34 -65H-6Q2 -65 25 -42H-34Z"
        fill="#163a4d"
        stroke="#412c28"
        strokeWidth="2.5"
      />
      <path
        d="M-62 -63L-73 -44H-68L-56 -63ZM-51 -63L-62 -44H-45L-41 -51V-63ZM-31 -63L-31 -50L-22 -63ZM-20 -63L-28 -44H-12L-1 -61L-7 -63Z"
        fill="#8cb9c2"
        opacity=".68"
      />
      <path
        d="M-37 -40V-6H-63M31 -40V-6H-37M-76 -37V-21"
        fill="none"
        stroke="#7d2926"
        strokeWidth="1.5"
      />
      <path d="M-88 -2H89" stroke="#132c36" strokeWidth="6" />
      <path
        d="M-24 -30H-13M-61 -30H-50M28 -42H37L34 -36H29Z"
        stroke="#192b32"
        strokeWidth="3"
      />
      <path d="M-91 -34H-83L-85 -19H-92Z" fill="#d92a21" />
      <path d="M81 -29H91L92 -20H78Z" fill="#fff3cb" />
      <path d="M-95 -5h16M79 -5h17" stroke="#d5cbb1" strokeWidth="8" />
      <path
        d="M-72 -3A20 20 0 0 1 -32 -3ZM35 -3A20 20 0 0 1 75 -3Z"
        fill="#5c362f"
      />
      <Wheels x={-52} />
      <Wheels x={55} />
      <path
        d="M-37 -72L-34 -84H-12L-9 -72Z"
        fill="#fff9e5"
        stroke="#172b34"
        strokeWidth="2"
      />
      <path
        d="M-25 -82V-75H-20"
        fill="none"
        stroke="#c73d27"
        strokeWidth="3.2"
      />
      <path d="M-21 -22H8L5 -18H-22ZM-22 -16H-10L-13 -12H-24Z" fill="#183644" />
    </g>
  );
}
function Scooter() {
  return (
    <g>
      <ellipse rx="68" ry="5" cy="17" fill="#152735" opacity=".5" />
      <Wheels x={-34} r={17} />
      <Wheels x={39} r={17} />
      <path
        d="M-54 -2Q-56 -24 -37 -28H-16L-10 -7H12L23 -36L20 -50L32 -49L43 -8L32 -7L24 -18L18 -1Z"
        fill="#e74329"
        stroke="#80291c"
        strokeWidth="2.5"
      />
      <path
        d="M-48 -28h37M9 -50h20M30 -51l-7 -14h-6"
        stroke="#20323a"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d="M35 -48L36 -40H30L29 -47Z" fill="#fff6cd" />
      <path
        d="M-47 -14Q-43 -22 -31 -20M26 -13Q44 -22 56 -6"
        stroke="#ff9c71"
        strokeWidth="4"
        fill="none"
      />
    </g>
  );
}
export function CourseRoad({
  fraction,
  scooter,
  hour,
}: {
  fraction: number;
  scooter: boolean;
  hour: number;
}) {
  const id = useId().replace(/:/g, "");
  const evening = hour >= 17;
  const morning = hour < 11;
  const x = 100 + 580 * Math.max(0, Math.min(1, fraction));
  return (
    <svg viewBox="0 0 780 260" className="journey-art" aria-hidden="true">
      <defs>
        <linearGradient id={id + "sky"} x1="0" y1="0" x2="0" y2="1">
          <stop
            stopColor={evening ? "#9e8f9b" : morning ? "#a4bdc4" : "#82b4cd"}
          />
          <stop
            offset=".64"
            stopColor={evening ? "#f5ac72" : morning ? "#fff0c0" : "#f4e9c2"}
          />
        </linearGradient>
        <pattern
          id={id + "paper"}
          width="5"
          height="5"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="1" cy="1" r=".75" fill="#503f29" opacity=".16" />
        </pattern>
      </defs>
      <path d="M0 0H780V260H0Z" fill={`url(#${id}sky)`} />
      <circle
        cx={evening ? 210 : 541}
        cy={morning || evening ? 84 : 54}
        r="46"
        fill="#ffefa7"
      />
      <g fill="#fff8df" opacity=".74">
        <path d="M72 39Q75 29 103 32Q116 12 143 22Q158 24 159 30Q186 28 213 39Z" />
        <path d="M356 66Q367 61 384 61Q400 49 426 59Q444 60 461 66Z" />
        <path d="M592 26Q606 20 615 23Q635 2 669 18Q687 16 697 26Z" />
      </g>
      <path
        d="M0 116L107 79L204 117L235 110L265 91L293 89L316 77L365 86L383 79L437 99L492 95L535 78L592 77L632 101L700 73L780 93V184H0Z"
        fill="#86968f"
      />
      <path
        d="M0 120L83 111L112 129L177 125L219 112L272 121L346 92L405 108L442 124L514 101L582 129L619 120L700 94L780 121V186H0Z"
        fill="#52766e"
      />
      <g opacity=".82">
        {Array.from({ length: 38 }, (_, i) => {
          const height = 13 + ((i * 17) % 29);
          return (
            <g
              key={i}
              fill={["#c2b392", "#ede3bc", "#c4825f", "#a9aca0"][i % 4]}
            >
              <rect x={i * 21} y={162 - height} width="23" height={height} />
              <path d={`M${i * 21} ${162 - height}h15v-4h-9`} />
              <path
                d={`M${i * 21 + 2} ${168 - height}h15`}
                stroke="#556566"
                strokeWidth="4"
                strokeDasharray="4 2"
              />
            </g>
          );
        })}
      </g>
      <Flat x={-16} y={60} k={1.1} plaster="#f6d78c" trim="#cc6344" />
      <Flat x={102} y={94} k={0.76} plaster="#e9ab78" trim="#ffebbf" />
      <Flat x={640} y={90} k={0.86} plaster="#ecd5b1" trim="#98694a" />
      <Flat x={701} y={54} k={1.25} plaster="#e4ac7c" trim="#faf1cc" />
      <path
        d="M0 172L135 158L277 146L472 157L591 147L780 174V203H0Z"
        fill="#a3a250"
      />
      <g fill="none" stroke="#373e39" strokeWidth="1.6">
        <path d="M0 19Q58 41 142 48Q368 112 680 40L780 17M0 31Q64 49 142 54Q379 99 680 46L780 24" />
        <path
          d="M142 35V173M680 26V171M122 45H162M660 38H700"
          strokeWidth="4.5"
        />
        <path d="M398 29q5 -2 11 5q4 -6 11 -5M436 20q4 0 7 4q4 -6 9 -5M459 35q3 -1 6 3q4 -4 8 -4" />
      </g>
      {[
        [-3, 1.3],
        [49, 0.87],
        [84, 0.55],
        [157, 1.14],
        [180, 0.71],
        [214, 0.49],
        [264, 0.57],
        [383, 0.42],
        [421, 0.33],
        [572, 0.56],
        [601, 0.69],
        [627, 0.57],
        [697, 1.3],
        [719, 0.79],
        [772, 1.45],
      ].map(([x, k], i) => (
        <Tree key={x} x={x} y={179} k={k} ink={i % 4} />
      ))}
      <path d="M0 173H780V207H0Z" fill="#555d42" />
      <g fill="#f7d677">
        {Array.from({ length: 42 }, (_, i) => (
          <circle key={i} cx={i * 19} cy={174 + (i % 7)} r={(i % 3) + 1} />
        ))}
      </g>
      <path d="M0 183H780V194H0Z" fill="#e8d6af" />
      <path
        d="M0 190H780"
        stroke="#303e3b"
        strokeWidth="7"
        strokeDasharray="19 19"
      />
      <path d="M0 194H780V260H0Z" fill="#426069" />
      <path d="M0 202H780M0 246H780" stroke="#ece5b4" strokeWidth="2" />
      <path
        d="M0 232H780"
        stroke="#e7dac6"
        strokeWidth="4"
        strokeDasharray="32 23"
      />
      <path d="M0 256H780" stroke="#253a3a" strokeWidth="11" />
      <path
        d="M0 256H780"
        stroke="#eee5c5"
        strokeWidth="9"
        strokeDasharray="37 37"
      />
      <g transform="translate(529 136)">
        <path d="M0 0v51" stroke="#f1deab" strokeWidth="5" />
        <circle r="16" fill="#f9efc3" stroke="#c33d29" strokeWidth="4" />
        <path d="M-3 -9V8H5" stroke="#c33d29" strokeWidth="4" fill="none" />
      </g>
      <g
        className="journey-car"
        style={{ transform: `translate(${x}px,199px)` }}
      >
        {scooter ? <Scooter /> : <LearnerCar />}
      </g>
      <path d="M0 0H780V260H0Z" fill={`url(#${id}paper)`} />
    </svg>
  );
}
