"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  ClipboardList,
  Boxes,
  FolderKanban,
  Tags,
  ChevronLeft,
  Building2,
  User,
  BadgeCheck,
  TrendingUp,
  Inbox,
  KeyRound,
  ListChecks,
  GitCompare,
  Users,
  type LucideIcon,
} from "@/lib/icons";
import CrmSearch from "@/components/CrmSearch";
import HelpTip from "@/components/HelpTip";
import TabGlide from "@/components/TabGlide";
import { BrandTick, IconTile } from "@/components/dashboard/kit";
import { GLASS } from "@/components/dashboard/glass";

/**
 * The CRM hub. Tools are the role lifecycles (Sales / Presales /
 * Storage / Projects / Pricing). Companies + individual clients are NOT
 * a separate tool — they're woven into the Sales / Presales / Projects
 * tools because that's where client work actually happens.
 *
 * A user who holds a single role lands straight on that tool — the tool
 * picker only appears when more than one tool is available (admins /
 * multi-role users).
 */

export interface CrmHubFlags {
  sales: boolean;
  presales: boolean;
  storage: boolean;
  projects: boolean;
  /** projects.manager — sees the handoff-assignment queue. */
  projectsManager: boolean;
  /** crm.sales_manager — sees the Approvals queue (sales-only sign-off). */
  salesManager: boolean;
  /** crm.presales_manager — kept for role display; no longer distributes. */
  presalesManager: boolean;
  pricing: boolean;
  /** crm.executive_manager — sees the confirmations sign-off queue. */
  executive: boolean;
}

export interface CrmHubCounts {
  companies: number;
  companyClients: number;
  individuals: number;
  companyQuotations: number;
  individualQuotations: number;
}

interface EntryCard {
  href: string;
  title: string;
  desc: string;
}

type TabId =
  | "sales"
  | "presales"
  | "storage"
  | "projects"
  | "pricing"
  | "executive";

/** Icon for each workflow card, keyed by where it leads. */
const ENTRY_ICON: Record<string, LucideIcon> = {
  "/crm/pipeline": TrendingUp,
  "/crm/received": Inbox,
  "/leads": Users,
  "/pricing": Tags,
  "/crm/presales/pricing-access": KeyRound,
  "/crm/storage": Boxes,
  "/projects": FolderKanban,
  "/projects/handoffs": ClipboardList,
  "/projects/checklist-designer": ListChecks,
  "/pricing/compare": GitCompare,
  "/crm/executive/confirmations": BadgeCheck,
};

const TAB_META: Record<TabId, { label: string; icon: LucideIcon; blurb: string }> = {
  sales: {
    label: "Sales",
    icon: Briefcase,
    blurb: "Your clients and your sales pipeline.",
  },
  presales: {
    label: "Presales",
    icon: ClipboardList,
    blurb: "The shared lead queue, your clients, and pricing → quotation.",
  },
  storage: {
    label: "Storage",
    icon: Boxes,
    blurb: "The product catalogue and stock management.",
  },
  projects: {
    label: "Projects",
    icon: FolderKanban,
    blurb: "Clients, your projects, and handoffs awaiting a member.",
  },
  pricing: {
    label: "Pricing",
    icon: Tags,
    blurb: "Per-manufacturer pricing workspaces and comparisons.",
  },
  executive: {
    label: "Executive",
    icon: BadgeCheck,
    blurb: "Confirm quotations and pricing sheets submitted by presales.",
  },
};

// Which tools include the client (company / individual) drill-down.
const TOOLS_WITH_CLIENTS: ReadonlySet<TabId> = new Set<TabId>([
  "sales",
  "presales",
  "projects",
]);

export default function CrmModuleHub({
  flags,
  counts,
  scopeSuffix,
  initialTool,
}: {
  flags: CrmHubFlags;
  counts: CrmHubCounts;
  scopeSuffix: string;
  /**
   * Tool to open on first render, read from `?tool=` on the server. Lets a
   * drill-down page (e.g. a company opened from the Presales tab) link back
   * to `/crm?tool=presales` and land the user on the right tab instead of
   * the bare tool picker.
   */
  initialTool?: string | null;
}) {
  const tools: TabId[] = [];
  if (flags.sales) tools.push("sales");
  if (flags.presales) tools.push("presales");
  if (flags.storage) tools.push("storage");
  if (flags.projects) tools.push("projects");
  if (flags.pricing) tools.push("pricing");
  if (flags.executive) tools.push("executive");

  const multiTool = tools.length > 1;
  // Single-role users land straight on their one tool; everyone else
  // starts on the tab named by `?tool=` (if valid) or the picker.
  const validInitial: TabId | null =
    initialTool && (tools as string[]).includes(initialTool)
      ? (initialTool as TabId)
      : null;
  const [tab, setTab] = useState<TabId | null>(
    tools.length === 1 ? tools[0] : validInitial,
  );

  // Restore the last-used tab on a fresh visit that didn't name a tool in
  // the URL — so a plain "CRM" breadcrumb from any deeper page (companies,
  // individuals, a project drill-down) lands back on the tab the user was
  // in, not the bare tool picker. Runs once on mount.
  useEffect(() => {
    if (tools.length <= 1 || validInitial) return;
    const saved = sessionStorage.getItem("crm.tool");
    if (saved && (tools as string[]).includes(saved)) {
      setTab(saved as TabId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist the active tab and keep the URL's `?tool=` in sync (without a
  // full navigation) so the breadcrumb links resolve to the same tab and
  // the browser Back button restores it.
  useEffect(() => {
    if (typeof window === "undefined") return;
    sessionStorage.setItem("crm.tool", tab ?? "");
    const url = new URL(window.location.href);
    if (tab) url.searchParams.set("tool", tab);
    else url.searchParams.delete("tool");
    window.history.replaceState(null, "", url);
  }, [tab]);

  const entryCards: Record<TabId, EntryCard[]> = {
    // The Sales tab is just the Quote-to-Delivery pipeline — sales drive the
    // whole quotation lifecycle (value, margin, forecast, client outcome) from
    // that one board. Opening an RFQ happens in-context from a client/project,
    // and project handoffs live in the Projects area. There is no separate
    // Approvals queue: there is no sales-manager sign-off step any more.
    sales: [
      {
        href: "/crm/pipeline",
        title: "Pipeline",
        desc: "Quote-to-delivery board: value, margin, forecast and outcomes.",
      },
      {
        href: "/crm/received",
        title: "Received quotations",
        desc: "Quotations presales sent to you — file each under a client and project.",
      },
    ],
    presales: [
      {
        href: "/leads",
        title: "Lead queue",
        desc: "Claim a lead and turn it into a company, client, project and quotation.",
      },
      // Pricing sheets show only when the member actually has pricing access —
      // presales managers now grant it per person, so a member without it
      // shouldn't see a card that would 403.
      ...(flags.pricing
        ? [
            {
              href: "/pricing",
              title: "Pricing sheets",
              desc: "Prepare manufacturer pricing, then convert to a quotation.",
            },
          ]
        : []),
      // Managers get the delegation panel to hand pricing access to members.
      ...(flags.presalesManager
        ? [
            {
              href: "/crm/presales/pricing-access",
              title: "Pricing access",
              desc: "Choose which presales members can open the Pricing module.",
            },
          ]
        : []),
    ],
    storage: [
      { href: "/crm/storage", title: "Storage workspace", desc: "Browse the product catalogue and manage stock." },
    ],
    projects: [
      {
        href: "/projects",
        title: "My projects",
        desc: "Projects assigned to you — execution data, notes and follow-ups.",
      },
      ...(flags.projectsManager
        ? [
            {
              href: "/projects/handoffs",
              title: "Handoffs to assign",
              desc: "Assign a technician / engineer to projects pushed from sales.",
            },
            {
              href: "/projects/checklist-designer",
              title: "Checklist Designer",
              desc: "Design master-job checklists that seed a project when distributed.",
            },
          ]
        : []),
    ],
    pricing: [
      { href: "/pricing", title: "Pricing workspaces", desc: "Per-manufacturer pricing projects and constants." },
      { href: "/pricing/compare", title: "Compare", desc: "Compare pricing across manufacturers for a project." },
    ],
    executive: [
      {
        href: "/crm/executive/confirmations",
        title: "Confirmations",
        desc: "Confirm or reject quotations and pricing sheets submitted by presales.",
      },
    ],
  };

  if (tools.length === 0) {
    return (
      <div className={`${GLASS} p-8 text-center`}>
        <p className="text-sm text-magic-graphite">
          No CRM tools are assigned to your account yet. Ask an admin for a role.
        </p>
      </div>
    );
  }

  // Tool picker — only when more than one tool is available.
  if (tab === null) {
    return (
      <div className="space-y-3">
        <SectionTitle label="Pick a tool" help="crm.tools" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((id, i) => {
            const Icon = TAB_META[id].icon;
            const n = entryCards[id].length;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`${GLASS} group relative flex flex-col items-start overflow-hidden p-5 text-left transition-all hover:-translate-y-0.5 hover:bg-white/75`}
              >
                <span className="pointer-events-none absolute -right-3 -top-4 text-[84px] font-black leading-none text-black/[0.035]">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <IconTile icon={Icon} tone={i === 0 ? "red" : "dark"} />
                <h3 className="mt-4 text-[17px] font-semibold text-magic-charcoal">{TAB_META[id].label}</h3>
                <p className="mt-1 text-sm leading-relaxed text-magic-graphite">{TAB_META[id].blurb}</p>
                <div className="mt-5 flex w-full items-center justify-between">
                  <span className="rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-magic-graphite ring-1 ring-black/[0.05]">
                    {n} {n === 1 ? "tool" : "tools"}
                  </span>
                  <ArrowBubble />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Client cards (Company / Individual) are for people who OWN client work —
  // sales, presales, and project managers who distribute. A pure technician /
  // engineer never creates a company or client: the client context is
  // auto-created upstream and arrives with their execution request, so on the
  // Projects tool they see only "My projects".
  const showClients =
    TOOLS_WITH_CLIENTS.has(tab) &&
    (tab !== "projects" || flags.projectsManager);

  return (
    <div className="space-y-5">
      {/* Tab strip — only meaningful when the user has more than one tool. */}
      {multiTool && (
        <TabGlide
          role="tablist"
          ariaLabel="CRM tools"
          className={`${GLASS} flex items-center gap-1 overflow-x-auto !rounded-2xl p-1.5`}
          hoverClassName="bg-white ring-1 ring-black/[0.06] shadow-[0_6px_16px_-8px_rgba(0,0,0,0.35)]"
        >
          <button
            type="button"
            onClick={() => setTab(null)}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-2.5 text-sm font-semibold text-magic-graphite transition-colors hover:bg-white/70 hover:text-magic-charcoal"
          >
            <ChevronLeft className="h-4 w-4" />
            Tools
          </button>
          <span data-glide-skip className="mx-1 h-5 w-px shrink-0 bg-black/10" />
          {tools.map((id) => {
            const Icon = TAB_META[id].icon;
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(id)}
                className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold transition-all ${
                  active
                    ? "bg-magic-charcoal text-white shadow-[0_8px_18px_-10px_rgba(0,0,0,0.6)]"
                    : "text-magic-graphite hover:bg-white/70 hover:text-magic-charcoal"
                }`}
              >
                <Icon weight={active ? "fill" : "regular"} className={`h-4 w-4 ${active ? "text-magic-red" : ""}`} />
                {TAB_META[id].label}
              </button>
            );
          })}
        </TabGlide>
      )}

      {/* Single-tool users get a one-line note of what this tool is for. */}
      {!multiTool && (
        <div className={`${GLASS} flex items-center gap-3 !rounded-2xl px-4 py-3`}>
          <IconTile icon={TAB_META[tab].icon} size="sm" tone="red" />
          <p className="text-sm text-magic-graphite">
            <b className="font-semibold text-magic-charcoal">{TAB_META[tab].label}.</b> {TAB_META[tab].blurb}
          </p>
        </div>
      )}

      {/* Clients first — companies / individuals are the core of the
          sales / presales / projects work. The workflow tool cards below
          (New leads, Pricing sheets, …) are additional tools layered on
          top, so they render after the clients. */}
      {showClients && (
        <div className="space-y-3">
          <SectionTitle label="Clients" help="crm.clients" />
          <CrmSearch />
          <div className="grid gap-4 md:grid-cols-2">
            <KindCard
              href={`/crm/company${scopeSuffix}${
                scopeSuffix ? "&" : "?"
              }tool=${tab}`}
              title="Company"
              icon={Building2}
              tone="dark"
              stats={[
                { value: counts.companies, label: counts.companies === 1 ? "company" : "companies" },
                { value: counts.companyClients, label: counts.companyClients === 1 ? "client folder" : "client folders" },
              ]}
              quotations={counts.companyQuotations}
              showQuotations={tab !== "projects"}
              description="Business clients. Each company holds one or more contacts, each with projects + quotations."
            />
            <KindCard
              href={`/crm/individual${scopeSuffix}${
                scopeSuffix ? "&" : "?"
              }tool=${tab}`}
              title="Individual"
              icon={User}
              tone="red"
              stats={[{ value: counts.individuals, label: counts.individuals === 1 ? "client" : "clients" }]}
              quotations={counts.individualQuotations}
              showQuotations={tab !== "projects"}
              description="Personal / residential clients. Each row IS the client — no company layer."
            />
          </div>
        </div>
      )}

      {/* Workflow tool cards — additional tools for the role. */}
      <div className="space-y-3">
        {showClients && <SectionTitle label="Tools" />}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {entryCards[tab].map((c, i) => {
            const Icon = ENTRY_ICON[c.href] ?? TAB_META[tab].icon;
            return (
              <Link
                key={c.href}
                href={c.href}
                className={`${GLASS} group flex flex-col p-5 transition-all hover:-translate-y-0.5 hover:bg-white/75`}
              >
                <div className="flex items-start justify-between gap-3">
                  <IconTile icon={Icon} tone={i === 0 ? "red" : "dark"} />
                  <ArrowBubble />
                </div>
                <h3 className="mt-4 text-[17px] font-semibold text-magic-charcoal">{c.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-magic-graphite">{c.desc}</p>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Small round arrow that turns red when its card is hovered. */
function ArrowBubble() {
  return (
    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/85 text-magic-charcoal ring-1 ring-black/[0.06] transition-colors group-hover:bg-magic-red group-hover:text-white group-hover:ring-magic-red">
      <ArrowRight className="h-4 w-4" />
    </span>
  );
}

/** Section label: red double-tick, caps label, optional help, hairline. */
function SectionTitle({ label, help }: { label: string; help?: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <BrandTick />
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-magic-graphite">{label}</h2>
      {help && <HelpTip id={help} />}
      <span className="h-px flex-1 bg-black/[0.07]" />
    </div>
  );
}

function KindCard({
  href,
  title,
  icon,
  tone,
  stats,
  quotations,
  showQuotations = true,
  description,
}: {
  href: string;
  title: string;
  icon: LucideIcon;
  tone: "dark" | "red";
  stats: { value: number; label: string }[];
  quotations: number;
  /**
   * Whether to surface the quotation count. Hidden on the Projects
   * tool — project managers plan execution work, so a quotations tally is
   * noise on their client cards.
   */
  showQuotations?: boolean;
  description: string;
}) {
  const cells = showQuotations
    ? [...stats, { value: quotations, label: quotations === 1 ? "quotation" : "quotations" }]
    : stats;
  return (
    <Link href={href} className={`${GLASS} group block p-6 transition-all hover:-translate-y-0.5 hover:bg-white/75`}>
      <div className="flex items-start gap-3">
        <IconTile icon={icon} tone={tone} />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold text-magic-charcoal">{title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-magic-graphite">{description}</p>
        </div>
        <ArrowBubble />
      </div>
      <div className={`mt-5 grid gap-2 ${cells.length === 3 ? "grid-cols-3" : cells.length === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
        {cells.map((c) => (
          <div key={c.label} className="min-w-0 rounded-2xl bg-white/75 px-3 py-3 ring-1 ring-black/[0.04] sm:px-4">
            <p className="text-xl font-bold tabular-nums text-magic-charcoal sm:text-2xl">{c.value.toLocaleString("en-GB")}</p>
            <p className="mt-0.5 truncate text-xs text-magic-graphite">{c.label}</p>
          </div>
        ))}
      </div>
    </Link>
  );
}
