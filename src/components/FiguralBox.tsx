import type { FiguralShape, FiguralShapeKind } from "@/lib/figural";
import { labelGambar } from "@/lib/figural";

type Titik = Array<[number, number]>;

/** Posisi titik per bentuk (viewBox 0..100), selalu di dalam bidang bangun. */
const TITIK: Record<FiguralShapeKind, Record<number, Titik>> = {
  square: {
    1: [[50, 50]],
    2: [
      [36, 50],
      [64, 50],
    ],
    3: [
      [50, 32],
      [34, 66],
      [66, 66],
    ],
    4: [
      [36, 36],
      [64, 36],
      [36, 64],
      [64, 64],
    ],
    5: [
      [36, 36],
      [64, 36],
      [50, 50],
      [36, 64],
      [64, 64],
    ],
    6: [
      [34, 36],
      [50, 36],
      [66, 36],
      [34, 64],
      [50, 64],
      [66, 64],
    ],
  },
  triangle: {
    1: [[50, 58]],
    2: [
      [40, 62],
      [60, 62],
    ],
    3: [
      [50, 38],
      [34, 66],
      [66, 66],
    ],
    4: [
      [50, 34],
      [34, 62],
      [66, 62],
      [50, 72],
    ],
    5: [
      [50, 28],
      [32, 48],
      [68, 48],
      [38, 68],
      [62, 68],
    ],
    6: [
      [50, 28],
      [35, 48],
      [65, 48],
      [28, 66],
      [50, 66],
      [72, 66],
    ],
  },
  pentagon: {
    1: [[50, 52]],
    2: [
      [40, 54],
      [60, 54],
    ],
    3: [
      [50, 34],
      [38, 64],
      [62, 64],
    ],
    4: [
      [38, 42],
      [62, 42],
      [36, 64],
      [64, 64],
    ],
    5: [
      [50, 30],
      [30, 44],
      [70, 44],
      [38, 68],
      [62, 68],
    ],
    6: [
      [50, 28],
      [32, 42],
      [68, 42],
      [32, 64],
      [50, 64],
      [68, 64],
    ],
  },
  hexagon: {
    1: [[50, 50]],
    2: [
      [36, 50],
      [64, 50],
    ],
    3: [
      [50, 34],
      [36, 62],
      [64, 62],
    ],
    4: [
      [35, 38],
      [65, 38],
      [35, 62],
      [65, 62],
    ],
    5: [
      [35, 38],
      [65, 38],
      [50, 50],
      [35, 62],
      [65, 62],
    ],
    6: [
      [34, 36],
      [50, 36],
      [66, 36],
      [34, 64],
      [50, 64],
      [66, 64],
    ],
  },
  circle: {
    1: [[50, 50]],
    2: [
      [38, 50],
      [62, 50],
    ],
    3: [
      [50, 36],
      [36, 62],
      [64, 62],
    ],
    4: [
      [38, 38],
      [62, 38],
      [38, 62],
      [62, 62],
    ],
    5: [
      [38, 38],
      [62, 38],
      [50, 50],
      [38, 62],
      [62, 62],
    ],
    6: [
      [34, 38],
      [50, 38],
      [66, 38],
      [34, 62],
      [50, 62],
      [66, 62],
    ],
  },
  flag: {
    1: [[62, 29]],
    2: [
      [51, 29],
      [73, 29],
    ],
    3: [
      [47, 28],
      [62, 21],
      [62, 37],
    ],
    4: [
      [47, 22],
      [77, 22],
      [47, 36],
      [77, 36],
    ],
    5: [
      [47, 22],
      [77, 22],
      [62, 29],
      [47, 36],
      [77, 36],
    ],
    6: [
      [45, 22],
      [62, 22],
      [79, 22],
      [45, 36],
      [62, 36],
      [79, 36],
    ],
  },
};

function hash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/** Satu kotak figural SVG, render bentuk geometris dengan arsiran, titik, rotasi, flip. */
export function FiguralBox({
  shape,
  size = 96,
  className = "",
}: {
  shape: FiguralShape;
  size?: number;
  className?: string;
}) {
  const patternId = `hatch-${hash(JSON.stringify(shape))}`;
  const isi =
    shape.fill === "solid"
      ? "var(--ink-soft)"
      : shape.fill === "striped"
        ? `url(#${patternId})`
        : "none";
  const jumlahTitik = Math.max(0, Math.min(6, Math.round(shape.dots ?? 0)));
  const titik = TITIK[shape.shape]?.[jumlahTitik] ?? [];
  const transform = [
    shape.flipX ? "translate(100 0) scale(-1 1)" : "",
    shape.rotation ? `rotate(${shape.rotation} 50 50)` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <svg
      className={`figural-box ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={labelGambar(shape)}
    >
      <title>{labelGambar(shape)}</title>
      <defs>
        <pattern
          id={patternId}
          width="12"
          height="12"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line x1="0" y1="0" x2="0" y2="12" stroke="var(--ink-soft)" strokeWidth="2.5" />
        </pattern>
      </defs>
      <g transform={transform || undefined}>
        {shape.shape === "triangle" && (
          <polygon
            points="50,12 88,82 12,82"
            fill={isi}
            stroke="var(--ink-soft)"
            strokeWidth="4"
            strokeLinejoin="round"
          />
        )}
        {shape.shape === "square" && (
          <rect
            x="16"
            y="16"
            width="68"
            height="68"
            rx="6"
            fill={isi}
            stroke="var(--ink-soft)"
            strokeWidth="4"
            strokeLinejoin="round"
          />
        )}
        {shape.shape === "pentagon" && (
          <polygon
            points="50,8 90,37 75,85 25,85 10,37"
            fill={isi}
            stroke="var(--ink-soft)"
            strokeWidth="4"
            strokeLinejoin="round"
          />
        )}
        {shape.shape === "hexagon" && (
          <polygon
            points="50,6 88,28 88,72 50,94 12,72 12,28"
            fill={isi}
            stroke="var(--ink-soft)"
            strokeWidth="4"
            strokeLinejoin="round"
          />
        )}
        {shape.shape === "circle" && (
          <circle cx="50" cy="50" r="36" fill={isi} stroke="var(--ink-soft)" strokeWidth="4" />
        )}
        {shape.shape === "flag" && (
          <>
            <line
              x1="40"
              y1="10"
              x2="40"
              y2="90"
              stroke="var(--ink-soft)"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M40 12 L88 24 L40 38 Z"
              fill={isi}
              stroke="var(--ink-soft)"
              strokeWidth="4"
              strokeLinejoin="round"
            />
          </>
        )}
        {titik.map(([cx, cy], i) => (
          <g key={i}>
            <circle cx={cx} cy={cy} r="12" fill="var(--surface)" opacity="0.95" />
            <circle
              cx={cx}
              cy={cy}
              r="6.5"
              fill="var(--ink)"
              stroke="var(--surface)"
              strokeWidth="2.5"
            />
          </g>
        ))}
      </g>
    </svg>
  );
}
