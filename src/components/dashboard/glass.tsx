"use client";

/**
 * Glass dashboard kit — the approved look: a light page with the giant
 * double-T behind frosted-glass cards, a black line chart, a tick-mark gauge
 * and ring charts. Every role board is built from these pieces so presales,
 * sales, projects, storage and admin all read as one product.
 */

import { useEffect, useId, useState, type ReactNode } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import type { LucideIcon } from "@/lib/icons";
import { BRAND_MARK_PATHS, BRAND_MARK_VIEWBOX } from "@/components/BrandMark";
import { BRAND, BrandTick, ChartTooltip, Dot, DonutRing, IconTile } from "@/components/dashboard/kit";
import type { TrendPoint, TrendSet } from "@/components/dashboard/types";
import TabGlide from "@/components/TabGlide";

/** Frosted card surface. */
export const GLASS =
  "rounded-[24px] border border-white/70 bg-white/60 shadow-mt-card backdrop-blur-xl";

/** Small inner tile (stat under a gauge, slice of a ring). */
export const TILE = "rounded-2xl bg-white/75 px-3 py-2.5 ring-1 ring-black/[0.04]";

/** Red call-to-action button. */
export const PRIMARY_BTN =
  "inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-magic-red to-magic-crimson px-4 py-2.5 text-sm font-semibold text-white shadow-mt-red transition-transform hover:-translate-y-0.5";

/** Quiet glass button next to the red one. */
export const GHOST_BTN =
  "inline-flex items-center gap-2 rounded-xl border border-white/80 bg-white/70 px-4 py-2.5 text-sm font-semibold text-magic-charcoal shadow-mt-card backdrop-blur-xl transition-colors hover:text-magic-red";

/* ── page background ───────────────────────────────────────────────────── */

/**
 * The page backdrop: soft grey with a white glow top-left and the giant
 * red/grey double-T standing behind the cards. Place it as the first child of
 * a `relative isolate` wrapper. It clips itself, so the sticky top bar keeps
 * working (no overflow on any ancestor of the bar), and runs 2.25rem past the
 * wrapper to sit under the body's reserved footer space.
 */
export function GlassBackdrop() {
  const id = useId().replace(/:/g, "");
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-9 top-0 -z-10 overflow-hidden bg-[#EFEFF1] print:hidden">
      <div
        className="absolute inset-0"
        style={{ background: "radial-gradient(700px 500px at 0% 0%, rgba(255,255,255,0.9), transparent 70%)" }}
      />
      <svg
        viewBox={BRAND_MARK_VIEWBOX}
        className="absolute -right-24 top-[170px] h-[720px] opacity-70 sm:right-[40px] sm:top-[146px] sm:h-[1080px] sm:opacity-100"
      >
        <defs>
          <linearGradient id={`w1${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FF4A3F" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#B8140D" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id={`w2${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3a3a3c" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#606060" stopOpacity="0.2" />
          </linearGradient>
        </defs>
        <path d={BRAND_MARK_PATHS[0]} fill={`url(#w1${id})`} />
        <path d={BRAND_MARK_PATHS[1]} fill={`url(#w2${id})`} />
      </svg>
    </div>
  );
}

/* ── building blocks ───────────────────────────────────────────────────── */

export function Glass({ className = "", children }: { className?: string; children: ReactNode }) {
  return <section className={`${GLASS} ${className}`}>{children}</section>;
}

export function CardHead({
  icon,
  title,
  sub,
  right,
  tone = "dark",
}: {
  icon: LucideIcon;
  title: string;
  sub?: string;
  right?: ReactNode;
  tone?: "dark" | "red";
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <IconTile icon={icon} size="sm" tone={tone} />
      <div className="min-w-[8rem] flex-1">
        <p className="text-[15px] font-semibold leading-tight text-magic-charcoal">{title}</p>
        {sub && <p className="mt-0.5 text-xs text-magic-graphite">{sub}</p>}
      </div>
      {right && <div className="ml-auto">{right}</div>}
    </div>
  );
}

export function Pill({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-xs text-magic-graphite ring-1 ring-black/[0.05]">
      {label} <b className="font-semibold text-magic-charcoal">{value}</b>
    </span>
  );
}

export function EmptyLine({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-2xl border border-dashed border-black/10 px-3.5 py-3 text-xs text-magic-graphite">
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-magic-silver" />
      {text}
    </div>
  );
}

/** "Saturday, 19 December" — rendered after mount so server and client agree. */
export function useToday() {
  const [t, setT] = useState<string | null>(null);
  useEffect(() => {
    setT(new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }));
  }, []);
  return t;
}

/** Page greeting: date, big name, one line of context, actions on the right. */
export function GlassHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle: string;
  actions?: ReactNode;
}) {
  const today = useToday();
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 pb-1">
      <div className="min-w-0">
        <p className="flex h-4 items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-magic-graphite">
          <BrandTick />
          {today ?? ""}
        </p>
        <h1 className="mt-2 text-[26px] font-bold tracking-tight text-magic-charcoal sm:text-[30px]">{title}</h1>
        <p className="mt-1 text-sm text-magic-graphite">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Sparkline({
  values,
  color = BRAND.red,
  width = 96,
  height = 32,
}: {
  values: number[];
  color?: string;
  width?: number;
  height?: number;
}) {
  const id = useId().replace(/:/g, "");
  const max = Math.max(1, ...values);
  const step = width / Math.max(1, values.length - 1);
  const pts = values.map((v, i) => [i * step, height - 3 - (v / max) * (height - 6)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <defs>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.25} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`${line} L${width} ${height} L0 ${height} Z`} fill={`url(#s${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/* ── top strip ─────────────────────────────────────────────────────────── */

export interface StripCell {
  label: string;
  value: number | string;
  icon: LucideIcon;
  /** Red tile for a role's headline number, dark for the rest. */
  red?: boolean;
  spark?: number[];
}

/**
 * One glass card split into cells. Works for any count: each cell draws its
 * right/bottom rule and the grid is nudged 1px out so the outer rules clip.
 */
export function StatStrip({ cells }: { cells: StripCell[] }) {
  const cols =
    cells.length >= 6
      ? "grid-cols-2 md:grid-cols-3 xl:grid-cols-6"
      : cells.length === 5
        ? "grid-cols-2 md:grid-cols-5"
        : cells.length === 3
          ? "grid-cols-1 sm:grid-cols-3"
          : "grid-cols-2 md:grid-cols-4";
  return (
    <section className={`${GLASS} overflow-hidden`}>
      <div className={`-mb-px -mr-px grid ${cols}`}>
        {cells.map((s) => (
          <div key={s.label} className="min-w-0 border-b border-r border-black/[0.06] p-5">
            <div className="flex items-center gap-2.5">
              <IconTile icon={s.icon} size="sm" tone={s.red ? "red" : "dark"} />
              <span className="truncate text-[13px] font-medium text-magic-graphite">{s.label}</span>
            </div>
            <div className="mt-4 flex items-end justify-between gap-2">
              <span className="text-[32px] font-bold leading-none tracking-tight tabular-nums text-magic-charcoal">
                {s.value}
              </span>
              {s.spark && s.spark.some((x) => x > 0) && <Sparkline values={s.spark} width={84} />}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ── trend card: the approved black line chart ─────────────────────────── */

export type G = "daily" | "weekly" | "monthly";

export const G_META: Record<G, { label: string; range: string; unit: string; per: string }> = {
  daily: { label: "Daily", range: "last 30 days", unit: "today", per: "a day" },
  weekly: { label: "Weekly", range: "last 12 weeks", unit: "this week", per: "a week" },
  monthly: { label: "Monthly", range: "last 6 months", unit: "this month", per: "a month" },
};

/** Generic segmented switch (white pill, active option in charcoal). */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
}) {
  return (
    <TabGlide
      className="inline-flex items-center rounded-xl border border-magic-line bg-white p-1 shadow-mt-card"
      activeClassName="bg-magic-charcoal shadow-[0_4px_10px_-4px_rgba(0,0,0,0.45)]"
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            data-glide-active={on}
            onClick={() => onChange(o.value)}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
              on
                ? "bg-magic-charcoal text-white shadow-[0_4px_10px_-4px_rgba(0,0,0,0.45)]"
                : "text-magic-graphite hover:text-magic-charcoal"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </TabGlide>
  );
}

const G_OPTIONS = (["daily", "weekly", "monthly"] as G[]).map((g) => ({ value: g, label: G_META[g].label }));

function Delta({ current, previous, unit }: { current: number; previous: number; unit: string }) {
  const diff = current - previous;
  const tone = diff > 0 ? "bg-emerald-50 text-emerald-700" : "bg-magic-mist text-magic-graphite";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone}`}>
      {diff > 0 ? "▲" : diff < 0 ? "▼" : "•"} {current} {unit}
    </span>
  );
}

function LineTrend({ trend, avg, noun }: { trend: TrendPoint[]; avg: number; noun: string }) {
  const id = useId().replace(/:/g, "");
  const line = "#1D1D1F";
  return (
    <div className="h-[250px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={trend} margin={{ top: 12, right: 8, left: -22, bottom: 0 }}>
          <defs>
            <linearGradient id={`lf${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={line} stopOpacity={0.14} />
              <stop offset="100%" stopColor={line} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="rgba(0,0,0,0.07)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={10} minTickGap={14} tick={{ fontSize: 11, fill: BRAND.axis }} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} tick={{ fontSize: 11, fill: BRAND.axis }} />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: "rgba(0,0,0,0.2)", strokeDasharray: "4 4" }} />
          {avg > 0 && (
            <ReferenceLine
              y={avg}
              stroke={BRAND.red}
              strokeOpacity={0.6}
              strokeDasharray="5 5"
              label={{ value: "avg", position: "insideTopRight", fill: BRAND.red, fontSize: 11, fontWeight: 600 }}
            />
          )}
          <Area
            type="monotone"
            dataKey="count"
            name={noun}
            stroke={line}
            strokeWidth={2.75}
            fill={`url(#lf${id})`}
            dot={{ r: trend.length > 14 ? 0 : 4, fill: "#FFFFFF", stroke: line, strokeWidth: 2.25 }}
            activeDot={{ r: 6.5, fill: BRAND.red, stroke: "#FFFFFF", strokeWidth: 2.5 }}
            isAnimationActive
            animationDuration={800}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * The headline trend card: title + Daily/Weekly/Monthly switch, the period
 * total with this-period change, Best / Average pills, and the line chart.
 */
export function TrendCard({
  set,
  title,
  noun,
  icon,
  className = "",
}: {
  set: TrendSet;
  title: string;
  /** Lower-case plural for the empty message and tooltip ("quotations"). */
  noun: string;
  icon: LucideIcon;
  className?: string;
}) {
  const [g, setG] = useState<G>("monthly");
  const trend = set[g];
  const total = trend.reduce((s, p) => s + p.count, 0);
  const current = trend[trend.length - 1]?.count ?? 0;
  const previous = trend[trend.length - 2]?.count ?? 0;
  let best: TrendPoint | null = null;
  for (const p of trend) if (p.count > (best?.count ?? 0)) best = p;
  const avg = trend.length ? total / trend.length : 0;
  const avgText = avg === 0 ? "—" : `${Number.isInteger(avg) ? avg : avg.toFixed(1)} ${G_META[g].per}`;
  return (
    <Glass className={`p-6 ${className}`}>
      <CardHead icon={icon} title={title} sub={G_META[g].range} right={<Segmented value={g} options={G_OPTIONS} onChange={setG} />} />
      <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-end gap-3">
          <span className="text-[44px] font-bold leading-none tracking-tight tabular-nums text-magic-charcoal">{total}</span>
          <span className="mb-1.5">
            <Delta current={current} previous={previous} unit={G_META[g].unit} />
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Pill label="Best" value={best ? `${best.label} · ${best.count}` : "—"} />
          <Pill label="Average" value={avgText} />
        </div>
      </div>
      <div className="relative mt-5">
        <LineTrend trend={trend} avg={avg} noun={title} />
        {total === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-6">
            <span className="rounded-full border border-magic-line bg-white px-3 py-1 text-xs font-medium text-magic-graphite shadow-mt-card">
              No {noun} yet. They will chart here.
            </span>
          </div>
        )}
      </div>
    </Glass>
  );
}

/* ── rate card: the approved tick-mark gauge ───────────────────────────── */

function TickGauge({ pct, size = 300 }: { pct: number | null; size?: number }) {
  const n = 41;
  const cx = size / 2;
  const cy = size / 2;
  const rOut = size / 2 - 6;
  const rIn = rOut - 24;
  const lit = pct === null ? 0 : Math.round((pct / 100) * n);
  const mix = (t: number) => {
    const a = [255, 106, 95];
    const b = [184, 20, 13];
    return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * t)).join(",")})`;
  };
  return (
    <svg viewBox={`0 0 ${size} ${size / 2 + 8}`} className="block w-full" aria-hidden>
      <style>{"@keyframes mtTick{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:scale(1)}}"}</style>
      {Array.from({ length: n }, (_, i) => {
        const ang = Math.PI - (i / (n - 1)) * Math.PI;
        // Rounded so the server and the browser print the same numbers
        // (float noise in the last digit broke hydration).
        const r2 = (v: number) => Math.round(v * 100) / 100;
        const x1 = r2(cx + rIn * Math.cos(ang));
        const y1 = r2(cy - rIn * Math.sin(ang));
        const x2 = r2(cx + rOut * Math.cos(ang));
        const y2 = r2(cy - rOut * Math.sin(ang));
        const on = i < lit;
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={on ? mix(i / Math.max(1, n - 1)) : "#E2E2E6"}
            strokeWidth={5.5}
            strokeLinecap="round"
            style={on ? { transformOrigin: `${x1}px ${y1}px`, animation: `mtTick .35s ease-out ${i * 14}ms both` } : undefined}
          />
        );
      })}
    </svg>
  );
}

export interface RateTile {
  label: string;
  value: number;
  color: string;
}

/**
 * A percentage as a tick-mark speedometer, with up to three tiles under it.
 * `pct` null shows "—" (nothing to measure yet).
 */
export function RateCard({
  icon,
  title,
  sub,
  pct,
  caption,
  tiles,
  className = "",
}: {
  icon: LucideIcon;
  title: string;
  sub: string;
  pct: number | null;
  caption: string;
  tiles: RateTile[];
  className?: string;
}) {
  return (
    <Glass className={`flex flex-col p-6 ${className}`}>
      <CardHead icon={icon} tone="red" title={title} sub={sub} />
      <div className="mt-4 flex flex-1 items-center justify-center">
        <div className="relative w-full max-w-[300px]">
          <TickGauge pct={pct} />
          <div className="absolute inset-x-0 bottom-0 text-center">
            <p className="text-[44px] font-bold leading-none tracking-tight tabular-nums text-magic-charcoal sm:text-[48px]">
              {pct === null ? "—" : `${pct}%`}
            </p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-magic-graphite">{caption}</p>
          </div>
        </div>
      </div>
      <div className={`grid gap-2 pt-5 ${tiles.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
        {tiles.map((t) => (
          <div key={t.label} className={TILE}>
            <p className="flex items-center gap-1.5 truncate text-[11px] font-medium text-magic-graphite">
              <Dot color={t.color} />
              {t.label}
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-magic-charcoal">{t.value}</p>
          </div>
        ))}
      </div>
    </Glass>
  );
}

/* ── ring card: donut + slice tiles ────────────────────────────────────── */

export const RING_COLORS = [BRAND.red, BRAND.charcoal, BRAND.silver, "#F08A84", BRAND.graphite, "#E3E3E5", "#8C0D08"];

export function RingCard({
  icon,
  title,
  sub,
  slices,
  centerLabel,
  empty,
  right,
  className = "",
}: {
  icon: LucideIcon;
  title: string;
  sub: string;
  slices: Array<{ name: string; value: number; color: string }>;
  centerLabel: string;
  empty: string;
  right?: ReactNode;
  className?: string;
}) {
  const total = slices.reduce((s, p) => s + p.value, 0);
  const shown = slices.filter((s) => s.value > 0);
  return (
    <Glass className={`p-6 ${className}`}>
      <CardHead icon={icon} title={title} sub={sub} right={right} />
      <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row">
        <DonutRing segments={slices} size={150} thickness={15} track="rgba(0,0,0,0.06)">
          <div className="text-center">
            <p className="text-[30px] font-bold leading-none tabular-nums text-magic-charcoal">{total}</p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-magic-graphite">{centerLabel}</p>
          </div>
        </DonutRing>
        {total === 0 ? (
          <div className="w-full flex-1 self-stretch [&>div]:h-full">
            <EmptyLine text={empty} />
          </div>
        ) : (
          <div className={`grid w-full flex-1 gap-2 ${shown.length > 4 ? "grid-cols-2 md:grid-cols-3" : "grid-cols-2"}`}>
            {shown.map((p) => (
              <div key={p.name} className={TILE}>
                <p className="flex items-center gap-1.5 truncate text-[11px] font-medium text-magic-graphite">
                  <Dot color={p.color} />
                  {p.name}
                </p>
                <div className="mt-1 flex items-end justify-between">
                  <span className="text-xl font-bold tabular-nums text-magic-charcoal">{p.value}</span>
                  <span className="mb-0.5 text-[11px] font-semibold tabular-nums text-magic-graphite">
                    {Math.round((p.value / total) * 100)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Glass>
  );
}
