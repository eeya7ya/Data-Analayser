"use client";

/**
 * Admin → Team report. How many quotations each person created in a year and
 * since the app started, as a ranked board with a top-three podium. Exports
 * to CSV and prints to a clean one-page report (Save as PDF from the print
 * dialog).
 */

import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Download, FileText, Printer, Trophy, Users } from "@/lib/icons";
import Spinner from "@/components/Spinner";
import { BRAND } from "@/components/dashboard/kit";
import { CardHead, EmptyLine, GHOST_BTN, Glass, PRIMARY_BTN, Segmented, StatStrip } from "@/components/dashboard/glass";
import type { AchievementPerson, AchievementReport } from "@/lib/achievements";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function initial(name: string): string {
  return (name.trim()[0] || "?").toUpperCase();
}

export default function AchievementsPanel() {
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [data, setData] = useState<AchievementReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (y: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/achievements?year=${y}`, { cache: "no-store" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
      setData(body as AchievementReport);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(year);
  }, [year, load]);

  const people = data?.people ?? [];
  const maxYear = Math.max(1, ...people.map((p) => p.year));
  const maxMonth = Math.max(1, ...people.flatMap((p) => p.months));
  const monthTotals = MONTHS.map((_, i) => people.reduce((s, p) => s + p.months[i], 0));
  const bestMonthIdx = monthTotals.reduce((b, v, i) => (v > monthTotals[b] ? i : b), 0);
  const years = data?.years ?? [year];

  return (
    <div className="space-y-5">
      <Glass className="p-5 sm:p-6">
        <CardHead
          icon={Trophy}
          tone="red"
          title="Quotations created, per person"
          sub="Each quotation number counts once. Drafts and revisions are shown apart."
          right={
            <div className="flex flex-wrap items-center gap-2">
              {years.length <= 4 ? (
                <Segmented
                  value={String(year)}
                  options={years.map((y) => ({ value: String(y), label: String(y) }))}
                  onChange={(v) => setYear(Number(v))}
                />
              ) : (
                <label className="inline-flex items-center gap-2 rounded-xl border border-magic-line bg-white px-3 py-1.5 text-xs font-semibold text-magic-charcoal shadow-mt-card">
                  <CalendarDays className="h-4 w-4 text-magic-red" />
                  <select
                    value={year}
                    onChange={(e) => setYear(Number(e.target.value))}
                    className="bg-transparent outline-none"
                    aria-label="Year"
                  >
                    {years.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button type="button" disabled={!data} onClick={() => data && exportCsv(data)} className={`${GHOST_BTN} !py-2 disabled:opacity-50`}>
                <Download className="h-4 w-4" /> Export CSV
              </button>
              <button type="button" disabled={!data} onClick={() => data && printReport(data)} className={`${PRIMARY_BTN} !py-2 disabled:opacity-50`}>
                <Printer className="h-4 w-4" /> Print / PDF
              </button>
            </div>
          }
        />
      </Glass>

      {error && (
        <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
      )}

      {loading && !data ? (
        <div className="flex h-48 items-center justify-center">
          <Spinner size={22} label="Building the report…" />
        </div>
      ) : data ? (
        <>
          <StatStrip
            cells={[
              { label: `Quotations in ${data.year}`, value: data.totals.year, icon: FileText, red: true, spark: monthTotals },
              { label: "Since the start", value: data.totals.allTime, icon: Trophy },
              { label: "People", value: people.length, icon: Users },
              {
                label: `Best month of ${data.year}`,
                value: monthTotals[bestMonthIdx] > 0 ? `${MONTHS[bestMonthIdx]} · ${monthTotals[bestMonthIdx]}` : "—",
                icon: CalendarDays,
              },
            ]}
          />

          {people.length === 0 ? (
            <Glass className="p-6">
              <EmptyLine text="No quotations yet. Each person's count will show here once they create one." />
            </Glass>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {people.slice(0, 3).map((p, i) => (
                  <Podium key={p.id} p={p} rank={i + 1} year={data.year} maxMonth={maxMonth} />
                ))}
              </div>
              <RankTable people={people} year={data.year} maxYear={maxYear} maxMonth={maxMonth} />
              {data.idle > 0 && (
                <p className="px-1 text-xs text-magic-graphite">
                  {data.idle} {data.idle === 1 ? "person has" : "people have"} not created a quotation yet and {data.idle === 1 ? "is" : "are"} not listed.
                </p>
              )}
            </>
          )}
        </>
      ) : null}
    </div>
  );
}

/* ── pieces ────────────────────────────────────────────────────────────── */

const RANK_TONE: Record<number, string> = {
  1: "bg-gradient-to-b from-[#F2483F] to-[#B8140D] text-white shadow-[0_8px_18px_-8px_rgba(226,35,26,0.75)]",
  2: "bg-gradient-to-b from-[#3C3C3C] to-[#181818] text-white",
  3: "bg-white text-magic-charcoal ring-1 ring-black/10",
};

function MonthBars({ months, max, tall = false }: { months: number[]; max: number; tall?: boolean }) {
  const h = tall ? 40 : 22;
  return (
    <div className="flex items-end gap-[3px]" style={{ height: h }} aria-hidden>
      {months.map((m, i) => (
        <span
          key={i}
          title={`${MONTHS[i]}: ${m}`}
          className={`w-[7px] rounded-[2px] ${m > 0 ? "bg-magic-red" : "bg-black/[0.07]"}`}
          style={{ height: m > 0 ? Math.max(3, Math.round((m / max) * h)) : 3, opacity: m > 0 ? 0.45 + 0.55 * (m / max) : 1 }}
        />
      ))}
    </div>
  );
}

function Podium({ p, rank, year, maxMonth }: { p: AchievementPerson; rank: number; year: number; maxMonth: number }) {
  return (
    <Glass className="relative overflow-hidden p-5">
      <div className="flex items-center gap-3">
        <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${RANK_TONE[rank]}`}>{rank}</span>
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-magic-charcoal/90 text-sm font-semibold text-white">
          {initial(p.name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-magic-charcoal">{p.name}</p>
          <p className="truncate text-xs text-magic-graphite">{p.department ?? "No department"}</p>
        </div>
      </div>
      <div className="mt-5 flex items-end justify-between gap-3">
        <div>
          <p className="text-[40px] font-bold leading-none tracking-tight tabular-nums text-magic-charcoal">{p.year}</p>
          <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-magic-graphite">in {year}</p>
        </div>
        <MonthBars months={p.months} max={maxMonth} tall />
      </div>
      <div className="mt-4 flex flex-wrap gap-2 text-xs text-magic-graphite">
        <span className="rounded-full bg-white/80 px-3 py-1 ring-1 ring-black/[0.05]">
          All time <b className="font-semibold text-magic-charcoal">{p.allTime}</b>
        </span>
        <span className="rounded-full bg-white/80 px-3 py-1 ring-1 ring-black/[0.05]">
          Last <b className="font-semibold text-magic-charcoal">{fmtDate(p.lastAt)}</b>
        </span>
      </div>
    </Glass>
  );
}

function RankTable({ people, year, maxYear, maxMonth }: { people: AchievementPerson[]; year: number; maxYear: number; maxMonth: number }) {
  return (
    <Glass className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-black/[0.06] text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-magic-graphite">
              <th className="w-12 px-5 py-3">#</th>
              <th className="px-3 py-3">Person</th>
              <th className="hidden px-3 py-3 lg:table-cell">{year} by month</th>
              <th className="px-3 py-3">In {year}</th>
              <th className="px-3 py-3 text-right">All time</th>
              <th className="px-3 py-3 text-right">Revisions</th>
              <th className="px-5 py-3 text-right">Last quotation</th>
            </tr>
          </thead>
          <tbody>
            {people.map((p, i) => (
              <tr key={p.id} className="border-b border-black/[0.05] transition-colors last:border-0 hover:bg-white/60">
                <td className="px-5 py-3">
                  <span
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold ${
                      RANK_TONE[i + 1] ?? "bg-black/[0.05] text-magic-graphite"
                    }`}
                  >
                    {i + 1}
                  </span>
                </td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-magic-charcoal/90 text-xs font-semibold text-white">
                      {initial(p.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-magic-charcoal">{p.name}</p>
                      <p className="truncate text-xs text-magic-graphite">
                        {p.department ?? "No department"} · @{p.username}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="hidden px-3 py-3 lg:table-cell">
                  <MonthBars months={p.months} max={maxMonth} />
                </td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-3">
                    <span className="w-8 text-base font-bold tabular-nums text-magic-charcoal">{p.year}</span>
                    <div className="h-1.5 w-28 overflow-hidden rounded-full bg-black/[0.06]">
                      <div className="mt-bar-in h-full rounded-full bg-magic-red" style={{ width: `${(p.year / maxYear) * 100}%` }} />
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3 text-right font-semibold tabular-nums text-magic-charcoal">{p.allTime}</td>
                <td className="px-3 py-3 text-right tabular-nums text-magic-graphite">{p.revisions}</td>
                <td className="whitespace-nowrap px-5 py-3 text-right text-xs text-magic-graphite">{fmtDate(p.lastAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Glass>
  );
}

/* ── export / print ────────────────────────────────────────────────────── */

function exportCsv(r: AchievementReport) {
  const esc = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = ["Rank", "Name", "Username", "Department", `Quotations ${r.year}`, "All time", "Revisions", "Last quotation", ...MONTHS.map((m) => `${m} ${r.year}`)];
  const lines = r.people.map((p, i) =>
    [i + 1, p.name, p.username, p.department ?? "", p.year, p.allTime, p.revisions, p.lastAt ? p.lastAt.slice(0, 10) : "", ...p.months].map(esc).join(","),
  );
  const csv = "\uFEFF" + [head.map(esc).join(","), ...lines].join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `team-report-${r.year}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function printReport(r: AchievementReport) {
  const w = window.open("", "_blank", "width=1000,height=800");
  if (!w) return;
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
  const max = Math.max(1, ...r.people.map((p) => p.year));
  const rows = r.people
    .map(
      (p, i) => `<tr>
        <td class="rk"><span class="${i < 3 ? `r${i + 1}` : ""}">${i + 1}</span></td>
        <td><b>${esc(p.name)}</b><div class="sub">${esc(p.department ?? "No department")}</div></td>
        <td class="num"><b>${p.year}</b><div class="bar"><i style="width:${(p.year / max) * 100}%"></i></div></td>
        <td class="num">${p.allTime}</td>
        <td class="num muted">${p.revisions}</td>
        <td class="num muted">${esc(fmtDate(p.lastAt))}</td>
      </tr>`,
    )
    .join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Team report ${r.year}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #2B2B2B; margin: 0; }
    @media screen { body { max-width: 900px; margin: 32px auto; padding: 0 24px; } }
    header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid ${BRAND.red}; padding-bottom: 10px; }
    h1 { font-size: 22px; margin: 0; }
    .tick { display: inline-block; width: 5px; height: 14px; background: ${BRAND.red}; transform: skewX(-18deg); margin-right: 3px; border-radius: 1px; }
    .tick + .tick { opacity: .5; margin-right: 8px; }
    .meta { font-size: 11px; color: #606060; text-align: right; }
    .cards { display: flex; gap: 10px; margin: 16px 0; }
    .card { flex: 1; border: 1px solid #ECECEE; border-radius: 12px; padding: 10px 12px; }
    .card p { margin: 0; font-size: 10px; text-transform: uppercase; letter-spacing: .12em; color: #606060; }
    .card b { font-size: 22px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: .12em; color: #606060; border-bottom: 1px solid #ddd; padding: 8px 6px; }
    td { border-bottom: 1px solid #eee; padding: 7px 6px; vertical-align: middle; }
    .num { text-align: right; white-space: nowrap; }
    .muted { color: #606060; }
    .sub { font-size: 10px; color: #8A8A8A; }
    .rk span { display: inline-block; width: 22px; height: 22px; line-height: 22px; text-align: center; border-radius: 6px; background: #F4F4F5; font-weight: 700; font-size: 11px; }
    .rk .r1 { background: ${BRAND.red}; color: #fff; } .rk .r2 { background: #2B2B2B; color: #fff; } .rk .r3 { background: #fff; border: 1px solid #ccc; }
    .bar { height: 4px; background: #eee; border-radius: 4px; margin-top: 3px; width: 90px; margin-left: auto; }
    .bar i { display: block; height: 4px; background: ${BRAND.red}; border-radius: 4px; }
    footer { margin-top: 14px; font-size: 10px; color: #8A8A8A; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  </style></head><body>
  <header>
    <div><span class="tick"></span><span class="tick"></span><h1 style="display:inline">Team report · ${r.year}</h1>
      <div class="sub" style="margin-top:4px">Quotations created per person</div></div>
    <div class="meta">MagicTech<br/>Generated ${esc(new Date(r.generatedAt).toLocaleString("en-GB"))}</div>
  </header>
  <div class="cards">
    <div class="card"><p>Quotations in ${r.year}</p><b>${r.totals.year}</b></div>
    <div class="card"><p>Since the start</p><b>${r.totals.allTime}</b></div>
    <div class="card"><p>People</p><b>${r.people.length}</b></div>
  </div>
  <table><thead><tr><th>#</th><th>Person</th><th class="num">In ${r.year}</th><th class="num">All time</th><th class="num">Revisions</th><th class="num">Last quotation</th></tr></thead>
  <tbody>${rows || `<tr><td colspan="6" class="muted">No quotations yet.</td></tr>`}</tbody></table>
  <footer>Each quotation number counts once; drafts and revisions are listed apart. Deleted quotations are not counted.</footer>
  <script>window.onload = function () { setTimeout(function () { window.print(); }, 150); };</script>
  </body></html>`;
  w.document.open();
  w.document.write(html);
  w.document.close();
}

