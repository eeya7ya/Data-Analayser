"use client";

import { useId, type CSSProperties } from "react";
import { Layers, LayoutDashboard, Sparkles, type LucideIcon } from "@/lib/icons";
import { IconTile } from "@/components/dashboard/kit";

/** The three beats, in order; each is lit while its part of the loop plays. */
const STEPS: Array<{ icon: LucideIcon; tone: "red" | "dark"; title: string; caption: string; detail: string }> = [
  { icon: Sparkles, tone: "red", title: "New look", caption: "Logo colours", detail: "Logo colours on every page" },
  { icon: LayoutDashboard, tone: "dark", title: "Your dashboard", caption: "Live numbers", detail: "Live numbers and charts" },
  { icon: Layers, tone: "dark", title: "Smooth & clear", caption: "Tabs, menus, loading", detail: "Tabs, menus and loading" },
];

/** Confetti bits that burst from the double-T when the new look lands. */
const CONFETTI: Array<{ x: number; y: number; dx: number; dy: number; c: string; r?: number }> = [
  { x: 276, y: 42, dx: -26, dy: -14, c: "#E2231A" },
  { x: 276, y: 42, dx: -14, dy: -22, c: "#2B2B2B" },
  { x: 276, y: 42, dx: 4, dy: -24, c: "#E2231A", r: 1.6 },
  { x: 276, y: 42, dx: 20, dy: -18, c: "#9A9AA0" },
  { x: 276, y: 42, dx: 30, dy: -4, c: "#E2231A" },
  { x: 276, y: 42, dx: 24, dy: 14, c: "#2B2B2B", r: 1.6 },
  { x: 276, y: 42, dx: -30, dy: 6, c: "#9A9AA0", r: 1.6 },
  { x: 276, y: 42, dx: -20, dy: 18, c: "#E2231A" },
];

/** Chart bars (heights from the baseline at y 150). */
const BARS = [10, 16, 12, 20, 17, 25];

/**
 * Animated concept art for the v2.0 release ("New year, new interface"). One
 * looping 12 s story in three beats, synced with the cards below:
 *
 *   1. New look — a red sweep wipes the old grey-and-teal screen away and the
 *      new charcoal-and-red dashboard appears; confetti bursts from the logo.
 *   2. Your dashboard — the key numbers fill in, the bars grow and the trend
 *      line draws itself.
 *   3. Smooth & clear — the pointer picks tabs and the highlight glides after
 *      it; short notification briefs slide in.
 *
 * Pure SVG + CSS keyframes (the `.ny-*` rules in globals.css), like the v1.81
 * and v1.82 showcases; a still frame is shown when the user prefers reduced
 * motion.
 *
 * `bare` drops the grey dotted frame and the three cards: the What's-new popup
 * sets the art straight on its dashboard-style stage and lists the beats
 * beside it with <NewInterfaceSteps/>.
 */
export default function NewInterfaceShowcase({ bare = false }: { bare?: boolean }) {
  // Unique per instance: the popup and the Updates feed can both be mounted.
  const id = useId().replace(/:/g, "");
  const shadow = `${id}-shadow`;
  const dots = `${id}-dots`;
  const wipe = `${id}-wipe`;
  const dark = `${id}-dark`;
  const tile = `${id}-tile`;
  const area = `${id}-area`;

  const linePts = BARS.map((h, i) => `${33 + i * 28},${150 - h - 7}`);

  return (
    <div className="ny-anim">
      <div className={bare ? "" : "overflow-hidden rounded-2xl border border-black/[0.06] bg-[#F7F7F7]"}>
        <svg
          viewBox="0 0 360 200"
          className="block h-auto w-full"
          role="img"
          aria-label="A red sweep replaces the old grey screen with the new charcoal and red dashboard; the numbers and chart fill in, then the tab highlight glides and short notifications slide in"
        >
          <defs>
            <filter id={shadow} x="-20%" y="-20%" width="140%" height="150%">
              <feDropShadow dx="0" dy="8" stdDeviation="9" floodColor="#000" floodOpacity="0.12" />
            </filter>
            <pattern id={dots} width="14" height="14" patternUnits="userSpaceOnUse">
              <circle cx="1.5" cy="1.5" r="1" fill="#E4E4E4" />
            </pattern>
            <linearGradient id={dark} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#3C3C3E" />
              <stop offset="1" stopColor="#161616" />
            </linearGradient>
            <linearGradient id={tile} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#3C3C3C" />
              <stop offset="1" stopColor="#181818" />
            </linearGradient>
            <linearGradient id={area} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#E2231A" stopOpacity="0.18" />
              <stop offset="1" stopColor="#E2231A" stopOpacity="0" />
            </linearGradient>
            <clipPath id={wipe}>
              <rect className="ny-wipe" x="10" y="24" width="296" height="138" />
            </clipPath>
          </defs>

          {/* Backdrop (the popup's stage brings its own) */}
          {!bare && (
            <>
              <rect width="360" height="200" fill={`url(#${dots})`} />
              <circle cx="30" cy="20" r="80" fill="#E2231A" opacity="0.06" />
              <circle cx="340" cy="190" r="90" fill="#2B2B2B" opacity="0.05" />
            </>
          )}

          {/* The app window */}
          <g transform="translate(22 14)">
            <rect width="316" height="170" rx="14" fill="#fff" stroke="#ECECEC" filter={`url(#${shadow})`} />
            <image href="/logo.png" x="10" y="6" width="34" height="8.4" />
            <circle cx="282" cy="10" r="4" fill="#F2F2F2" />
            <circle cx="296" cy="10" r="4" fill="#2B2B2B" />
            <circle cx="285" cy="7.5" r="1.6" fill="#E2231A" className="ny-ping" />
            <path d="M0 20.5H316" stroke="#F0F0F0" />

            {/* Old screen: grey boxes and a teal header */}
            <g className="ny-old">
              <rect x="10" y="26" width="296" height="32" rx="3" fill="#0D9488" />
              <rect x="20" y="36" width="70" height="5" rx="1" fill="#fff" opacity="0.75" />
              <rect x="20" y="46" width="44" height="3.5" rx="1" fill="#fff" opacity="0.45" />
              {[10, 112, 214].map((x, i) => (
                <g key={x}>
                  <rect x={x} y="64" width="92" height="34" rx="2" fill="#F1F5F9" stroke="#CBD5E1" />
                  <rect x={x + 8} y="74" width="14" height="14" rx="2" fill={["#22D3EE", "#818CF8", "#FBBF24"][i]} />
                  <rect x={x + 28} y="75" width="40" height="3.5" rx="1" fill="#94A3B8" />
                  <rect x={x + 28} y="82" width="28" height="5" rx="1" fill="#475569" />
                </g>
              ))}
              <rect x="10" y="104" width="296" height="52" rx="2" fill="#fff" stroke="#CBD5E1" />
              {[114, 126, 138].map((y) => (
                <g key={y}>
                  <rect x="18" y={y} width="120" height="3.5" rx="1" fill="#CBD5E1" />
                  <rect x="230" y={y} width="66" height="3.5" rx="1" fill="#E2E8F0" />
                  <path d={`M10 ${y + 7.5}H306`} stroke="#E2E8F0" />
                </g>
              ))}
            </g>

            {/* New screen, revealed by the sweep */}
            <g className="ny-new" clipPath={`url(#${wipe})`}>
              <rect x="10" y="24" width="296" height="138" fill="#fff" />

              {/* Dark welcome banner with the double-T and a 2.0 badge */}
              <rect x="10" y="26" width="296" height="34" rx="10" fill={`url(#${dark})`} />
              <path d="M210 60L232 26H246L224 60Z" fill="#fff" opacity="0.035" />
              <path d="M228 60L250 26H258L236 60Z" fill="#fff" opacity="0.03" />
              <rect x="22" y="35" width="64" height="5.5" rx="2.75" fill="#fff" />
              <rect x="22" y="45" width="92" height="3.5" rx="1.75" fill="#fff" opacity="0.4" />
              <g transform="translate(222 37)">
                <rect width="26" height="11" rx="5.5" fill="#E2231A" />
                <text x="13" y="7.9" textAnchor="middle" fontSize="7" fontWeight="800" fill="#fff">
                  2.0
                </text>
              </g>
              <g className="ny-tt">
                <path d="M266 34H276L270 50H260Z" fill="#E2231A" />
                <path d="M279 34H289L283 50H273Z" fill="#E2231A" opacity="0.7" />
              </g>
              {CONFETTI.map((c, i) => (
                <rect
                  key={i}
                  className="ny-cf"
                  x={c.x - (c.r ?? 2)}
                  y={c.y - (c.r ?? 2)}
                  width={(c.r ?? 2) * 2}
                  height={(c.r ?? 2) * 2.6}
                  rx="0.6"
                  fill={c.c}
                  style={{ "--dx": `${c.dx}px`, "--dy": `${c.dy}px` } as CSSProperties}
                />
              ))}

              {/* Key numbers */}
              {[
                { x: 10, w: 40, red: false },
                { x: 112, w: 32, red: false },
                { x: 214, w: 46, red: true },
              ].map((k, i) => (
                <g key={k.x}>
                  <rect x={k.x} y="66" width="92" height="34" rx="10" fill="#fff" stroke="#EEEEEE" />
                  <rect x={k.x + 8} y="76" width="14" height="14" rx="4" fill={i === 2 ? "#E2231A" : `url(#${tile})`} />
                  <rect x={k.x + 12} y="81" width="6" height="4" rx="1" fill="#fff" opacity="0.9" />
                  <rect x={k.x + 28} y="76" width="34" height="3.5" rx="1.75" fill="#D9D9D9" />
                  <rect
                    className={`ny-k${i + 1}`}
                    x={k.x + 28}
                    y="83"
                    width={k.w}
                    height="6.5"
                    rx="3.25"
                    fill={k.red ? "#E2231A" : "#2B2B2B"}
                  />
                </g>
              ))}

              {/* Chart card */}
              <rect x="10" y="106" width="196" height="52" rx="10" fill="#fff" stroke="#EEEEEE" />
              <rect x="20" y="113" width="40" height="3.5" rx="1.75" fill="#D9D9D9" />
              <circle cx="190" cy="114.8" r="2" fill="#E2231A" />
              {[128, 139, 150].map((y) => (
                <path key={y} d={`M20 ${y}H196`} stroke={y === 150 ? "#E2E2E2" : "#F3F3F3"} />
              ))}
              {BARS.map((h, i) => (
                <rect
                  key={i}
                  className={`ny-b ny-b${i + 1}`}
                  x={28 + i * 28}
                  y={150 - h}
                  width="10"
                  height={h}
                  rx="2.5"
                  fill="#2B2B2B"
                  opacity={i === BARS.length - 1 ? 1 : 0.88}
                />
              ))}
              <path
                className="ny-area"
                d={`M${linePts.join("L")}L173 150L33 150Z`}
                fill={`url(#${area})`}
              />
              <path
                className="ny-line"
                d={`M${linePts.join("L")}`}
                pathLength={1}
                fill="none"
                stroke="#E2231A"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle className="ny-dot" cx="173" cy={150 - BARS[5] - 7} r="3" fill="#fff" stroke="#E2231A" strokeWidth="1.6" />

              {/* Tabs + notification briefs */}
              <rect x="214" y="106" width="92" height="52" rx="10" fill="#fff" stroke="#EEEEEE" />
              <rect x="221" y="113" width="78" height="12" rx="6" fill="#F2F2F2" />
              <rect className="ny-glide" x="222" y="114" width="25" height="10" rx="5" fill="#2B2B2B" />
              {[234.5, 260.5, 286.5].map((cx) => (
                <rect key={cx} x={cx - 6} y="117.8" width="12" height="2.4" rx="1.2" fill="#B5B5B5" />
              ))}
              {[133, 145].map((y, i) => (
                <g key={y} className={`ny-n${i + 1}`}>
                  <circle cx="224" cy={y + 1.5} r="2" fill="#E2231A" />
                  <rect x="230" y={y} width={i ? 40 : 54} height="3" rx="1.5" fill="#CFCFCF" />
                  <rect x="230" y={y + 5} width={i ? 30 : 38} height="2.4" rx="1.2" fill="#E6E6E6" />
                </g>
              ))}

              {/* Pointer that picks the tabs */}
              <g className="ny-cursor">
                <path
                  d="M260 121L260 133L263.2 130.2L265.6 135.4L267.6 134.5L265.2 129.4L269.4 129Z"
                  fill="#2B2B2B"
                  stroke="#fff"
                  strokeWidth="1"
                  strokeLinejoin="round"
                />
              </g>
            </g>

            {/* The red sweep */}
            <rect className="ny-sweep" x="9" y="24" width="3" height="138" rx="1.5" fill="#E2231A" />
          </g>
        </svg>
      </div>

      {!bare && (
        <div className="mt-3 grid grid-cols-3 gap-2">
          {STEPS.map((st, i) => (
            <Concept key={st.title} className={`ny-card-${i + 1}`} tone={st.tone} icon={st.icon} title={st.title} caption={st.caption} />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * The beats as one list card for the What's-new popup, lit one by one in time
 * with the art (same 12 s clock: both mount together).
 */
export function NewInterfaceSteps() {
  return (
    <ol className="ny-anim overflow-hidden rounded-[20px] bg-white shadow-mt-card ring-1 ring-black/[0.06]">
      {STEPS.map((st, i) => (
        <li
          key={st.title}
          className={`ny-card ny-card-${i + 1} relative flex items-center gap-3 border-b border-black/[0.06] px-4 py-3 last:border-b-0`}
        >
          <IconTile icon={st.icon} tone={st.tone} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold leading-tight text-magic-charcoal">{st.title}</p>
            <p className="mt-0.5 text-xs text-magic-graphite">{st.detail}</p>
          </div>
          <span className="text-[11px] font-bold tabular-nums text-magic-graphite/60">0{i + 1}</span>
          <span className="ny-bar absolute inset-x-0 bottom-0 h-0.5 origin-left bg-magic-red" />
        </li>
      ))}
    </ol>
  );
}

/** One of the three captions under the animation; lit while its beat plays. */
function Concept({
  className,
  tone,
  icon,
  title,
  caption,
}: {
  className: string;
  tone: "red" | "dark";
  icon: LucideIcon;
  title: string;
  caption: string;
}) {
  return (
    <div
      className={`ny-card ${className} relative overflow-hidden rounded-2xl border border-black/[0.06] bg-white px-2.5 pb-2.5 pt-2.5`}
    >
      <IconTile icon={icon} tone={tone} size="sm" />
      <div className="mt-1.5 text-[13px] font-bold leading-tight text-magic-charcoal">{title}</div>
      <div className="mt-0.5 text-[11px] leading-tight text-magic-graphite">{caption}</div>
      <span className="ny-bar absolute inset-x-0 bottom-0 h-0.5 origin-left bg-magic-red" />
    </div>
  );
}
