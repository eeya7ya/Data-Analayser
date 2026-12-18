"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { ArrowRight, type LucideIcon } from "@/lib/icons";
import HelpTip from "@/components/HelpTip";
import BrandMark, { BRAND_MARK_PATHS, BRAND_MARK_VIEWBOX } from "@/components/BrandMark";

/**
 * Shared building blocks for every dashboard (sales / presales, admin,
 * execution, storage), styled after the logo: brand red + the logo's
 * graphite on a mix of dark (welcome banner, highlight cards) and light
 * (number + chart cards) surfaces. The logo's double-T is the one piece of
 * artwork: drawn large with a red gradient and glow on the dark banner, over
 * fine lines that lean at the T's own 18° slant.
 *
 * Colour rule for data: red is always the headline series (won, approved,
 * the primary trend), graphite the second, silver the third.
 */

export const BRAND = {
  red: "#E2231A",
  crimson: "#B8140D",
  redSoft: "#FDECEB",
  graphite: "#606060",
  charcoal: "#2B2B2B",
  ink: "#161616",
  silver: "#C4C4C4",
  mist: "#F4F4F5",
  line: "#ECECEE",
  axis: "#8A8A8A",
} as const;

/** Series colours in priority order: red, graphite, silver, then tints. */
export const SERIES = [
  BRAND.red,
  BRAND.graphite,
  BRAND.silver,
  "#F08A84",
  BRAND.charcoal,
  "#E3E3E5",
];

/* ── Motif ─────────────────────────────────────────────────────────────── */

/** The two slanted bars of the logo's "TT", as a small tick before labels. */
export function BrandTick({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden className={`inline-flex items-start gap-[3px] ${className}`}>
      <span className="h-3.5 w-[5px] -skew-x-[18deg] rounded-[1.5px] bg-magic-red" />
      <span className="mt-[3px] h-3.5 w-[5px] -skew-x-[18deg] rounded-[1.5px] bg-magic-red/50" />
    </span>
  );
}

/**
 * The double-T as artwork: gradient fill, soft glow, and a thin outline echo
 * set slightly up-right of it for depth.
 */
export function BrandMarkArt({
  className = "",
  tone = "red",
}: {
  className?: string;
  /** "red" on dark backgrounds; "white" as a soft watermark on red. */
  tone?: "red" | "white";
}) {
  const id = useId().replace(/:/g, "");
  const top = tone === "red" ? "#FF5A4F" : "rgba(255,255,255,0.34)";
  const bottom = tone === "red" ? "#B8140D" : "rgba(255,255,255,0.04)";
  return (
    <div aria-hidden className={`pointer-events-none ${className}`}>
      <svg
        viewBox={BRAND_MARK_VIEWBOX}
        className="absolute inset-0 h-full w-full translate-x-[7%] -translate-y-[5%]"
        fill="none"
        stroke={tone === "red" ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.22)"}
      >
        <path d={BRAND_MARK_PATHS[0]} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        <path d={BRAND_MARK_PATHS[1]} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
      </svg>
      <svg
        viewBox={BRAND_MARK_VIEWBOX}
        className="absolute inset-0 h-full w-full"
        style={
          tone === "red"
            ? { filter: "drop-shadow(0 18px 40px rgba(226,35,26,0.45))" }
            : undefined
        }
      >
        <defs>
          <linearGradient id={`g${id}`} x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={top} />
            <stop offset="100%" stopColor={bottom} />
          </linearGradient>
        </defs>
        <path d={BRAND_MARK_PATHS[0]} fill={`url(#g${id})`} />
        <path d={BRAND_MARK_PATHS[1]} fill={`url(#g${id})`} />
      </svg>
    </div>
  );
}

/**
 * A modern app-style icon tile: a rounded square with a soft top highlight
 * and a solid (filled) icon.
 *   dark  → graphite tile, white icon (default on light cards)
 *   red   → brand-red tile, white icon (headline cards)
 *   white → white tile, red icon (on the red featured card)
 *   glass → frosted tile, white icon (on dark cards)
 */
export function IconTile({
  icon: Icon,
  tone = "dark",
  size = "md",
  className = "",
}: {
  icon: LucideIcon;
  tone?: "dark" | "red" | "white" | "glass";
  size?: "sm" | "md";
  className?: string;
}) {
  const tile = {
    dark: "bg-gradient-to-b from-[#3C3C3C] to-[#181818] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_6px_14px_-6px_rgba(0,0,0,0.45)]",
    red: "bg-gradient-to-b from-[#F2483F] to-[#B8140D] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_8px_18px_-8px_rgba(226,35,26,0.75)]",
    white: "bg-white text-magic-red shadow-[0_6px_16px_-6px_rgba(0,0,0,0.35)]",
    glass:
      "bg-white/[0.08] text-white ring-1 ring-inset ring-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.10)]",
  }[tone];
  const dims = size === "sm" ? "h-8 w-8 rounded-[10px]" : "h-10 w-10 rounded-xl";
  const icon = size === "sm" ? "h-4 w-4" : "h-[19px] w-[19px]";
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${dims} ${tile} ${className}`}
    >
      <Icon className={icon} weight="fill" />
    </span>
  );
}

/* ── Welcome banner + section label ───────────────────────────────────── */

/**
 * The dark welcome banner: greeting on the left, the double-T artwork on the
 * right over slanted "speed lines", with a red glow rising from the corner.
 */
export function DashHeader({
  name,
  subtitle,
  right,
}: {
  name: string;
  subtitle: string;
  right?: React.ReactNode;
}) {
  // Today's date in the viewer's own time zone. Set after mount so the
  // server render (UTC) and the first client render always match.
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => {
    setToday(
      new Date().toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    );
  }, []);
  return (
    <section className="mt-hero relative isolate overflow-hidden rounded-[28px] px-6 py-7 text-white shadow-[0_24px_60px_-30px_rgba(0,0,0,0.55)] sm:px-9 sm:py-9">
      <div aria-hidden className="mt-hero-lines absolute inset-0 -z-10" />
      {/* A large, faint outline of the double-T behind, for depth… */}
      <svg
        aria-hidden
        viewBox={BRAND_MARK_VIEWBOX}
        fill="none"
        stroke="currentColor"
        className="absolute -top-28 right-[-2%] -z-10 hidden h-[420px] w-[341px] text-white/[0.06] md:block"
      >
        <path d={BRAND_MARK_PATHS[0]} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        <path d={BRAND_MARK_PATHS[1]} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
      </svg>
      {/* …and the complete mark itself, in a red gradient with a glow. */}
      <BrandMarkArt className="absolute right-[7%] top-1/2 -z-10 hidden h-[150px] w-[122px] -translate-y-1/2 sm:block lg:right-[10%]" />
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0 max-w-2xl">
          <p className="flex h-4 items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/55">
            <BrandTick />
            <span className={`transition-opacity duration-300 ${today ? "opacity-100" : "opacity-0"}`}>
              {today ?? "Today"}
            </span>
          </p>
          <h1 className="mt-3 text-[28px] font-bold leading-tight tracking-tight sm:text-[32px]">
            Welcome back,{" "}
            <span className="bg-gradient-to-r from-[#FF6A60] to-magic-red bg-clip-text text-transparent">
              {name}
            </span>
          </h1>
          <p className="mt-2 text-sm text-white/60">{subtitle}</p>
        </div>
        {right}
      </div>
    </section>
  );
}

export function SectionLabel({
  children,
  helpId,
}: {
  children: React.ReactNode;
  helpId?: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-magic-graphite">
        {children}
      </h2>
      {helpId && <HelpTip id={helpId} />}
      <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-magic-line to-transparent" />
    </div>
  );
}

/* ── KPI tile ─────────────────────────────────────────────────────────── */

/**
 * One headline number. `featured` paints the tile in the brand red gradient
 * with the double-T watermark: use it for the single most important number
 * on the board. `progress` (0-100) adds a thin bar under the value.
 */
export function KpiCard({
  label,
  value,
  icon,
  featured = false,
  hint,
  progress,
  href,
}: {
  label: string;
  value: number | string;
  icon: LucideIcon;
  featured?: boolean;
  /** Small context line under the value, e.g. "1 won · 0 lost". */
  hint?: string;
  /** 0-100: draws a progress bar (e.g. win rate). */
  progress?: number | null;
  href?: string;
}) {
  const shell = featured
    ? "mt-featured border-transparent text-white shadow-mt-red"
    : "border-magic-line bg-white text-magic-charcoal shadow-mt-card hover:shadow-mt-card-hover";
  const sub = featured ? "text-white/75" : "text-magic-graphite";
  const inner = (
    <>
      {featured && (
        <>
          <div aria-hidden className="mt-hero-lines absolute inset-0 opacity-70" />
          <BrandMarkArt tone="white" className="absolute -bottom-10 -right-2 h-36 w-[118px]" />
        </>
      )}
      <div className="relative flex items-center justify-between">
        <IconTile icon={icon} tone={featured ? "white" : "dark"} />
        {href && (
          <ArrowRight
            weight="bold"
            className={`h-4 w-4 -rotate-45 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 ${sub}`}
          />
        )}
      </div>
      <p className={`relative mt-5 text-[13px] font-medium ${sub}`}>{label}</p>
      <p className="relative mt-1.5 text-[32px] font-bold leading-none tracking-tight tabular-nums">
        {value}
      </p>
      {(typeof progress === "number" || hint) && (
        <div className="relative mt-3 flex items-center gap-2">
          {typeof progress === "number" && (
            <div
              className={`h-1.5 flex-1 overflow-hidden rounded-full ${featured ? "bg-white/20" : "bg-magic-mist"}`}
            >
              <div
                className={`mt-bar-in h-full rounded-full ${featured ? "bg-white" : "bg-gradient-to-r from-[#FF5A4F] to-magic-red"}`}
                style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
              />
            </div>
          )}
          {hint && <span className={`shrink-0 text-[11px] font-medium ${sub}`}>{hint}</span>}
        </div>
      )}
    </>
  );
  const cls = `group relative block overflow-hidden rounded-[22px] border p-5 transition-all duration-200 hover:-translate-y-0.5 ${shell}`;
  return href ? (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

/* ── Card frame ───────────────────────────────────────────────────────── */

/**
 * The shared card: icon tile + title/subtitle, optional right-hand control.
 * `dark` gives the charcoal highlight card that pairs with the banner.
 */
export function DashCard({
  title,
  subtitle,
  icon,
  iconTone = "dark",
  dark = false,
  right,
  helpId,
  className = "",
  children,
}: {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  iconTone?: "dark" | "red";
  dark?: boolean;
  right?: React.ReactNode;
  helpId?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`relative isolate min-w-0 overflow-hidden rounded-[22px] border p-5 ${
        dark
          ? "mt-dark-card border-white/[0.06] text-white shadow-[0_24px_60px_-30px_rgba(0,0,0,0.6)]"
          : "border-magic-line bg-white shadow-mt-card"
      } ${className}`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {icon && (
            <IconTile icon={icon} tone={dark ? (iconTone === "red" ? "red" : "glass") : iconTone} />
          )}
          <div className="min-w-0">
            <h3
              className={`flex items-center gap-1.5 text-[15px] font-semibold ${dark ? "text-white" : "text-magic-charcoal"}`}
            >
              <span className="truncate">{title}</span>
              {helpId && (
                <HelpTip
                  id={helpId}
                  className={
                    dark
                      ? "!border-white/15 !bg-white/[0.08] !text-white/60 hover:!text-white"
                      : undefined
                  }
                />
              )}
            </h3>
            {subtitle && (
              <p className={`truncate text-xs ${dark ? "text-white/55" : "text-magic-graphite"}`}>
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

/* ── Controls + small data pieces ─────────────────────────────────────── */

/** Segmented control: the active option is a dark pill (matches the banner). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="inline-flex items-center rounded-xl bg-magic-mist p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            aria-pressed={active}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
              active
                ? "bg-magic-charcoal text-white shadow-[0_4px_10px_-4px_rgba(0,0,0,0.45)]"
                : "text-magic-graphite hover:text-magic-charcoal"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Coloured dot, used in legends and stat tiles. */
export function Dot({ color }: { color: string }) {
  return (
    <span
      aria-hidden
      className="inline-block h-2 w-2 shrink-0 rounded-full"
      style={{ backgroundColor: color }}
    />
  );
}

/** A horizontal bar with label + "count · %" (approval funnel and similar). */
export function MeterBar({
  label,
  value,
  total,
  color,
}: {
  label: string;
  value: number;
  total: number;
  color: string;
}) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="flex items-center gap-2 font-semibold text-magic-charcoal">
          <Dot color={color} />
          {label}
        </span>
        <span className="tabular-nums text-magic-graphite">
          <span className="font-semibold text-magic-charcoal">{value}</span> · {pct}%
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-magic-mist">
        <div
          className="mt-bar-in h-full rounded-full"
          style={{
            width: `${Math.max(pct, value > 0 ? 4 : 0)}%`,
            backgroundColor: color,
          }}
        />
      </div>
    </div>
  );
}

/**
 * A donut drawn as plain SVG arcs with rounded ends and small gaps, so it
 * matches the soft cards (and needs no chart library). With no data it
 * shows an empty track; `children` render in the centre.
 */
export function DonutRing({
  segments,
  size = 168,
  thickness = 16,
  track = BRAND.mist,
  glow = false,
  children,
}: {
  segments: Array<{ value: number; color: string; name?: string }>;
  size?: number;
  thickness?: number;
  track?: string;
  /** Soft red glow on the red segment (for the dark card). */
  glow?: boolean;
  children?: React.ReactNode;
}) {
  const glowId = `mt-glow-${useId().replace(/:/g, "")}`;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const live = segments.filter((s) => s.value > 0);
  const total = live.reduce((s, x) => s + x.value, 0);
  // Gap between segments, in px of arc. The round caps add thickness/2 on
  // each end, so the visible gap is gap - thickness.
  const gap = live.length > 1 ? thickness + 6 : 0;
  let offset = 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90 overflow-visible"
      >
        {glow && (
          <defs>
            <filter id={glowId} x="-50%" y="-50%" width="200%" height="200%">
              <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor={BRAND.red} floodOpacity="0.6" />
            </filter>
          </defs>
        )}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={track}
          strokeWidth={thickness}
        />
        {total > 0 &&
          live.map((s, i) => {
            const len = (s.value / total) * c;
            const dash = Math.max(len - gap, 0.001);
            const el = (
              <circle
                key={s.name ?? i}
                className="mt-ring-seg"
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth={thickness}
                strokeLinecap={live.length > 1 ? "round" : "butt"}
                strokeDasharray={`${dash} ${c}`}
                strokeDashoffset={-(offset + gap / 2)}
                filter={glow && s.color === BRAND.red ? `url(#${glowId})` : undefined}
                style={{ ["--mt-c" as string]: `${c}` } as React.CSSProperties}
              >
                {s.name && <title>{`${s.name}: ${s.value}`}</title>}
              </circle>
            );
            offset += len;
            return el;
          })}
      </svg>
      {children && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          {children}
        </div>
      )}
    </div>
  );
}

/** Soft empty state for a chart area. */
export function EmptyState({
  label,
  className = "h-52",
}: {
  label: string;
  className?: string;
}) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 text-center ${className}`}>
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-magic-mist">
        <BrandMark className="h-6 text-magic-silver" />
      </span>
      <p className="text-xs font-medium text-magic-graphite">{label}</p>
    </div>
  );
}

/** Recharts tooltip in the banner style (pass as `content={<ChartTooltip />}`). */
export function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{
    name?: string | number;
    value?: number | string;
    color?: string;
    payload?: { fill?: string };
  }>;
  label?: string | number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl bg-[#161616] px-3 py-2 text-white shadow-[0_12px_30px_-12px_rgba(0,0,0,0.6)]">
      {label !== undefined && label !== "" && (
        <p className="mb-0.5 text-[11px] font-medium text-white/55">{label}</p>
      )}
      {payload.map((p, i) => (
        <p key={i} className="flex items-center gap-2 text-[13px] font-semibold">
          <Dot color={p.color || p.payload?.fill || BRAND.red} />
          <span className="font-medium text-white/70">{p.name}</span>
          <span className="tabular-nums">{p.value}</span>
        </p>
      ))}
    </div>
  );
}

/** Shared axis / grid styling for recharts. */
export const AXIS_TICK = { fontSize: 11, fill: BRAND.axis } as const;
export const GRID_STROKE = "#EEEEF0";
