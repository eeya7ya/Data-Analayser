import { calculateRow, calculateTotals, type Constants, type ProductInput } from "./calculations";
import { analyzePricing, type PricingAnalysis } from "./analysis";

interface Row extends ProductInput {
  id: number;
  position: number;
}

function N(v: number, decimals = 3) {
  return v.toFixed(decimals);
}

// ── Report palette — the same brand ramp the on-screen charts use ───────────
// Costs on a graduated grey ramp; profit is the brand red; tax is coral (a
// pass-through, not margin); revenue is charcoal.
const P = {
  ink: "#1C1C1E",
  charcoal: "#2B2B2B",
  graphite: "#606060",
  red: "#E2231A",
  tax: "#F08A84",
  base: "#4A4A4D",
  ship: "#77777C",
  customs: "#C4C4C4",
  landed: "#262628",
  preTax: "#606060",
  line: "#ECECEC",
  soft: "#F6F6F6",
};

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ─── CSV Export ────────────────────────────────────────────────────────────────

export function exportToCsv(
  rows: Row[],
  constants: Constants,
  projectName: string,
  manufacturerName: string,
  targetCurrency = "JOD",
  responsiblePerson?: string | null
) {
  const calculated = rows.map((r) => ({ ...r, ...calculateRow(r, constants) }));
  const totals = calculateTotals(calculated);
  const cur = targetCurrency;

  const headers = [
    "#",
    "Item Model",
    "USD Price /unit",
    "USD Price Total",
    "Qty",
    `${cur} Price /unit`,
    `${cur} Price Total`,
    "Shipping /unit",
    "Shipping Total",
    "Customs /unit",
    "Customs Total",
    "Landed Cost /unit",
    "Landed Cost Total",
    "Profit /unit",
    "Profit Total",
    "Pre-Tax Price /unit",
    "Pre-Tax Price Total",
    "Tax /unit",
    "Tax Total",
    "Final Price /unit",
    "Final Price Total",
  ];

  const dataRows = calculated.map((row) => [
    row.position,
    `"${row.itemModel.replace(/"/g, '""')}"`,
    N(row.priceUsd),
    N(row.usdTotal),
    row.quantity,
    N(row.jodPrice),
    N(row.jodPriceTotal),
    N(row.shipping),
    N(row.shippingTotal),
    N(row.customs),
    N(row.customsTotal),
    N(row.landedCost),
    N(row.landedCostTotal),
    N(row.profit),
    N(row.profitTotal),
    N(row.preTaxPrice),
    N(row.preTaxPriceTotal),
    N(row.tax),
    N(row.taxTotal),
    N(row.finalPrice),
    N(row.finalPriceTotal),
  ]);

  const totalRow = [
    "",
    "TOTALS",
    "",
    N(totals.usdTotal),
    "",
    "",
    N(totals.jodPriceTotal),
    "",
    N(totals.shippingTotal),
    "",
    N(totals.customsTotal),
    "",
    N(totals.landedCostTotal),
    "",
    N(totals.profitTotal),
    "",
    N(totals.preTaxPriceTotal),
    "",
    N(totals.taxTotal),
    "",
    N(totals.finalPriceTotal),
  ];

  const constantsBlock = [
    [""],
    ["Settings"],
    [`Currency Rate,${constants.currencyRate}`],
    [`Shipping Rate,${(constants.shippingRate * 100).toFixed(2)}%`],
    [`Customs Rate,${(constants.customsRate * 100).toFixed(2)}%`],
    [`Profit Margin,${(constants.profitMargin * 100).toFixed(2)}%`],
    [`Tax Rate,${(constants.taxRate * 100).toFixed(2)}%`],
  ];

  const csvLines = [
    `"${manufacturerName} – ${projectName}"`,
    ...(responsiblePerson ? [`"Responsible: ${responsiblePerson}"`] : []),
    `"Exported: ${new Date().toLocaleString()}"`,
    "",
    headers.join(","),
    ...dataRows.map((r) => r.join(",")),
    totalRow.join(","),
    ...constantsBlock.map((r) => r.join(",")),
  ];

  const csv = csvLines.join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${manufacturerName}-${projectName}-${new Date().toISOString().slice(0, 10)}.csv`
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9._-]/g, "");
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Inline SVG charts (so the PDF carries the visual analysis, not just text) ──

const FONT = `Inter, "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, Arial, sans-serif`;

function short(v: number): string {
  if (Math.abs(v) >= 1000) return (v / 1000).toFixed(1) + "k";
  return v.toFixed(0);
}
function whole(v: number): string {
  return Math.round(v).toLocaleString("en-US");
}

/** Floating-bar waterfall: base → final revenue, with step lines between bars. */
function waterfallSvg(a: PricingAnalysis, cur: string): string {
  const W = 640, H = 236, mL = 46, mR = 10, mT = 20, mB = 30;
  const pw = W - mL - mR, ph = H - mT - mB;
  const max = a.revenue || 1;
  const y = (v: number) => mT + ph * (1 - v / max);
  const bars = [
    { name: `${cur} base`, base: 0, value: a.jodBase, color: P.base },
    { name: "Shipping", base: a.jodBase, value: a.shipping, color: P.ship },
    { name: "Customs", base: a.jodBase + a.shipping, value: a.customs, color: P.customs },
    { name: "Landed cost", base: 0, value: a.landedCost, color: P.landed },
    { name: "Profit", base: a.landedCost, value: a.profit, color: P.red },
    { name: "Tax", base: a.preTax, value: a.tax, color: P.tax },
    { name: "Revenue", base: 0, value: a.revenue, color: P.ink },
  ];
  const slot = pw / bars.length;
  const bw = Math.min(56, slot * 0.44);
  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const gy = y(max * f).toFixed(1);
      return `<line x1="${mL}" y1="${gy}" x2="${W - mR}" y2="${gy}" stroke="${f === 0 ? "#D6D6D6" : P.line}"/><text x="${mL - 6}" y="${(Number(gy) + 3).toFixed(1)}" text-anchor="end" font-size="8" fill="#8A8A8E">${short(max * f)}</text>`;
    })
    .join("");
  // Step lines: from the top of one bar to the start of the next.
  const steps = bars
    .slice(0, -1)
    .map((b, i) => {
      const x1 = mL + slot * i + slot / 2 + bw / 2;
      const x2 = mL + slot * (i + 1) + slot / 2 - bw / 2;
      const ly = y(b.base + b.value).toFixed(1);
      return `<line x1="${x1.toFixed(1)}" y1="${ly}" x2="${x2.toFixed(1)}" y2="${ly}" stroke="#9A9AA0" stroke-dasharray="3 3"/>`;
    })
    .join("");
  const barsSvg = bars
    .map((b, i) => {
      const cx = mL + slot * i + slot / 2;
      const top = y(b.base + b.value);
      const hgt = Math.max(1, y(b.base) - top);
      return `<rect x="${(cx - bw / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${hgt.toFixed(1)}" rx="3" fill="${b.color}"/><text x="${cx.toFixed(1)}" y="${(top - 5).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="700" fill="${P.charcoal}">${whole(b.value)}</text><text x="${cx.toFixed(1)}" y="${(H - mB + 15).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" fill="${P.graphite}">${esc(b.name)}</text>`;
    })
    .join("");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;font-family:${FONT}">${grid}${steps}${barsSvg}</svg>`;
}

/** Revenue-composition donut via stroke-dasharray arcs. */
function donutSvg(a: PricingAnalysis, cur: string): string {
  const segs = [
    { label: `${cur} base`, value: a.jodBase, color: P.base },
    { label: "Shipping", value: a.shipping, color: P.ship },
    { label: "Customs", value: a.customs, color: P.customs },
    { label: "Profit", value: a.profit, color: P.red },
    { label: "Tax", value: a.tax, color: P.tax },
  ];
  const total = a.revenue || 1;
  const cx = 90, cy = 90, r = 60, sw = 22;
  const circ = 2 * Math.PI * r;
  let off = 0;
  const arcs = segs
    .map((s) => {
      const len = (s.value / total) * circ;
      const el = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${s.color}" stroke-width="${sw}" stroke-dasharray="${len.toFixed(2)} ${(circ - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>`;
      off += len;
      return el;
    })
    .join("");
  const legend = segs
    .map((s) => {
      const pct = ((s.value / total) * 100).toFixed(1);
      return `<span class="lg"><i style="background:${s.color}"></i>${esc(s.label)} <b>${pct}%</b></span>`;
    })
    .join("");
  return `<svg viewBox="0 0 180 180" width="160" height="160" style="display:block;margin:0 auto;font-family:${FONT}">${arcs}<text x="${cx}" y="${cy - 8}" text-anchor="middle" font-size="7.5" font-weight="700" letter-spacing="0.08em" fill="#8A8A8E">REVENUE</text><text x="${cx}" y="${cy + 9}" text-anchor="middle" font-size="17" font-weight="800" fill="${P.charcoal}">${short(a.revenue)}</text><text x="${cx}" y="${cy + 21}" text-anchor="middle" font-size="8" fill="#8A8A8E">${esc(cur)}</text></svg><div class="legend center">${legend}</div>`;
}

/** Pareto: revenue bars (desc) + cumulative % line, both on one scale. */
function paretoSvg(a: PricingAnalysis): string {
  const W = 640, H = 236, mL = 46, mR = 38, mT = 20, mB = 30;
  const pw = W - mL - mR, ph = H - mT - mB;
  const data = a.contributions;
  // Left axis runs 0 → total revenue so the 100 % on the right lines up with
  // the full height: a bar and the line can be read against the same grid.
  const total = a.revenue || 1;
  const yRev = (v: number) => mT + ph * (1 - v / total);
  const yCum = (p: number) => mT + ph * (1 - p / 100);
  const slot = pw / Math.max(1, data.length);
  const bw = Math.min(46, slot * 0.5);
  const grid = [0, 25, 50, 75, 100]
    .map((p) => {
      const gy = yCum(p).toFixed(1);
      return `<line x1="${mL}" y1="${gy}" x2="${W - mR}" y2="${gy}" stroke="${p === 0 ? "#D6D6D6" : P.line}"/><text x="${mL - 6}" y="${(Number(gy) + 3).toFixed(1)}" text-anchor="end" font-size="8" fill="#8A8A8E">${short((total * p) / 100)}</text><text x="${W - mR + 6}" y="${(Number(gy) + 3).toFixed(1)}" font-size="8" fill="#8A8A8E">${p}%</text>`;
    })
    .join("");
  const ref = `<line x1="${mL}" y1="${yCum(80).toFixed(1)}" x2="${W - mR}" y2="${yCum(80).toFixed(1)}" stroke="${P.red}" stroke-opacity="0.45" stroke-dasharray="4 3"/><text x="${W - mR - 4}" y="${(yCum(80) - 4).toFixed(1)}" text-anchor="end" font-size="7.5" font-weight="700" fill="${P.red}">80%</text>`;
  const maxChars = Math.max(6, Math.floor(slot / 5.2));
  const bars = data
    .map((c, i) => {
      const cx = mL + slot * i + slot / 2;
      const top = yRev(c.revenue);
      const name = c.name.length > maxChars ? c.name.slice(0, maxChars - 1) + "…" : c.name;
      return `<rect x="${(cx - bw / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, yRev(0) - top).toFixed(1)}" rx="3" fill="${P.landed}"/><text x="${cx.toFixed(1)}" y="${(H - mB + 15).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" fill="${P.graphite}">${esc(name)}</text>`;
    })
    .join("");
  const pts = data
    .map((c, i) => `${(mL + slot * i + slot / 2).toFixed(1)},${yCum(c.cumulativePct).toFixed(1)}`)
    .join(" ");
  const dots = data
    .map((c, i) => {
      const cx = (mL + slot * i + slot / 2).toFixed(1);
      const cy = yCum(c.cumulativePct);
      return `<circle cx="${cx}" cy="${cy.toFixed(1)}" r="3" fill="#fff" stroke="${P.red}" stroke-width="1.6"/><text x="${cx}" y="${(cy - 7).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="700" fill="${P.red}">${c.cumulativePct.toFixed(0)}%</text>`;
    })
    .join("");
  const line = data.length
    ? `<polyline points="${pts}" fill="none" stroke="${P.red}" stroke-width="1.8" stroke-linejoin="round"/>${dots}`
    : "";
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;font-family:${FONT}">${grid}${ref}${bars}${line}</svg>`;
}

// ─── Chart section for print ──────────────────────────────────────────────────

function buildChartsHtml(rows: Row[], constants: Constants, cur: string): string {
  const a = analyzePricing(rows, constants);
  if (!a) return "";
  const fmt3 = (v: number) =>
    v.toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

  // KPI strip — profit and margin carry the one red accent.
  const kpis = [
    { label: "Total revenue", value: fmt3(a.revenue), unit: cur, red: false },
    { label: "Total landed cost", value: fmt3(a.landedCost), unit: cur, red: false },
    { label: "Gross profit", value: fmt3(a.profit), unit: cur, red: true },
    { label: "Net margin", value: a.marginPct.toFixed(1), unit: "%", red: true },
  ];
  const kpiHtml = kpis
    .map(
      (k) => `
      <div class="cell">
        <div class="lbl">${k.label}</div>
        <div class="kpi${k.red ? " red" : ""}">${k.value} <span>${esc(k.unit)}</span></div>
      </div>`,
    )
    .join("");

  // Key ratios, in plain words.
  const ratios = [
    { label: "Markup on cost", value: `${a.markupPct.toFixed(2)}%` },
    { label: "Cost ratio", value: `${a.costRatioPct.toFixed(2)}%` },
    { label: "Effective tax", value: `${a.effTaxPct.toFixed(2)}%` },
    { label: "Avg unit revenue", value: fmt3(a.avgUnitRevenue) },
    { label: "Revenue in top 2", value: `${a.top2Pct.toFixed(1)}%` },
  ];
  const ratioHtml = ratios
    .map(
      (r) => `
      <div class="cell">
        <div class="lbl">${r.label}</div>
        <div class="val">${r.value}</div>
      </div>`,
    )
    .join("");

  // Written commentary.
  const commentaryHtml = a.insights.map((t) => `<li>${esc(t)}</li>`).join("");

  // Component ledger (exact amount + % of revenue).
  const ledger = [
    { label: `${cur} base`, color: P.base, amt: a.jodBase, share: a.comp.base },
    { label: "Shipping", color: P.ship, amt: a.shipping, share: a.comp.shipping },
    { label: "Customs", color: P.customs, amt: a.customs, share: a.comp.customs },
    { label: "Profit", color: P.red, amt: a.profit, share: a.comp.profit },
    { label: "Tax", color: P.tax, amt: a.tax, share: a.comp.tax },
    { label: "Revenue", color: P.ink, amt: a.revenue, share: 100, strong: true },
  ];
  const ledgerRows = ledger
    .map(
      (l) => `
      <tr${l.strong ? ' class="strong"' : ""}>
        <td><i style="background:${l.color}"></i>${esc(l.label)}</td>
        <td class="r">${fmt3(l.amt)}</td>
        <td class="r muted">${l.share.toFixed(1)}%</td>
      </tr>`,
    )
    .join("");

  const wfLegend = [
    { label: "Cost steps", color: P.ship },
    { label: "Totals", color: P.landed },
    { label: "Profit", color: P.red },
    { label: "Tax", color: P.tax },
  ]
    .map((l) => `<span class="lg"><i style="background:${l.color}"></i>${l.label}</span>`)
    .join("");
  const paretoLegend = `<span class="lg"><i style="background:${P.landed}"></i>Revenue per product</span><span class="lg"><i class="ln"></i>Running share of revenue</span>`;

  const panel = (title: string, note: string, inner: string, flex = 1) =>
    `<div class="panel" style="flex:${flex}">
      <div class="panel-title">${title}</div>
      <div class="panel-note">${note}</div>${inner}</div>`;

  return `
  <div class="analysis-section">
    <div class="section-title"><span class="tick"></span>Result analysis</div>

    <div class="strip kpis">${kpiHtml}</div>
    <div class="strip ratios">${ratioHtml}</div>

    <div class="row">
      ${panel("Cost buildup", `How the ${esc(cur)} base grows into the final revenue`, waterfallSvg(a, cur) + `<div class="legend">${wfLegend}</div>`, 1.7)}
      ${panel("Revenue composition", "Share of each part in the final revenue", donutSvg(a, cur), 1)}
    </div>

    <div class="row">
      ${panel(
        "Component ledger",
        `Exact ${esc(cur)} and share of revenue`,
        `<table class="ledger"><thead><tr><th>Component</th><th class="r">${esc(cur)}</th><th class="r">% of revenue</th></tr></thead><tbody>${ledgerRows}</tbody></table>`,
        1,
      )}
      ${panel("Revenue by product", "Largest first · the line shows the running share", paretoSvg(a) + `<div class="legend">${paretoLegend}</div>`, 1.7)}
    </div>

    <div class="panel keep">
      <div class="panel-title">Analysis &amp; commentary</div>
      <ul class="notes">${commentaryHtml}</ul>
    </div>
  </div>`;
}

// ─── Print / PDF Export ────────────────────────────────────────────────────────

export function exportToPrint(
  rows: Row[],
  constants: Constants,
  projectName: string,
  manufacturerName: string,
  targetCurrency = "JOD",
  responsiblePerson?: string | null
) {
  const cur = esc(targetCurrency);
  const activeRows = rows.filter((r) => r.priceUsd > 0 && r.itemModel);
  const calculated = rows.map((r) => ({ ...r, ...calculateRow(r, constants) }));
  const totals = calculateTotals(calculated);
  const chartsHtml = activeRows.length > 0 ? buildChartsHtml(rows, constants, targetCurrency) : "";
  const maker = esc(manufacturerName);
  const project = esc(projectName || "");
  const owner = esc(responsiblePerson || "");
  const now = new Date();
  const logoUrl = `${window.location.origin}/logo.png`;

  const fmt = (v: number) =>
    v.toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

  const colGroups = [
    { label: `${cur} price`, unit: "jodPrice", total: "jodPriceTotal" },
    { label: "Shipping", unit: "shipping", total: "shippingTotal" },
    { label: "Customs", unit: "customs", total: "customsTotal" },
    { label: "Landed cost", unit: "landedCost", total: "landedCostTotal", highlight: true },
    { label: "Profit", unit: "profit", total: "profitTotal", profit: true },
    { label: "Pre-tax", unit: "preTaxPrice", total: "preTaxPriceTotal" },
    { label: "Tax", unit: "tax", total: "taxTotal" },
    { label: "Final price", unit: "finalPrice", total: "finalPriceTotal", final: true },
  ] as Array<{ label: string; unit: string; total: string; highlight?: boolean; profit?: boolean; final?: boolean }>;

  const groupClass = (c: (typeof colGroups)[number]) =>
    c.final ? " g-final" : c.highlight ? " g-hl" : c.profit ? " g-profit" : "";

  const headerCells = colGroups
    .map((c) => `<th colspan="2" class="grp${groupClass(c)}">${c.label}</th>`)
    .join("");

  const subHeaderCells = colGroups
    .map((c) => `<th class="sub${groupClass(c)}">unit</th><th class="sub${groupClass(c)}">total</th>`)
    .join("");

  const dataRows = calculated
    .map((row) => {
      const cells = colGroups
        .map(
          (c) => `
        <td class="num${groupClass(c)}">${row.priceUsd ? fmt((row as any)[c.unit]) : "—"}</td>
        <td class="num tot${groupClass(c)}">${row.priceUsd ? fmt((row as any)[c.total]) : "—"}</td>`
        )
        .join("");
      return `<tr>
        <td class="num center muted">${row.position}</td>
        <td class="model">${esc(row.itemModel || "—")}</td>
        <td class="num">${fmt(row.priceUsd)}</td>
        <td class="num tot">${row.priceUsd ? fmt(row.usdTotal) : "—"}</td>
        <td class="num center">${row.quantity}</td>
        ${cells}
      </tr>`;
    })
    .join("");

  const totalCells = colGroups
    .map(
      (c) => `
    <td></td>
    <td class="num${c.final ? " grand" : ""}">${fmt((totals as any)[c.total])}</td>`
    )
    .join("");

  const pct = (v: number) => `${(v * 100).toFixed(2)}%`;

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${maker} – ${project}</title>
  <style>
    @page { size: A4 landscape; margin: 11mm 10mm 12mm 10mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      font-family: ${FONT};
      font-size: 9px;
      color: ${P.charcoal};
      background: #fff;
      width: 100%;
      font-variant-numeric: tabular-nums;
      -webkit-print-color-adjust: exact; print-color-adjust: exact;
    }
    @media screen {
      body { background: #EFEFEF; }
      .page { max-width: 1120px; margin: 0 auto 32px; background: #fff; padding: 28px 30px 22px; border-radius: 18px; box-shadow: 0 18px 40px -24px rgba(0,0,0,.35); }
    }
    @media print {
      .no-print { display: none !important; }
      /* A4 landscape is narrower than a screen: smaller figures so every
         total fits its column. */
      .lines th, .lines td { font-size: 7.3px !important; padding: 3px 2.5px !important; }
      .lines thead th.grp { font-size: 7.3px !important; }
      .lines thead th.sub { font-size: 6.3px !important; }
      table { page-break-inside: auto; }
      tr { page-break-inside: avoid; page-break-after: auto; }
      thead { display: table-header-group; }
      tfoot { display: table-footer-group; }
    }

    /* ── Screen toolbar ── */
    .bar { position: sticky; top: 0; z-index: 5; display: flex; justify-content: center; gap: 8px; padding: 14px 0; background: rgba(239,239,239,.9); backdrop-filter: blur(8px); }
    .btn { display: inline-flex; align-items: center; gap: 6px; border: 0; border-radius: 999px; padding: 10px 20px; font: 600 13px ${FONT}; cursor: pointer; background: ${P.charcoal}; color: #fff; box-shadow: 0 8px 18px -10px rgba(0,0,0,.6); }
    .btn:hover { background: ${P.red}; }

    /* ── Header ── */
    .head { display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; padding-bottom: 12px; }
    .head img { height: 30px; display: block; }
    .eyebrow { display: flex; align-items: center; gap: 6px; font-size: 8.5px; font-weight: 800; letter-spacing: .16em; text-transform: uppercase; color: ${P.red}; margin-bottom: 4px; }
    .ticks { display: inline-flex; gap: 2px; }
    .ticks i { width: 3px; height: 10px; border-radius: 2px; background: ${P.red}; transform: skewX(-18deg); display: block; }
    .title { font-size: 19px; font-weight: 800; letter-spacing: -.01em; color: ${P.ink}; }
    .title span { color: ${P.graphite}; font-weight: 600; }
    .meta { text-align: right; font-size: 8.5px; color: ${P.graphite}; line-height: 1.6; }
    .rule { height: 3px; border-radius: 3px; background: linear-gradient(90deg, ${P.red} 0 64px, ${P.charcoal} 64px); margin-bottom: 16px; }

    /* ── Section titles ── */
    .section-title { display: flex; align-items: center; gap: 7px; font-size: 9px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; color: ${P.ink}; margin: 0 0 8px; }
    .tick { width: 3px; height: 11px; border-radius: 2px; background: ${P.red}; display: inline-block; }

    /* ── Strips (one rounded box, cells split by hairlines) ── */
    .strip { display: flex; border: 1px solid ${P.line}; border-radius: 12px; background: #fff; margin-bottom: 12px; overflow: hidden; }
    .strip .cell { flex: 1; min-width: 0; padding: 9px 14px; border-left: 1px solid ${P.line}; }
    .strip .cell:first-child { border-left: 0; }
    .strip.soft { background: ${P.soft}; }
    .lbl { font-size: 7.5px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: #8A8A8E; margin-bottom: 3px; }
    .val { font-size: 11.5px; font-weight: 700; color: ${P.ink}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .note { font-size: 7.5px; color: #8A8A8E; margin-top: 1px; }
    .kpi { font-size: 15px; font-weight: 800; color: ${P.ink}; letter-spacing: -.01em; }
    .kpi span { font-size: 9px; font-weight: 600; color: #8A8A8E; }
    .kpi.red { color: ${P.red}; }

    /* ── Product table ── */
    table.lines { width: 100%; border-collapse: separate; border-spacing: 0; table-layout: fixed; border: 1px solid ${P.line}; border-radius: 12px; overflow: hidden; }
    .lines th, .lines td { padding: 4px 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; border-bottom: 1px solid ${P.line}; font-size: 8.3px; }
    .lines thead th { background: ${P.charcoal}; color: #fff; font-weight: 700; text-align: center; border-bottom: 0; }
    .lines thead th.grp { font-size: 8px; letter-spacing: .04em; border-left: 1px solid rgba(255,255,255,.12); }
    .lines thead th.sub { background: #3A3A3C; color: rgba(255,255,255,.65); font-size: 7px; font-weight: 600; text-transform: uppercase; letter-spacing: .08em; }
    .lines thead th.g-final { background: ${P.red}; }
    .lines thead th.sub.g-final { background: #C81E16; color: rgba(255,255,255,.8); }
    .lines td.num { text-align: right; text-overflow: clip; }
    .lines td.center { text-align: center; }
    .lines td.model { text-align: left; font-weight: 600; color: ${P.ink}; }
    .lines td.tot { color: ${P.graphite}; }
    .lines td.muted, .muted { color: #8A8A8E; }
    .lines td.g-hl { background: #F7F7F7; }
    .lines td.g-profit { color: ${P.red}; }
    .lines td.g-final { background: #FDF2F1; color: ${P.ink}; font-weight: 700; }
    .lines tbody tr:nth-child(even) td { background-color: #FBFBFB; }
    .lines tbody tr:nth-child(even) td.g-final { background: #FBEDEC; }
    .lines tfoot td { background: ${P.ink}; color: #fff; font-weight: 800; border-bottom: 0; font-size: 8.5px; padding: 6px 5px; }
    .lines tfoot td.grand { background: ${P.red}; }

    /* ── Analysis panels ── */
    .analysis-section { margin-top: 18px; }
    .row { display: flex; gap: 10px; align-items: stretch; margin-bottom: 10px; page-break-inside: avoid; }
    .panel { border: 1px solid ${P.line}; border-radius: 12px; background: #fff; padding: 11px 13px; min-width: 0; }
    .panel.keep { page-break-inside: avoid; }
    .panel-title { font-size: 10px; font-weight: 800; color: ${P.ink}; }
    .panel-note { font-size: 8px; color: #8A8A8E; margin: 1px 0 8px; }
    .legend { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-top: 6px; }
    .legend.center { justify-content: center; }
    .lg { display: inline-flex; align-items: center; gap: 4px; font-size: 8px; color: ${P.graphite}; }
    .lg i { width: 8px; height: 8px; border-radius: 2px; display: inline-block; }
    .lg i.ln { width: 14px; height: 2px; border-radius: 2px; background: ${P.red}; }
    .lg b { color: ${P.ink}; }
    table.ledger { width: 100%; border-collapse: collapse; font-size: 8.8px; }
    .ledger th { font-size: 7.5px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #8A8A8E; text-align: left; padding: 3px 6px 5px; border-bottom: 1px solid ${P.line}; }
    .ledger td { padding: 5px 6px; border-bottom: 1px solid #F3F3F3; color: ${P.charcoal}; }
    .ledger td i { width: 8px; height: 8px; border-radius: 2px; display: inline-block; margin-right: 6px; vertical-align: -1px; }
    .ledger .r { text-align: right; }
    .ledger tr.strong td { font-weight: 800; color: ${P.ink}; border-top: 1.5px solid ${P.charcoal}; border-bottom: 0; }
    ul.notes { list-style: none; columns: 2; column-gap: 22px; font-size: 9.2px; color: ${P.charcoal}; margin-top: 6px; }
    ul.notes li { position: relative; padding-left: 12px; margin-bottom: 6px; line-height: 1.5; break-inside: avoid; }
    ul.notes li::before { content: ""; position: absolute; left: 0; top: 5px; width: 5px; height: 5px; border-radius: 50%; background: ${P.red}; }

    /* ── Footer ── */
    .footer { margin-top: 14px; padding-top: 8px; border-top: 1px solid ${P.line}; display: flex; justify-content: space-between; font-size: 7.8px; color: #8A8A8E; }
  </style>
</head>
<body>
  <div class="bar no-print"><button class="btn" onclick="window.print()">Print / Save as PDF</button></div>
  <div class="page">
    <div class="head">
      <div>
        <img src="${logoUrl}" alt="MagicTech" onerror="this.style.display='none'" />
      </div>
      <div class="meta">
        <div class="eyebrow" style="justify-content:flex-end"><span class="ticks"><i></i><i></i></span>Pricing report</div>
        <div class="title">${maker}${project ? ` <span>· ${project}</span>` : ""}</div>
        ${now.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })} · ${now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
      </div>
    </div>
    <div class="rule"></div>

    <div class="section-title"><span class="tick"></span>Project</div>
    <div class="strip">
      <div class="cell"><div class="lbl">Project</div><div class="val">${project || "—"}</div></div>
      <div class="cell"><div class="lbl">Manufacturer</div><div class="val">${maker}</div></div>
      <div class="cell"><div class="lbl">Responsible</div><div class="val">${owner || "—"}</div></div>
      <div class="cell"><div class="lbl">Currency</div><div class="val">${cur}</div></div>
      <div class="cell"><div class="lbl">Product lines</div><div class="val">${calculated.length}</div></div>
    </div>

    <div class="section-title"><span class="tick"></span>Fixed factors</div>
    <div class="strip soft">
      <div class="cell"><div class="lbl">Currency rate</div><div class="val">${constants.currencyRate}</div><div class="note">1 USD → ${cur}</div></div>
      <div class="cell"><div class="lbl">Shipping</div><div class="val">${pct(constants.shippingRate)}</div><div class="note">of local price</div></div>
      <div class="cell"><div class="lbl">Customs</div><div class="val">${pct(constants.customsRate)}</div><div class="note">of local + shipping</div></div>
      <div class="cell"><div class="lbl">Profit margin</div><div class="val" style="color:${P.red}">${pct(constants.profitMargin)}</div><div class="note">on landed cost</div></div>
      <div class="cell"><div class="lbl">Tax rate</div><div class="val">${pct(constants.taxRate)}</div><div class="note">on pre-tax price</div></div>
    </div>

    <div class="section-title"><span class="tick"></span>Product lines</div>
    <table class="lines">
      <colgroup>
        <col style="width:20px">
        <col style="width:96px">
        <col>
        <col>
        <col style="width:24px">
        ${colGroups.map(() => `<col><col>`).join("")}
      </colgroup>
      <thead>
        <tr>
          <th rowspan="2">#</th>
          <th rowspan="2" style="text-align:left;">Item model</th>
          <th colspan="2" class="grp">USD price</th>
          <th rowspan="2">Qty</th>
          ${headerCells}
        </tr>
        <tr>
          <th class="sub">unit</th>
          <th class="sub">total</th>
          ${subHeaderCells}
        </tr>
      </thead>
      <tbody>${dataRows}</tbody>
      <tfoot>
        <tr>
          <td colspan="2" style="text-align:left;letter-spacing:.1em;">TOTALS</td>
          <td></td>
          <td class="num">${fmt(totals.usdTotal)}</td>
          <td></td>
          ${totalCells}
        </tr>
      </tfoot>
    </table>

    ${chartsHtml}

    <div class="footer"><span>MagicTech · Pricing report</span><span>${now.toLocaleDateString()} · All amounts in ${cur}</span></div>
  </div>
</body>
</html>`;

  const win = window.open("", "_blank");
  if (win) {
    win.document.write(html);
    win.document.close();
  }
}
