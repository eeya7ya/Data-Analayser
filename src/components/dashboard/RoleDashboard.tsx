"use client";

/**
 * The role dashboard. One page for every non-admin person, built from the
 * same glass pieces. Each role a person holds gets its own block:
 *
 *   presales → quotations created, acceptance rate, quotations by status
 *   sales    → deals won, win rate, their pipeline by stage
 *   projects → reports filed, average progress, their projects
 *   storage  → checks answered, response rate, checks waiting
 *
 * One role shows its block straight away. Several roles show tabs (the last
 * one picked is remembered on this device). The top strip always sums up
 * every role at once.
 */

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  FileText,
  FolderKanban,
  Gauge,
  Hammer,
  Inbox,
  Layers,
  Mail,
  MessageSquareText,
  Package,
  Plus,
  TrendingUp,
  Trophy,
  Users,
  type LucideIcon,
} from "@/lib/icons";
import MessagesPanel from "@/components/MessagesPanel";
import QuickLeadCreate from "@/components/QuickLeadCreate";
import ExecutionReportsSummary from "@/components/ExecutionReportsSummary";
import { BRAND, IconTile } from "@/components/dashboard/kit";
import {
  CardHead,
  EmptyLine,
  GHOST_BTN,
  GLASS,
  Glass,
  GlassHeader,
  PRIMARY_BTN,
  RING_COLORS,
  RateCard,
  RingCard,
  StatStrip,
  TrendCard,
  type StripCell,
} from "@/components/dashboard/glass";
import { STAGE_LABEL, type Stage } from "@/lib/pipeline";
import type {
  ExecutionProject,
  PresalesBlock,
  ProjectsBlock,
  RoleDashboardData,
  RoleKey,
  SalesBlock,
  StorageBlock,
} from "@/components/dashboard/types";
import TabGlide from "@/components/TabGlide";

const TAB_KEY = "mt-dash-role";

const ROLE_META: Record<RoleKey, { label: string; icon: LucideIcon; subtitle: string }> = {
  presales: { label: "Presales", icon: FileText, subtitle: "Here is how your quotations are moving." },
  sales: { label: "Sales", icon: Trophy, subtitle: "Here is how your deals are closing." },
  projects: { label: "Projects", icon: Hammer, subtitle: "Here is where your projects stand." },
  storage: { label: "Storage", icon: Package, subtitle: "Here are the stock checks waiting on you." },
};

const ORDER: RoleKey[] = ["presales", "sales", "projects", "storage"];

/** Rate as a whole percent, or null when there is nothing to measure. */
function rate(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}

function monthly(set: { monthly: Array<{ count: number }> }) {
  return set.monthly.map((p) => p.count);
}

/* ── top strip: every role summed up at once ───────────────────────────── */

function buildStrip(data: RoleDashboardData): StripCell[] {
  const head: StripCell[] = [];
  const extra: StripCell[] = [];
  if (data.presales && data.crm) {
    head.push({ label: "Quotations", value: data.crm.quotations, icon: FileText, red: true, spark: monthly(data.presales.trend) });
  }
  if (data.sales) {
    head.push({ label: "Deals won", value: data.sales.dealsWon, icon: Trophy, red: true, spark: monthly(data.sales.trend) });
  }
  if (data.projects) {
    head.push({ label: "In execution", value: data.projects.kpis.inExecution, icon: Hammer, red: true, spark: monthly(data.projects.trend) });
  }
  if (data.storage) {
    head.push({ label: "Pending checks", value: data.storage.kpis.pendingChecks, icon: ClipboardCheck, red: true, spark: monthly(data.storage.trend) });
  }
  if (data.crm) {
    extra.push(
      { label: "Clients", value: data.crm.clients, icon: Users },
      { label: "Companies", value: data.crm.companies, icon: Building2 },
      { label: "Projects", value: data.crm.projects, icon: FolderKanban },
    );
  }
  if (data.projects) {
    const k = data.projects.kpis;
    extra.push(
      { label: "Completed", value: k.completed, icon: CheckCircle2 },
      { label: "Reports filed", value: k.myReports, icon: MessageSquareText },
    );
    if (data.projects.isManager) extra.push({ label: "Awaiting a team", value: k.awaitingAssignment, icon: Inbox });
    extra.push({ label: "My projects", value: k.myProjects, icon: FolderKanban });
  }
  if (data.storage) {
    const k = data.storage.kpis;
    extra.push(
      { label: "Answered", value: k.answeredChecks, icon: CheckCircle2 },
      { label: "All checks", value: k.answeredChecks + k.pendingChecks, icon: Layers },
    );
  }
  const n = head.length <= 2 ? 4 : 6;
  const seen = new Set<string>();
  return [...head, ...extra].filter((c) => (seen.has(c.label) ? false : (seen.add(c.label), true))).slice(0, n);
}

/* ── page ──────────────────────────────────────────────────────────────── */

export default function RoleDashboard({ data, name }: { data: RoleDashboardData; name: string }) {
  const roles = ORDER.filter((r) => data[r]);
  const [tab, setTab] = useState<RoleKey>(roles[0] ?? "presales");
  const [leadOpen, setLeadOpen] = useState(false);

  // Come back to the tab picked last time (this device only).
  useEffect(() => {
    try {
      const saved = localStorage.getItem(TAB_KEY) as RoleKey | null;
      if (saved && data[saved]) setTab(saved);
    } catch {
      /* storage blocked — keep the first tab */
    }
  }, [data]);

  const pick = (r: RoleKey) => {
    setTab(r);
    try {
      localStorage.setItem(TAB_KEY, r);
    } catch {
      /* ignore */
    }
  };

  const actions: Record<RoleKey, ReactNode> = {
    presales: (
      <Link href="/designer?new=1" className={PRIMARY_BTN}>
        <Plus weight="bold" className="h-4 w-4" /> New quotation
      </Link>
    ),
    sales: (
      <button type="button" onClick={() => setLeadOpen((o) => !o)} className={PRIMARY_BTN}>
        <Plus weight="bold" className="h-4 w-4" /> New lead
      </button>
    ),
    projects: (
      <>
        {data.projects?.isManager && (
          <Link href="/projects/handoffs" className={GHOST_BTN}>
            <Inbox className="h-4 w-4" /> Handoffs
          </Link>
        )}
        <Link href="/projects" className={PRIMARY_BTN}>
          <FolderKanban className="h-4 w-4" /> My projects
        </Link>
      </>
    ),
    storage: (
      <Link href="/storage" className={PRIMARY_BTN}>
        <ClipboardCheck className="h-4 w-4" /> Answer checks
      </Link>
    ),
  };

  return (
    <div className="space-y-5">
      <GlassHeader title={`Welcome back, ${name}`} subtitle={ROLE_META[tab].subtitle} actions={actions[tab]} />

      <StatStrip cells={buildStrip(data)} />

      {roles.length > 1 && <RoleTabs roles={roles} value={tab} onChange={pick} />}

      {data.sales && tab === "sales" && <QuickLeadCreate open={leadOpen} onOpenChange={setLeadOpen} />}

      {tab === "presales" && data.presales && <PresalesView b={data.presales} />}
      {tab === "sales" && data.sales && <SalesView b={data.sales} />}
      {tab === "projects" && data.projects && <ProjectsView b={data.projects} />}
      {tab === "storage" && data.storage && <StorageView b={data.storage} />}
    </div>
  );
}

function RoleTabs({ roles, value, onChange }: { roles: RoleKey[]; value: RoleKey; onChange: (r: RoleKey) => void }) {
  return (
    <TabGlide
      role="tablist"
      ariaLabel="Your roles"
      className={`${GLASS} flex gap-1 overflow-x-auto !rounded-2xl p-1.5`}
      hoverClassName="bg-white ring-1 ring-black/[0.06] shadow-[0_6px_16px_-8px_rgba(0,0,0,0.35)]"
    >
      {roles.map((r) => {
        const on = r === value;
        const Icon = ROLE_META[r].icon;
        return (
          <button
            key={r}
            role="tab"
            aria-selected={on}
            type="button"
            onClick={() => onChange(r)}
            className={`inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold transition-all sm:flex-none ${
              on
                ? "bg-magic-charcoal text-white shadow-[0_8px_18px_-10px_rgba(0,0,0,0.6)]"
                : "text-magic-graphite hover:bg-white/70 hover:text-magic-charcoal"
            }`}
          >
            <Icon weight={on ? "fill" : "regular"} className={`h-4 w-4 ${on ? "text-magic-red" : ""}`} />
            {ROLE_META[r].label}
          </button>
        );
      })}
    </TabGlide>
  );
}

/** The inbox, sized to sit beside a card. */
function InboxSlot() {
  return (
    <div className="flex min-h-[320px] flex-col">
      <MessagesPanel />
    </div>
  );
}

/* ── presales ──────────────────────────────────────────────────────────── */

function PresalesView({ b }: { b: PresalesBlock }) {
  const { won, lost, held } = b.outcomes;
  const decided = won + lost;
  const slices = b.status.map((s, i) => ({ ...s, color: RING_COLORS[i % RING_COLORS.length] }));
  return (
    <>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <TrendCard className="lg:col-span-8" set={b.trend} title="Quotations created" noun="quotations" icon={Activity} />
        <RateCard
          className="lg:col-span-4"
          icon={BadgeCheck}
          title="Acceptance rate"
          sub={decided ? `${won} accepted of ${decided} decided` : "Nothing decided yet"}
          pct={rate(won, decided)}
          caption="Accepted"
          tiles={[
            { label: "Accepted", value: won, color: BRAND.red },
            { label: "Rejected", value: lost, color: BRAND.charcoal },
            { label: "On hold", value: held, color: BRAND.silver },
          ]}
        />
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <RingCard
          icon={Layers}
          title="By status"
          sub="Your active quotations"
          slices={slices}
          centerLabel="Quotations"
          empty="No active quotations yet. Statuses will show here."
        />
        <InboxSlot />
      </div>
    </>
  );
}

/* ── sales ─────────────────────────────────────────────────────────────── */

const STAGE_COLOR: Record<Stage, string> = {
  quoting: "#D4D4D8",
  approved: BRAND.graphite,
  won: BRAND.red,
  held: "#F08A84",
  execution: BRAND.charcoal,
  delivered: "#8C0D08",
  lost: "#A1A1A6",
};

const SHORTCUTS: Array<{ href: string; label: string; icon: LucideIcon }> = [
  { href: "/crm/pipeline", label: "Pipeline", icon: TrendingUp },
  { href: "/crm/received", label: "Received", icon: Inbox },
  { href: "/leads", label: "Leads", icon: ClipboardList },
  { href: "/crm?tool=sales", label: "Clients", icon: Building2 },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/email", label: "Email", icon: Mail },
];

function SalesView({ b }: { b: SalesBlock }) {
  const { won, lost, held } = b.outcomes;
  const decided = won + lost;
  const slices = b.stages.map((s) => ({ name: STAGE_LABEL[s.stage], value: s.value, color: STAGE_COLOR[s.stage] }));
  return (
    <>
      <nav aria-label="Shortcuts" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5">
        {SHORTCUTS.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/80 bg-white/65 px-3.5 py-2 text-xs font-semibold text-magic-charcoal shadow-mt-card backdrop-blur-xl transition-colors hover:text-magic-red"
          >
            <s.icon className="h-4 w-4 text-magic-red" />
            {s.label}
          </Link>
        ))}
      </nav>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <TrendCard className="lg:col-span-8" set={b.trend} title="Deals won" noun="deals won" icon={Activity} />
        <RateCard
          className="lg:col-span-4"
          icon={Trophy}
          title="Win rate"
          sub={decided ? `${won} won of ${decided} decided` : "Nothing decided yet"}
          pct={rate(won, decided)}
          caption="Win rate"
          tiles={[
            { label: "Won", value: won, color: BRAND.red },
            { label: "Lost", value: lost, color: BRAND.charcoal },
            { label: "Held", value: held, color: BRAND.silver },
          ]}
        />
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <RingCard
          icon={TrendingUp}
          title="Your pipeline"
          sub="Every deal in your book, by stage"
          slices={slices}
          centerLabel="Deals"
          empty="No deals in your book yet. They will show here by stage."
          right={<CardLink href="/crm/pipeline">Open</CardLink>}
        />
        <InboxSlot />
      </div>
    </>
  );
}

/* ── projects ──────────────────────────────────────────────────────────── */

const PROJECT_STATUS: Record<string, { label: string; chip: string; bar: string }> = {
  open: { label: "Open", chip: "bg-black/[0.05] text-magic-graphite", bar: "bg-magic-silver" },
  in_progress: { label: "In progress", chip: "bg-magic-red/10 text-magic-red", bar: "bg-magic-red" },
  completed: { label: "Completed", chip: "bg-magic-charcoal text-white", bar: "bg-magic-charcoal" },
  on_hold: { label: "On hold", chip: "bg-white text-magic-graphite ring-1 ring-black/10", bar: "bg-magic-silver" },
};

const ROLE_LABEL: Record<string, string> = {
  technical: "Technician",
  engineer: "Engineer",
  manager: "Project manager",
};

function ProjectsView({ b }: { b: ProjectsBlock }) {
  const k = b.kpis;
  const active = b.projects.filter((p) => p.status !== "completed");
  const avg = active.length ? Math.round(active.reduce((s, p) => s + p.completion, 0) / active.length) : null;
  return (
    <>
      {b.isManager && k.awaitingAssignment > 0 && (
        <Glass className="flex flex-wrap items-center gap-3 px-5 py-3.5">
          <IconTile icon={AlertTriangle} size="sm" tone="red" />
          <p className="min-w-0 flex-1 text-sm text-magic-charcoal">
            <b className="font-semibold">{k.awaitingAssignment}</b>{" "}
            {k.awaitingAssignment === 1 ? "project is" : "projects are"} waiting for a team.
          </p>
          <CardLink href="/projects/handoffs">Assign</CardLink>
        </Glass>
      )}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <TrendCard className="lg:col-span-8" set={b.trend} title="Reports filed" noun="reports" icon={MessageSquareText} />
        <RateCard
          className="lg:col-span-4"
          icon={Gauge}
          title="Average progress"
          sub={active.length ? `Across your ${active.length} active ${active.length === 1 ? "project" : "projects"}` : "No active projects"}
          pct={avg}
          caption="Complete"
          tiles={[
            { label: "In execution", value: k.inExecution, color: BRAND.red },
            { label: "Completed", value: k.completed, color: BRAND.charcoal },
            { label: "Reports", value: k.myReports, color: BRAND.silver },
          ]}
        />
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ProjectList projects={b.projects} />
        <InboxSlot />
      </div>
      <ExecutionReportsSummary />
    </>
  );
}

function ProjectList({ projects }: { projects: ExecutionProject[] }) {
  const shown = projects.slice(0, 7);
  return (
    <Glass className="p-6">
      <CardHead
        icon={FolderKanban}
        title="Your projects"
        sub={projects.length ? `${projects.length} assigned to you` : "Nothing assigned yet"}
        right={<CardLink href="/projects">All</CardLink>}
      />
      <div className="mt-4">
        {shown.length === 0 ? (
          <EmptyLine text="When a project is handed to you, it will show here." />
        ) : (
          <ul className="space-y-1">
            {shown.map((p) => {
              const st = PROJECT_STATUS[p.status] ?? PROJECT_STATUS.open;
              const pct = Math.max(0, Math.min(100, p.completion));
              return (
                <li key={p.id}>
                  <Link href={`/projects/${p.id}`} className="block rounded-2xl px-3 py-2.5 transition-colors hover:bg-white/70">
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-magic-charcoal">{p.name}</p>
                        <p className="truncate text-xs text-magic-graphite">
                          {p.client_name || "No client"} · {ROLE_LABEL[p.role] ?? p.role}
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st.chip}`}>{st.label}</span>
                    </div>
                    <div className="mt-2 flex items-center gap-2.5">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/[0.06]">
                        <div className={`mt-bar-in h-full rounded-full ${pct >= 100 ? "bg-magic-charcoal" : st.bar}`} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-9 text-right text-[11px] font-semibold tabular-nums text-magic-graphite">{pct}%</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Glass>
  );
}

/* ── storage ───────────────────────────────────────────────────────────── */

function StorageView({ b }: { b: StorageBlock }) {
  const { pendingChecks, answeredChecks } = b.kpis;
  const all = pendingChecks + answeredChecks;
  return (
    <>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <TrendCard className="lg:col-span-8" set={b.trend} title="Checks answered" noun="answered checks" icon={Activity} />
        <RateCard
          className="lg:col-span-4"
          icon={ClipboardCheck}
          title="Response rate"
          sub={all ? `${answeredChecks} answered of ${all} requested` : "No checks requested yet"}
          pct={rate(answeredChecks, all)}
          caption="Answered"
          tiles={[
            { label: "Waiting", value: pendingChecks, color: BRAND.red },
            { label: "Answered", value: answeredChecks, color: BRAND.charcoal },
          ]}
        />
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Glass className="p-6">
          <CardHead
            icon={ClipboardList}
            tone="red"
            title="Checks waiting"
            sub="BoM availability asked by presales"
            right={<CardLink href="/storage">Open storage</CardLink>}
          />
          <div className="mt-4">
            {b.checks.length === 0 ? (
              <EmptyLine text="No pending checks. You are all caught up." />
            ) : (
              <ul className="space-y-1">
                {b.checks.slice(0, 7).map((c) => (
                  <li key={c.id}>
                    <Link href="/storage" className="flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-white/70">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-mono text-[13px] font-semibold text-magic-charcoal">{c.quotation_ref}</p>
                        <p className="truncate text-xs text-magic-graphite">
                          {c.project_name || "Unassigned project"} · {ago(c.created_at)}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-semibold text-magic-charcoal ring-1 ring-black/[0.05]">
                        {c.item_count} items
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Glass>
        <InboxSlot />
      </div>
    </>
  );
}

/* ── small bits ────────────────────────────────────────────────────────── */

export function CardLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-magic-charcoal ring-1 ring-black/[0.05] transition-colors hover:text-magic-red"
    >
      {children}
      <ArrowRight className="h-3.5 w-3.5" />
    </Link>
  );
}

function ago(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const days = Math.floor((Date.now() - t) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
