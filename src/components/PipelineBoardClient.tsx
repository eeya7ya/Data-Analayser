"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  FileText,
  HardHat,
  Layers,
  PauseCircle,
  RefreshCw,
  Search,
  Send,
  TrendingUp,
  Trophy,
  Wallet,
  X,
  XCircle,
  type LucideIcon,
} from "@/lib/icons";
import PageLoader from "@/components/PageLoader";
import { IconTile } from "@/components/dashboard/kit";
import { GLASS } from "@/components/dashboard/glass";
import { type Stage, STAGE_PROBABILITY } from "@/lib/pipeline";

/**
 * Quote-to-Delivery pipeline — a single Kanban spanning the sale AND the
 * delivery, priced with each quotation's real BoQ total:
 *   1. Deal value is the engineered BoQ total, not a guess.
 *   2. The weighted forecast = Σ(BoQ value × win chance).
 *
 * Stages are derived server-side from the live workflow columns, so the board
 * always reflects reality. The one manual decision — the client outcome on a
 * deal that is with the client (Won / On hold / Lost) — is made here, by the
 * card's buttons or by dragging the card into the Won / On hold / Lost column.
 *
 * The board refreshes itself when the tab comes back into view, ignores
 * answers from requests that were overtaken by a newer one, and filters on the
 * client (search + "needs attention") without another round trip.
 */

interface DealCard {
  id: number;
  ref: string;
  projectName: string | null;
  clientName: string | null;
  ownerName: string | null;
  value: number;
  stage: Stage;
  probability: number;
  probabilityDrivers: string[];
  ageDays: number;
  action: string;
  attention: boolean;
  grossProfit: number;
  marginPct: number | null;
  markupPct: number | null;
  coverage: number;
}

interface BoardData {
  columns: Record<Stage, DealCard[]>;
  counts: Record<Stage, number>;
  metrics: {
    openValue: number;
    committedValue: number;
    deliveryValue: number;
    wonValue: number;
    weightedForecast: number;
    weightedGrossProfit: number;
    blendedMarginPct: number | null;
    markupPct: number | null;
    marginCoverage: number | null;
    winRate: number | null;
    leadsOpen: number;
    attentionCount: number;
    totalDeals: number;
  };
}

type Outcome = "accepted" | "held" | "rejected";

const COLUMNS: { key: Stage; label: string; icon: LucideIcon }[] = [
  { key: "quoting", label: "Quoting", icon: FileText },
  { key: "approved", label: "With client", icon: Send },
  { key: "won", label: "Won", icon: Trophy },
  { key: "held", label: "On hold", icon: PauseCircle },
  { key: "execution", label: "In execution", icon: HardHat },
  { key: "delivered", label: "Completed", icon: CheckCircle2 },
  { key: "lost", label: "Lost", icon: XCircle },
];

// Dragging a deal that is with the client onto one of these records the outcome.
const DROP_OUTCOME: Partial<Record<Stage, Outcome>> = {
  won: "accepted",
  held: "held",
  lost: "rejected",
};

const money = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
function fmtMoney(n: number): string {
  return money.format(Math.round(n || 0));
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function columnValue(cards: DealCard[]): number {
  return cards.reduce((a, c) => a + c.value, 0);
}

// Average win chance of a column, falling back to the stage base when empty.
function avgProbability(cards: DealCard[], stage: Stage): number {
  if (cards.length === 0) return STAGE_PROBABILITY[stage];
  return cards.reduce((a, c) => a + c.probability, 0) / cards.length;
}

// The SI base price already carries a healthy margin, so selling AT the SI base
// (0 %) is normal business — only pricing BELOW it is flagged red.
function markupTone(pct: number): string {
  if (pct < 0) return "bg-magic-red/10 text-magic-red";
  return "bg-black/[0.05] text-magic-graphite";
}

function matches(card: DealCard, q: string): boolean {
  if (!q) return true;
  return [card.projectName, card.clientName, card.ownerName, card.ref].some(
    (v) => v?.toLowerCase().includes(q),
  );
}

export default function PipelineBoardClient({
  readOnly = false,
}: {
  readOnly?: boolean;
}) {
  const [data, setData] = useState<BoardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<Stage | null>(null);
  const [query, setQuery] = useState("");
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [losing, setLosing] = useState<DealCard | null>(null);

  // Only the newest request may write the board: a slow answer that arrives
  // after a newer one must not overwrite fresher data.
  const seq = useRef(0);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    setRefreshing(true);
    try {
      const r = await fetch("/api/crm/pipeline-board", { cache: "no-store" });
      const d = (await r.json().catch(() => ({}))) as Partial<BoardData> & {
        error?: string;
      };
      if (mine !== seq.current) return;
      if (!r.ok || d.error || !d.columns || !d.metrics || !d.counts) {
        setError(d.error || `Could not load the pipeline (${r.status}).`);
      } else {
        setData(d as BoardData);
        setError(null);
      }
    } catch (e) {
      if (mine === seq.current) setError((e as Error).message);
    } finally {
      if (mine === seq.current) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
    // Come back to the tab → show what changed meanwhile.
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  const setOutcome = useCallback(
    async (id: number, outcome: Outcome, reason: string | null = null) => {
      setBusyId(id);
      try {
        const r = await fetch("/api/quotations/outcome", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, outcome, reason }),
        });
        const d = (await r.json().catch(() => ({}))) as { error?: string };
        if (!r.ok || d.error) {
          window.alert(d.error || "Could not update the deal.");
        } else {
          await load();
        }
      } catch (e) {
        window.alert((e as Error).message);
      } finally {
        setBusyId(null);
      }
    },
    [load],
  );

  // Lost always needs a reason, so it goes through the small dialog first.
  const decide = useCallback(
    (card: DealCard, outcome: Outcome) => {
      if (outcome === "rejected") setLosing(card);
      else void setOutcome(card.id, outcome);
    },
    [setOutcome],
  );

  const q = query.trim().toLowerCase();
  const columns = useMemo(() => {
    if (!data) return null;
    const out = {} as Record<Stage, DealCard[]>;
    for (const col of COLUMNS) {
      out[col.key] = (data.columns[col.key] ?? []).filter(
        (c) => matches(c, q) && (!attentionOnly || c.attention),
      );
    }
    return out;
  }, [data, q, attentionOnly]);

  if (!data || !columns) {
    if (error) return <ErrorCard message={error} onRetry={() => void load()} />;
    return <PageLoader fullScreen label="Loading your pipeline…" />;
  }

  const m = data.metrics;
  const filtering = q !== "" || attentionOnly;
  const awaiting = data.counts.quoting + data.counts.approved;
  const committed = data.counts.won + data.counts.held;
  const delivering = data.counts.execution + data.counts.delivered;
  const byId = new Map(
    COLUMNS.flatMap((c) => (data.columns[c.key] ?? []).map((d) => [d.id, d] as const)),
  );

  return (
    <div className="space-y-5">
      {/* Headline numbers: what's in play, what will likely close, what is
          won, and what is being delivered. */}
      <section className={`${GLASS} overflow-hidden`}>
        <div className="-mb-px -mr-px grid grid-cols-2 lg:grid-cols-4">
          <Kpi
            icon={Layers}
            red
            label="Open deals"
            value={fmtMoney(m.openValue)}
            hint={`${plural(awaiting, "deal")} awaiting a decision`}
          />
          <Kpi
            icon={TrendingUp}
            label="Expected to close"
            value={fmtMoney(m.weightedForecast)}
            hint="Each deal's value × its win chance"
          />
          <Kpi
            icon={Trophy}
            label="Won & on hold"
            value={fmtMoney(m.committedValue)}
            hint={`${plural(committed, "deal")} ready for execution`}
          />
          <Kpi
            icon={Wallet}
            label="In execution & completed"
            value={fmtMoney(m.deliveryValue)}
            hint={`${plural(delivering, "deal")} being delivered or done`}
          />
        </div>
      </section>

      {/* Tools: search, attention filter, quick facts, refresh. */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-magic-graphite/70" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search project, client, owner or ref…"
            className="w-full rounded-full border border-white/80 bg-white/75 py-2 pl-10 pr-4 text-[13px] text-magic-charcoal shadow-mt-card outline-none backdrop-blur-xl placeholder:text-magic-graphite/60 focus:border-black/15 focus:bg-white"
          />
        </label>

        {m.attentionCount > 0 && (
          <button
            type="button"
            onClick={() => setAttentionOnly((v) => !v)}
            aria-pressed={attentionOnly}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12px] font-semibold transition-colors ${
              attentionOnly
                ? "bg-magic-red text-white shadow-mt-red"
                : "border border-magic-red/25 bg-white/75 text-magic-red hover:bg-magic-red/[0.06]"
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            {m.attentionCount} need attention
          </button>
        )}

        <Link href="/leads" className={CHIP + " hover:text-magic-red"}>
          {plural(m.leadsOpen, "open lead")} →
        </Link>
        {m.winRate !== null && <span className={CHIP}>Win rate {m.winRate}%</span>}
        {m.markupPct !== null && (
          <span
            className={`${CHIP} ${m.markupPct < 0 ? "!border-magic-red/30 !text-magic-red" : ""}`}
            title={`How far above the System-Installer base price the pipeline is sold${
              m.marginCoverage !== null && m.marginCoverage < 100
                ? ` (based on the ${m.marginCoverage}% of value that carries an SI price)`
                : ""
            }. The SI base already includes a healthy margin, so 0% is not a loss.`}
          >
            <Coins className="h-3.5 w-3.5" />
            {m.markupPct >= 0 ? "+" : ""}
            {m.markupPct}% over SI base
          </span>
        )}
        <span className={CHIP}>{plural(m.totalDeals, "live deal")}</span>
        {readOnly && <span className={`${CHIP} !bg-black/[0.05]`}>Read-only</span>}

        <span className="hidden flex-1 sm:block" />
        <button
          type="button"
          onClick={() => void load()}
          disabled={refreshing}
          className={`${CHIP} hover:text-magic-charcoal disabled:opacity-60`}
          title="Load the latest deals"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && <ErrorCard message={error} onRetry={() => void load()} compact />}

      {/* Kanban */}
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
        {COLUMNS.map((col) => {
          const cards = columns[col.key];
          const isTarget = !readOnly && DROP_OUTCOME[col.key] !== undefined;
          const dragged = dragId !== null ? byId.get(dragId) : undefined;
          // Held deals can still be won or lost, but not "held" again.
          const canDrop =
            isTarget && !!dragged && !(col.key === "held" && dragged.stage === "held");
          const active = dragOver === col.key && canDrop;
          const value = columnValue(cards);
          const chance = avgProbability(cards, col.key);
          return (
            <div
              key={col.key}
              onDragOver={(e) => {
                if (canDrop) {
                  e.preventDefault();
                  setDragOver(col.key);
                }
              }}
              onDragLeave={() => setDragOver((s) => (s === col.key ? null : s))}
              onDrop={(e) => {
                e.preventDefault();
                const outcome = DROP_OUTCOME[col.key];
                if (outcome && dragged && canDrop) decide(dragged, outcome);
                setDragId(null);
                setDragOver(null);
              }}
              className={`flex w-[280px] shrink-0 snap-start flex-col rounded-[22px] border p-2 transition-colors ${
                active
                  ? "border-magic-red/50 bg-magic-red/[0.05]"
                  : canDrop
                    ? "border-dashed border-magic-red/30 bg-white/45"
                    : "border-white/70 bg-white/45"
              }`}
            >
              <div className="flex items-center justify-between gap-2 px-2 pb-1 pt-1.5">
                <div className="flex min-w-0 items-center gap-2">
                  <IconTile
                    icon={col.icon}
                    size="sm"
                    tone={col.key === "won" ? "red" : "dark"}
                  />
                  <span className="truncate text-[14px] font-bold text-magic-charcoal">
                    {col.label}
                  </span>
                </div>
                <span className="rounded-full bg-magic-charcoal px-2 py-0.5 text-[11px] font-bold tabular-nums text-white">
                  {cards.length}
                </span>
              </div>
              <div className="px-2 pb-2">
                {col.key === "lost" ? (
                  <div className="text-[11px] text-magic-graphite">Closed without a deal</div>
                ) : (
                  <>
                    <div className="flex items-baseline justify-between text-[11px] text-magic-graphite">
                      <span className="font-semibold tabular-nums text-magic-charcoal">
                        {fmtMoney(value)}
                      </span>
                      <span>{Math.round(chance * 100)}% win chance</span>
                    </div>
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-black/[0.06]">
                      <div
                        className="h-full rounded-full bg-magic-red"
                        style={{ width: `${Math.round(chance * 100)}%` }}
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="flex flex-1 flex-col gap-2">
                {cards.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-black/10 px-3 py-6 text-center text-[11px] text-magic-graphite/70">
                    {filtering ? "No matches" : "Empty"}
                  </div>
                ) : (
                  cards.map((card) => (
                    <DealCardView
                      key={card.id}
                      card={card}
                      readOnly={readOnly}
                      busy={busyId === card.id}
                      dragging={dragId === card.id}
                      onDragStart={() => setDragId(card.id)}
                      onDragEnd={() => {
                        setDragId(null);
                        setDragOver(null);
                      }}
                      onDecide={(o) => decide(card, o)}
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {losing && (
        <LostDialog
          card={losing}
          onCancel={() => setLosing(null)}
          onConfirm={(reason) => {
            const id = losing.id;
            setLosing(null);
            void setOutcome(id, "rejected", reason);
          }}
        />
      )}
    </div>
  );
}

const CHIP =
  "inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/75 px-3.5 py-2 text-[12px] font-semibold text-magic-graphite shadow-mt-card backdrop-blur-xl transition-colors";

function Kpi({
  icon,
  label,
  value,
  hint,
  red,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint: string;
  red?: boolean;
}) {
  return (
    <div className="min-w-0 border-b border-r border-black/[0.06] p-4 sm:p-5">
      <div className="flex items-center gap-2.5">
        <IconTile icon={icon} size="sm" tone={red ? "red" : "dark"} />
        <span className="min-w-0 text-[13px] font-medium leading-tight text-magic-graphite">{label}</span>
      </div>
      <div className="mt-3 text-[26px] font-bold leading-none tracking-tight tabular-nums text-magic-charcoal sm:text-[30px]">
        {value}
      </div>
      <div className="mt-1.5 text-[11.5px] leading-snug text-magic-graphite/80">{hint}</div>
    </div>
  );
}

function DealCardView({
  card,
  readOnly,
  busy,
  dragging,
  onDragStart,
  onDragEnd,
  onDecide,
}: {
  card: DealCard;
  readOnly: boolean;
  busy: boolean;
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDecide: (o: Outcome) => void;
}) {
  // With the client: Won / On hold / Lost. On hold: still Won or Lost.
  const decidable = card.stage === "approved" || card.stage === "held";
  const draggable = !readOnly && decidable;
  const open = card.stage !== "lost" && card.stage !== "delivered";
  const stale = card.ageDays >= 7 && (card.stage === "quoting" || card.stage === "approved");
  const chance = Math.round(card.probability * 100);

  return (
    <div
      draggable={draggable}
      onDragStart={(e) => {
        if (!draggable) return;
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(card.id));
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className={`relative overflow-hidden rounded-2xl border border-black/[0.05] bg-white/90 p-3 shadow-mt-soft transition-all hover:-translate-y-px hover:shadow-mt-lift ${
        draggable ? "cursor-grab active:cursor-grabbing" : ""
      } ${busy || dragging ? "opacity-50" : ""}`}
    >
      {card.attention && (
        <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-magic-red" />
      )}

      <div className="flex items-start justify-between gap-2">
        <Link
          href={`/quotation?id=${card.id}`}
          className="min-w-0 truncate text-[13.5px] font-bold leading-snug text-magic-charcoal hover:text-magic-red"
        >
          {card.projectName || card.ref}
        </Link>
        <span className="shrink-0 text-[13px] font-bold tabular-nums text-magic-charcoal">
          {card.value > 0 ? fmtMoney(card.value) : "—"}
        </span>
      </div>
      <div className="mt-0.5 truncate text-[11.5px] text-magic-graphite">
        {card.clientName || card.ownerName || "—"}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10.5px]">
        <span className="rounded-full bg-black/[0.05] px-2 py-0.5 font-semibold tabular-nums text-magic-graphite">
          {card.ref}
        </span>
        {card.markupPct !== null && (
          <span
            className={`rounded-full px-2 py-0.5 font-bold ${markupTone(card.markupPct)}`}
            title={`Priced ${
              card.markupPct >= 0
                ? `${card.markupPct}% above`
                : `${Math.abs(card.markupPct)}% BELOW`
            } the SI base price${
              card.coverage < 0.8
                ? ` (SI price on ${Math.round(card.coverage * 100)}% of lines)`
                : ""
            }. The SI base already includes margin.`}
          >
            {card.coverage < 0.8 ? "~" : ""}
            {card.markupPct >= 0 ? "+" : ""}
            {card.markupPct}% SI
          </span>
        )}
        {card.ageDays > 0 && (
          <span
            className={`rounded-full px-2 py-0.5 font-semibold ${
              stale ? "bg-magic-red/10 text-magic-red" : "bg-black/[0.05] text-magic-graphite"
            }`}
            title={`${card.ageDays} days in this stage`}
          >
            {card.ageDays}d
          </span>
        )}
      </div>

      {open && (
        <div
          className="mt-2.5 flex items-center gap-2"
          title={
            card.probabilityDrivers.length
              ? `Win chance — ${card.probabilityDrivers.join("; ")}`
              : "Win chance (stage base — no deal-specific signals yet)"
          }
        >
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-black/[0.06]">
            <div className="h-full rounded-full bg-magic-charcoal" style={{ width: `${chance}%` }} />
          </div>
          <span className="text-[10.5px] font-bold tabular-nums text-magic-charcoal">{chance}%</span>
        </div>
      )}

      {card.attention && card.action && (
        <div className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-magic-red">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{card.action}</span>
        </div>
      )}

      {decidable && !readOnly && (
        <div className="mt-3 flex gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => onDecide("accepted")}
            title="The client accepted — mark this deal Won"
            className="flex-1 rounded-full bg-magic-charcoal px-2 py-1.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-magic-red disabled:opacity-50"
          >
            Won
          </button>
          {card.stage === "approved" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onDecide("held")}
              title="No decision yet — put this deal on hold"
              className="flex-1 rounded-full border border-black/10 bg-white px-2 py-1.5 text-[11.5px] font-semibold text-magic-charcoal transition-colors hover:bg-black/[0.04] disabled:opacity-50"
            >
              On hold
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => onDecide("rejected")}
            title="The client passed — record why and mark it Lost"
            className="flex-1 rounded-full border border-magic-red/25 bg-white px-2 py-1.5 text-[11.5px] font-semibold text-magic-red transition-colors hover:bg-magic-red/[0.06] disabled:opacity-50"
          >
            Lost
          </button>
        </div>
      )}
    </div>
  );
}

function ErrorCard({
  message,
  onRetry,
  compact,
}: {
  message: string;
  onRetry: () => void;
  compact?: boolean;
}) {
  return (
    <div
      className={`${GLASS} flex flex-wrap items-center gap-3 ${compact ? "px-4 py-3" : "px-5 py-6"}`}
    >
      <IconTile icon={AlertTriangle} size="sm" tone="red" />
      <p className="min-w-0 flex-1 text-[13px] text-magic-charcoal">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-full bg-magic-charcoal px-4 py-2 text-[12px] font-semibold text-white hover:bg-magic-red"
      >
        Try again
      </button>
    </div>
  );
}

/** Asks why a deal was lost — a reason is required before it is recorded. */
function LostDialog({
  card,
  onCancel,
  onConfirm,
}: {
  card: DealCard;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const ok = reason.trim().length > 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  // Portalled to <body> so no blurred ancestor can trap the fixed overlay.
  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="lost-title"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) onConfirm(reason.trim());
        }}
        className="relative w-full max-w-md rounded-[24px] border border-white/80 bg-white p-5 shadow-mt-lift sm:p-6"
      >
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close"
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.04] text-magic-graphite hover:bg-black/[0.08] hover:text-magic-charcoal"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-3 pr-8">
          <IconTile icon={XCircle} tone="red" />
          <div className="min-w-0">
            <h2 id="lost-title" className="text-[17px] font-bold text-magic-charcoal">
              Mark this deal lost
            </h2>
            <p className="truncate text-[12.5px] text-magic-graphite">
              {card.projectName || card.ref}
              {card.value > 0 ? ` · ${fmtMoney(card.value)}` : ""}
            </p>
          </div>
        </div>
        <label className="mt-5 block">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-magic-graphite">
            Reason (required)
          </span>
          <textarea
            autoFocus
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Client passed, lost to a competitor, budget…"
            className="w-full resize-none rounded-2xl border border-black/10 bg-white px-3.5 py-2.5 text-[13px] text-magic-charcoal outline-none placeholder:text-magic-graphite/60 focus:border-black/20 focus:ring-4 focus:ring-black/[0.04]"
          />
        </label>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-black/10 bg-white px-4 py-2 text-[13px] font-semibold text-magic-charcoal hover:bg-black/[0.04]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!ok}
            className="rounded-full bg-magic-red px-5 py-2 text-[13px] font-semibold text-white shadow-mt-red hover:bg-magic-crimson disabled:opacity-40 disabled:shadow-none"
          >
            Mark lost
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
