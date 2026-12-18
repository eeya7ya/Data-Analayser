"use client";

import {
  ComposedChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LabelList,
  ReferenceLine,
  useXAxisScale,
  useYAxisScale,
} from "recharts";
import { useState } from "react";
import { type Constants, type ProductInput } from "@/lib/pricing/calculations";
import { analyzePricing } from "@/lib/pricing/analysis";
import { SHEET_CARD, SheetCard, SheetTitle } from "@/components/pricing/sheetUi";

interface Row extends ProductInput {
  position: number;
}

interface Props {
  rows: Row[];
  constants: Constants;
}

// ── Restrained palette ────────────────────────────────────────────────────────
// Brand palette: costs are a graduated grey ramp, profit is the brand red,
// tax is coral (a pass-through), revenue is charcoal.
const INK = "#1C1C1E";
const ACCENT = "#E2231A"; // brand red — profit
const TAX = "#F08A84"; // coral — tax (a pass-through, not margin)
const C = {
  base: "#4A4A4D",
  shipping: "#77777C",
  customs: "#C4C4C4",
  landed: "#262628",
};

function fmtJod(v: number) {
  return v.toLocaleString("en-US", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
}
function fmtShort(v: number) {
  if (Math.abs(v) >= 1000) return (v / 1000).toFixed(1) + "k";
  return v.toFixed(0);
}
// Whole JOD with thousands separators, for labels drawn on the charts.
function fmtWhole(v: number) {
  return Math.round(v).toLocaleString("en-US");
}

// Waterfall bar geometry — kept in one place so the step lines below land
// exactly on the bar edges (recharts: width = min(band × (1 − 2·gap), max)).
const WF_GAP = 0.28;
const WF_MAX_BAR = 56;

/**
 * Thin step lines joining each waterfall bar to the next one, at the level
 * where the next step starts. This is what makes the floating bars read as
 * one running build-up instead of loose blocks.
 */
function WaterfallConnectors({ steps }: { steps: { name: string; end: number }[] }) {
  const xScale = useXAxisScale();
  const yScale = useYAxisScale();
  if (!xScale || !yScale) return null;
  const edge = (name: string, side: "left" | "right") => {
    const start = xScale(name, { position: "start" });
    const end = xScale(name, { position: "end" });
    if (start == null || end == null) return undefined;
    const band = end - start;
    const width = Math.min(Math.floor(band * (1 - 2 * WF_GAP)), WF_MAX_BAR);
    const mid = (start + end) / 2;
    return side === "left" ? mid - width / 2 : mid + width / 2;
  };
  return (
    <g pointerEvents="none">
      {steps.slice(0, -1).map((s, i) => {
        const x1 = edge(s.name, "right");
        const x2 = edge(steps[i + 1].name, "left");
        const y = yScale(s.end);
        if (x1 == null || x2 == null || y == null || !Number.isFinite(y)) return null;
        return (
          <line
            key={s.name}
            x1={x1}
            x2={x2}
            y1={y}
            y2={y}
            stroke="#9A9AA0"
            strokeWidth={1}
            strokeDasharray="3 3"
          />
        );
      })}
    </g>
  );
}

// ── KPI cell — one of four inside a single glass strip, like the dashboard ──
function Kpi({
  label,
  symbol,
  value,
  formula,
  accent,
}: {
  label: string;
  symbol: string;
  value: string;
  formula: string;
  accent?: boolean;
}) {
  return (
    <div className="min-w-0 border-b border-r border-black/[0.06] p-5">
      <div className="flex items-center gap-2.5">
        <span
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-[15px] font-semibold italic text-white ${
            accent
              ? "bg-gradient-to-b from-[#F2483F] to-[#B8140D] shadow-[0_8px_18px_-8px_rgba(226,35,26,0.75)]"
              : "bg-gradient-to-b from-[#3C3C3C] to-[#181818] shadow-[0_6px_14px_-6px_rgba(0,0,0,0.45)]"
          }`}
        >
          {symbol}
        </span>
        <span className="truncate text-[13px] font-medium text-magic-graphite">{label}</span>
      </div>
      <p
        className={`mt-4 truncate text-[28px] font-bold leading-none tracking-tight tabular-nums ${
          accent ? "text-magic-red" : "text-magic-charcoal"
        }`}
      >
        {value}
      </p>
      <p className="mt-2 text-xs text-magic-graphite/80">{formula}</p>
    </div>
  );
}

function Ratio({
  label,
  expr,
  value,
  bar,
  tone = "slate",
}: {
  label: string;
  expr: string;
  value: string;
  /** 0–1 fill for the meter; omit for non-percentage values. */
  bar?: number | null;
  tone?: "accent" | "slate" | "tax";
}) {
  const color = tone === "tax" ? TAX : tone === "accent" ? ACCENT : INK;
  return (
    <div className={`${SHEET_CARD} flex flex-col p-4`}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-[12px] font-semibold leading-tight text-magic-graphite">{label}</span>
        <span className="shrink-0 rounded-full bg-black/[0.05] px-2 py-0.5 text-[10px] font-medium text-magic-graphite">
          {expr}
        </span>
      </div>
      <p
        className="mt-3 text-[22px] font-bold leading-none tracking-tight tabular-nums"
        style={{ color: tone === "slate" ? INK : color }}
      >
        {value}
      </p>
      {bar != null && (
        <div className="mt-auto pt-3">
          <div className="h-2 overflow-hidden rounded-full bg-black/[0.06]">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.max(2, Math.min(100, bar * 100))}%`,
                background: color,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function Panel({
  title,
  note,
  children,
  className = "",
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`${SHEET_CARD} p-5 sm:p-6 ${className}`}>
      <p className="text-[15px] font-semibold text-magic-charcoal">{title}</p>
      {note && <p className="mb-4 mt-0.5 text-xs text-magic-graphite">{note}</p>}
      {children}
    </div>
  );
}

// ── Waterfall tooltip ─────────────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const WaterfallTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const entry = payload.find((e: any) => e.dataKey === "value");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const base = payload.find((e: any) => e.dataKey === "base");
  if (!entry) return null;
  const cumulative = (base?.value ?? 0) + entry.value;
  return (
    <div className="rounded-xl border border-black/[0.06] bg-white p-3 text-xs shadow-mt-lift">
      <p className="mb-2 border-b border-black/[0.06] pb-1.5 font-semibold text-magic-charcoal">
        {label}
      </p>
      <div className="flex items-center justify-between gap-6 py-0.5">
        <span className="text-magic-graphite">{(base?.value ?? 0) > 0 ? "Added" : "Total"}</span>
        <span className="font-semibold tabular-nums text-magic-charcoal">{fmtJod(entry.value)}</span>
      </div>
      {(base?.value ?? 0) > 0 && (
        <div className="mt-0.5 flex items-center justify-between gap-6 border-t border-black/[0.06] py-0.5 pt-1">
          <span className="text-magic-graphite">Running total</span>
          <span className="tabular-nums text-magic-charcoal">{fmtJod(cumulative)}</span>
        </div>
      )}
    </div>
  );
};

const DonutCenter = ({ cx, cy, total }: { cx: number; cy: number; total: number }) => (
  <g>
    <text x={cx} y={cy - 9} textAnchor="middle" fill="#8E8E93" fontSize={11}>
      Σ Revenue
    </text>
    <text x={cx} y={cy + 12} textAnchor="middle" fill={INK} fontSize={18} fontWeight={700}>
      {fmtShort(total)}
    </text>
    <text x={cx} y={cy + 27} textAnchor="middle" fill="#8E8E93" fontSize={10}>
      JOD
    </text>
  </g>
);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const donutLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }: any) => {
  if (percent < 0.08) return null;
  const RAD = Math.PI / 180;
  const r = innerRadius + (outerRadius - innerRadius) * 0.55;
  const x = cx + r * Math.cos(-midAngle * RAD);
  const y = cy + r * Math.sin(-midAngle * RAD);
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      dominantBaseline="central"
      fill="#fff"
      fontSize={11}
      fontWeight={600}
    >
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
};

function LedgerRow({
  label,
  color,
  amount,
  share,
  strong,
}: {
  label: string;
  color: string;
  amount: number;
  share: number;
  strong?: boolean;
}) {
  return (
    <tr className={strong ? "border-t border-black/[0.08] font-bold" : "border-b border-black/[0.04]"}>
      <td className="py-2.5 pr-2">
        <span className="flex items-center gap-2.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: color }} />
          <span className="text-magic-charcoal">{label}</span>
        </span>
      </td>
      <td className="py-2.5 text-right tabular-nums text-magic-charcoal">{fmtJod(amount)}</td>
      <td className="py-2.5 pl-2 text-right tabular-nums text-magic-graphite">
        {share.toFixed(1)}%
      </td>
    </tr>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
export function PricingCharts({ rows, constants }: Props) {
  const a = analyzePricing(rows, constants);
  // Narrow (phone) waterfall: tilt the step names and shorten the numbers so
  // seven bars still fit without the labels running into each other.
  const [wfNarrow, setWfNarrow] = useState(false);

  if (!a) {
    return (
      <div className={`${SHEET_CARD} flex h-48 items-center justify-center border-dashed text-sm text-magic-graphite`}>
        Enter product data above to see the quantitative analysis
      </div>
    );
  }

  // Price build-up, step by step. `end` is the running level after the step;
  // totals (milestones) stand on the axis, the steps in between float.
  const waterfall = [
    { name: "JOD base", base: 0, value: a.jodBase, color: C.base, milestone: true },
    { name: "Shipping", base: a.jodBase, value: a.shipping, color: C.shipping, milestone: false },
    { name: "Customs", base: a.jodBase + a.shipping, value: a.customs, color: C.customs, milestone: false },
    { name: "Landed cost", base: 0, value: a.landedCost, color: C.landed, milestone: true },
    { name: "Profit", base: a.landedCost, value: a.profit, color: ACCENT, milestone: false },
    { name: "Tax", base: a.preTax, value: a.tax, color: TAX, milestone: false },
    { name: "Revenue", base: 0, value: a.revenue, color: INK, milestone: true },
  ].map((e) => ({ ...e, end: e.base + e.value }));

  const donut = [
    { name: "JOD Base", value: a.jodBase, color: C.base },
    { name: "Shipping", value: a.shipping, color: C.shipping },
    { name: "Customs", value: a.customs, color: C.customs },
    { name: "Profit", value: a.profit, color: ACCENT },
    { name: "Tax", value: a.tax, color: TAX },
  ];

  // Pareto: revenue bars (desc) + cumulative % line.
  // Left axis runs 0 → total revenue and the right axis 0 → 100 %, so the
  // two scales line up: each point of the running-share line sits exactly on
  // the top of its bar's stack (the textbook Pareto layout).
  const pareto = a.contributions.map((c) => ({
    name: c.name.length > 14 ? c.name.slice(0, 14) + "…" : c.name,
    revenue: parseFloat(c.revenue.toFixed(3)),
    cumulative: parseFloat(c.cumulativePct.toFixed(1)),
  }));
  const paretoMax = a.revenue > 0 ? a.revenue : 1;
  const paretoTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * paretoMax);

  return (
    <div className="space-y-5">
      <div className="pt-2">
        <SheetTitle
          label="Quantitative Analysis"
          meta={
            <span className="rounded-full bg-black/[0.05] px-2.5 py-1 text-[11px] font-medium text-magic-graphite">
              n = {a.lines} lines · {a.units} units · FX {a.fx.toFixed(4)}
            </span>
          }
        />
      </div>

      {/* KPIs — one glass strip, four cells */}
      <section className={`${SHEET_CARD} overflow-hidden`}>
      <div className="-mb-px -mr-px grid grid-cols-2 lg:grid-cols-4">
        <Kpi label="Revenue" symbol="R" value={fmtJod(a.revenue)} formula="R = Σ price × qty" />
        <Kpi label="Landed Cost" symbol="C" value={fmtJod(a.landedCost)} formula="C = base + ship + customs" />
        <Kpi label="Gross Profit" symbol="π" value={fmtJod(a.profit)} formula="π = R − C − T" accent />
        <Kpi label="Net Margin" symbol="m" value={`${a.marginPct.toFixed(2)} %`} formula="m = π ⁄ R" accent />
      </div>
      </section>

      {/* Insights — the written analysis */}
      <SheetCard title="Analysis & Commentary">
        <ul className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-2">
          {a.insights.map((text, i) => (
            <li key={i} className="flex gap-3 text-[13px] leading-relaxed text-magic-charcoal/85">
              <span
                className="mt-[7px] h-1.5 w-1.5 flex-shrink-0 rounded-full"
                style={{ background: ACCENT }}
              />
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </SheetCard>

      {/* Derived ratios — each a clear stat with a meter */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Ratio
          label="Markup on cost"
          expr="π⁄C"
          value={`${a.markupPct.toFixed(1)}%`}
          bar={a.markupPct / 100}
          tone="accent"
        />
        <Ratio
          label="Cost ratio"
          expr="C⁄R"
          value={`${a.costRatioPct.toFixed(1)}%`}
          bar={a.costRatioPct / 100}
          tone="slate"
        />
        <Ratio
          label="Effective tax"
          expr="T⁄pretax"
          value={`${a.effTaxPct.toFixed(1)}%`}
          bar={a.effTaxPct / 100}
          tone="tax"
        />
        <Ratio
          label="Avg unit revenue"
          expr="R⁄n"
          value={`${fmtJod(a.avgUnitRevenue)} JOD`}
          tone="slate"
        />
        <Ratio
          label="Revenue in top 2"
          expr="top₂"
          value={`${a.top2Pct.toFixed(1)}%`}
          bar={a.top2Pct / 100}
          tone="accent"
        />
      </div>

      {/* Waterfall + Donut */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Panel
          title="Cost Buildup"
          note="how the final price is built, step by step (JOD)"
          className="lg:col-span-2"
        >
          <ResponsiveContainer
            width="100%"
            height={wfNarrow ? 300 : 280}
            onResize={(w) => setWfNarrow(w < 560)}
          >
            <BarChart
              data={waterfall}
              margin={{ top: 24, right: 12, left: 0, bottom: 4 }}
              barCategoryGap={`${WF_GAP * 100}%`}
            >
              <CartesianGrid strokeDasharray="2 5" stroke="#EFEFF1" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fill: "#5A5A5F", fontSize: wfNarrow ? 10 : 11, fontWeight: 500 }}
                axisLine={{ stroke: "#D9D9DE" }}
                tickLine={false}
                interval={0}
                angle={wfNarrow ? -40 : 0}
                textAnchor={wfNarrow ? "end" : "middle"}
                height={wfNarrow ? 58 : 24}
              />
              <YAxis
                tick={{ fill: "#A1A1A6", fontSize: wfNarrow ? 10 : 11 }}
                axisLine={false}
                tickLine={false}
                width={wfNarrow ? 36 : 52}
                tickFormatter={fmtShort}
              />
              <Tooltip content={<WaterfallTooltip />} cursor={{ fill: "#F6F6F7" }} />
              <Bar dataKey="base" stackId="w" fill="transparent" maxBarSize={WF_MAX_BAR} isAnimationActive={false} />
              <Bar dataKey="value" stackId="w" radius={3} maxBarSize={WF_MAX_BAR}>
                {waterfall.map((e, i) => (
                  <Cell key={i} fill={e.color} />
                ))}
                <LabelList
                  dataKey="value"
                  position="top"
                  offset={7}
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  content={(p: any) => {
                    const e = waterfall[p.index as number];
                    if (!e) return null;
                    const num = wfNarrow ? fmtShort(e.value) : fmtWhole(e.value);
                    const txt = e.milestone ? num : `+${num}`;
                    return (
                      <text
                        x={Number(p.x) + Number(p.width) / 2}
                        y={Number(p.y) - 7}
                        textAnchor="middle"
                        fill={e.milestone ? "#1C1C1E" : e.color === ACCENT ? ACCENT : "#5A5A5F"}
                        fontSize={wfNarrow ? 10 : 11}
                        fontWeight={e.milestone ? 700 : 600}
                      >
                        {txt}
                      </text>
                    );
                  }}
                />
              </Bar>
              <WaterfallConnectors steps={waterfall} />
            </BarChart>
          </ResponsiveContainer>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-magic-graphite">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-[3px] bg-[#262628]" />
              Totals
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-[3px] bg-[#77777C]" />
              Costs added
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-[3px] bg-magic-red" />
              Profit
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-[3px]" style={{ background: TAX }} />
              Tax
            </span>
          </div>
        </Panel>

        <Panel title="Revenue Composition" note="share of each component in R">
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={donut}
                cx="50%"
                cy="44%"
                innerRadius={58}
                outerRadius={90}
                paddingAngle={1.5}
                dataKey="value"
                labelLine={false}
                label={donutLabel}
                stroke="#fff"
                strokeWidth={1.5}
              >
                {donut.map((e, i) => (
                  <Cell key={i} fill={e.color} />
                ))}
              </Pie>
              <Pie
                data={[{ value: 1 }]}
                cx="50%"
                cy="44%"
                innerRadius={0}
                outerRadius={0}
                dataKey="value"
                labelLine={false}
                fill="transparent"
                stroke="none"
                label={({ cx, cy }) => <DonutCenter cx={cx} cy={cy} total={a.revenue} />}
              />
              <Tooltip
                formatter={(v, name) => [
                  `${fmtJod(Number(v))} (${((Number(v) / a.revenue) * 100).toFixed(1)}%)`,
                  String(name),
                ]}
                contentStyle={{
                  background: "#fff",
                  border: "1px solid rgba(0,0,0,0.06)",
                  borderRadius: 12,
                  fontSize: 12,
                  boxShadow: "0 4px 12px rgba(20,20,20,0.06), 0 24px 60px -22px rgba(20,20,20,0.30)",
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          {/* Compact legend */}
          <div className="mt-1 flex flex-wrap justify-center gap-x-3 gap-y-1">
            {donut.map((e) => (
              <span key={e.name} className="flex items-center gap-1.5 text-[11px] text-magic-graphite">
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: e.color }} />
                {e.name}
              </span>
            ))}
          </div>
        </Panel>
      </div>

      {/* Ledger + Pareto */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Panel title="Component Ledger" note="exact JOD amounts · share of revenue">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-black/[0.06] text-[11px] uppercase tracking-[0.1em] text-magic-graphite">
                <th className="py-1 text-left font-medium">Component</th>
                <th className="py-1 text-right font-medium">JOD</th>
                <th className="py-1 pl-2 text-right font-medium">% R</th>
              </tr>
            </thead>
            <tbody>
              <LedgerRow label="JOD Base" color={C.base} amount={a.jodBase} share={a.comp.base} />
              <LedgerRow label="Shipping" color={C.shipping} amount={a.shipping} share={a.comp.shipping} />
              <LedgerRow label="Customs" color={C.customs} amount={a.customs} share={a.comp.customs} />
              <LedgerRow label="Profit π" color={ACCENT} amount={a.profit} share={a.comp.profit} />
              <LedgerRow label="Tax T" color={TAX} amount={a.tax} share={a.comp.tax} />
              <LedgerRow label="Revenue R" color={INK} amount={a.revenue} share={100} strong />
            </tbody>
          </table>
        </Panel>

        {pareto.length >= 1 && (
          <Panel
            title="Revenue by Product"
            note="sales of each product, largest first · line = running share of the total"
            className="lg:col-span-2"
          >
            <ResponsiveContainer width="100%" height={260}>
              <ComposedChart data={pareto} margin={{ top: 26, right: 8, left: 0, bottom: 4 }} barCategoryGap="30%">
                <CartesianGrid strokeDasharray="2 5" stroke="#EFEFF1" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#5A5A5F", fontSize: 11, fontWeight: 500 }}
                  axisLine={{ stroke: "#D9D9DE" }}
                  tickLine={false}
                  interval={0}
                  angle={pareto.length > 6 ? -25 : 0}
                  textAnchor={pareto.length > 6 ? "end" : "middle"}
                  height={pareto.length > 6 ? 44 : 24}
                />
                <YAxis
                  yAxisId="rev"
                  domain={[0, paretoMax]}
                  ticks={paretoTicks}
                  tick={{ fill: "#A1A1A6", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={52}
                  tickFormatter={fmtShort}
                />
                <YAxis
                  yAxisId="cum"
                  orientation="right"
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  tick={{ fill: "#A1A1A6", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={40}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  formatter={(v, key) => [
                    key === "cumulative" ? `${Number(v).toFixed(1)}%` : `${fmtJod(Number(v))} JOD`,
                    key === "cumulative" ? "Running share" : "Revenue",
                  ]}
                  contentStyle={{
                    background: "#fff",
                    border: "1px solid rgba(0,0,0,0.06)",
                    borderRadius: 12,
                    fontSize: 12,
                    boxShadow: "0 4px 12px rgba(20,20,20,0.06), 0 24px 60px -22px rgba(20,20,20,0.30)",
                  }}
                  cursor={{ fill: "#F6F6F7" }}
                />
                <ReferenceLine
                  yAxisId="cum"
                  y={80}
                  stroke="#B8B8BE"
                  strokeDasharray="4 4"
                  label={{ value: "80%", position: "insideTopRight", fill: "#8E8E93", fontSize: 10 }}
                />
                <Bar yAxisId="rev" dataKey="revenue" fill="#3A3A3D" radius={[4, 4, 0, 0]} maxBarSize={56}>
                  <LabelList
                    dataKey="revenue"
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    content={(p: any) => {
                      const h = Number(p.height);
                      if (!(h > 22)) return null;
                      return (
                        <text
                          x={Number(p.x) + Number(p.width) / 2}
                          y={Number(p.y) + 15}
                          textAnchor="middle"
                          fill="#fff"
                          fontSize={10.5}
                          fontWeight={600}
                        >
                          {fmtWhole(Number(p.value))}
                        </text>
                      );
                    }}
                  />
                </Bar>
                <Line
                  yAxisId="cum"
                  type="linear"
                  dataKey="cumulative"
                  stroke={ACCENT}
                  strokeWidth={2}
                  dot={{ r: 3.5, fill: "#fff", stroke: ACCENT, strokeWidth: 2 }}
                  activeDot={{ r: 5, fill: ACCENT, stroke: "#fff", strokeWidth: 2 }}
                >
                  <LabelList
                    dataKey="cumulative"
                    position="top"
                    offset={9}
                    formatter={(v) => `${Number(v).toFixed(0)}%`}
                    style={{ fill: ACCENT, fontSize: 11, fontWeight: 700 }}
                  />
                </Line>
              </ComposedChart>
            </ResponsiveContainer>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-magic-graphite">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-[3px] bg-[#3A3A3D]" />
                Revenue (JOD)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 rounded bg-magic-red" />
                Running share of total
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-4 border-t border-dashed border-[#B8B8BE]" />
                80% mark
              </span>
            </div>
          </Panel>
        )}
      </div>
    </div>
  );
}
