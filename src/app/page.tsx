import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { canReadAll, getSessionUser, type SessionUser } from "@/lib/auth";
import { getTenantUserIds } from "@/lib/scope";
import { sql, ensureSchema } from "@/lib/db";
import { getUserModuleRoles } from "@/lib/modules";
import { getQuotationAchievements } from "@/lib/achievements";
import { STAGES, collapseVersions, deriveStage, type Stage } from "@/lib/pipeline";
import TopBar from "@/components/TopBar";
import RouteRefresher from "@/components/RouteRefresher";
import RoleDashboard from "@/components/dashboard/RoleDashboard";
import AdminBoard from "@/components/dashboard/AdminBoard";
import { GlassBackdrop } from "@/components/dashboard/glass";
import type {
  AdminDashboardData,
  CrmCounts,
  ExecutionProject,
  PresalesBlock,
  ProjectsBlock,
  SalesBlock,
  StorageBlock,
  StorageCheckRow,
  TrendSet,
} from "@/components/dashboard/types";

export const dynamic = "force-dynamic";

type Q = ReturnType<typeof sql>;
type DateRow = { d: string | Date | null };

/**
 * Bucket a list of timestamps into the last `periods` calendar periods of the
 * given granularity, ending with the current period (oldest → newest). Used for
 * the dashboard trend chart so it runs on D1/SQLite (no generate_series /
 * date_trunc / to_char) as well as Postgres. Labels match the old SQL: bare
 * month name for "month", "DD Mon" for week/day.
 */
function bucketTrend(
  rows: DateRow[],
  granularity: "month" | "week" | "day",
  periods: number,
): Array<{ label: string; count: number }> {
  const startOf = (input: Date): Date => {
    const d = new Date(input);
    d.setHours(0, 0, 0, 0);
    if (granularity === "day") return d;
    if (granularity === "week") {
      const dow = (d.getDay() + 6) % 7; // 0 = Monday
      d.setDate(d.getDate() - dow);
      return d;
    }
    d.setDate(1);
    return d;
  };
  const stepBack = (input: Date, n: number): Date => {
    const d = new Date(input);
    if (granularity === "day") d.setDate(d.getDate() - n);
    else if (granularity === "week") d.setDate(d.getDate() - n * 7);
    else d.setMonth(d.getMonth() - n);
    return d;
  };
  const label = (d: Date): string =>
    granularity === "month"
      ? d.toLocaleString("en-US", { month: "short" })
      : `${String(d.getDate()).padStart(2, "0")} ${d.toLocaleString("en-US", {
          month: "short",
        })}`;

  const base = startOf(new Date());
  const buckets = Array.from({ length: periods }, (_, i) => {
    const start = stepBack(base, periods - 1 - i);
    return { key: start.getTime(), label: label(start), count: 0 };
  });
  const byKey = new Map(buckets.map((b) => [b.key, b]));
  for (const r of rows) {
    if (!r.d) continue;
    const dt = new Date(r.d as string);
    if (Number.isNaN(dt.getTime())) continue;
    const b = byKey.get(startOf(dt).getTime());
    if (b) b.count++;
  }
  return buckets.map((b) => ({ label: b.label, count: b.count }));
}

/** One date list bucketed three ways, for the Daily / Weekly / Monthly switch. */
function trendSet(rows: DateRow[]): TrendSet {
  return {
    monthly: bucketTrend(rows, "month", 6),
    weekly: bucketTrend(rows, "week", 12),
    daily: bucketTrend(rows, "day", 30),
  };
}

/**
 * Oldest date any trend needs: the first day of the month six months back.
 * Covers the 30-day and 12-week views too.
 */
function trendCutoff(): string {
  const d = new Date();
  d.setMonth(d.getMonth() - 6);
  d.setDate(1);
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

/* ── per-role loaders (each runs its reads concurrently) ─────────────────── */

async function loadCrmCounts(q: Q, me: number): Promise<CrmCounts> {
  const rows = (await q`
    select
      (select count(*) from quotations
        where deleted_at is null and owner_id = ${me})::int as quotations,
      (select count(*) from client_folders
        where deleted_at is null and owner_id = ${me})::int as clients,
      (select count(*) from companies
        where deleted_at is null and owner_id = ${me})::int as companies,
      (select count(*) from projects
        where deleted_at is null and owner_id = ${me})::int as projects
  `) as Array<CrmCounts>;
  const r = rows[0];
  return {
    quotations: Number(r.quotations),
    clients: Number(r.clients),
    companies: Number(r.companies),
    projects: Number(r.projects),
  };
}

/** Presales: quotations they author, the client's verdict on them, statuses. */
async function loadPresales(q: Q, me: number, cutoff: string): Promise<PresalesBlock> {
  const [dates, outcomes, status] = await Promise.all([
    q`
      select created_at as d from quotations
      where deleted_at is null and owner_id = ${me} and created_at >= ${cutoff}
    ` as Promise<DateRow[]>,
    q`
      select
        count(*) filter (where sales_outcome = 'accepted' or transferred_at is not null) as won,
        count(*) filter (where sales_outcome = 'rejected') as lost,
        count(*) filter (where sales_outcome = 'held' and transferred_at is null) as held
      from quotations
      where deleted_at is null and owner_id = ${me}
    ` as Promise<Array<{ won: number; lost: number; held: number }>>,
    q`
      select coalesce(nullif(status, ''), 'active') as name, count(*)::int as value
      from quotations
      where deleted_at is null and owner_id = ${me}
      group by 1
      order by value desc
    ` as Promise<Array<{ name: string; value: number }>>,
  ]);
  return {
    trend: trendSet(dates),
    outcomes: {
      won: Number(outcomes[0].won),
      lost: Number(outcomes[0].lost),
      held: Number(outcomes[0].held),
    },
    status: status.map((r) => ({
      name: r.name.charAt(0).toUpperCase() + r.name.slice(1),
      value: Number(r.value),
    })),
  };
}

interface BookRow {
  id: number;
  ref: string;
  parent_ref: string | null;
  approved_at: string | null;
  rejected_at: string | null;
  sales_outcome: string | null;
  transferred_at: string | null;
  sent_to_sales_at: string | null;
  completed_at: string | null;
  project_status: string | null;
  age_anchor: string | null;
}

/**
 * Sales: the deals THEY closed (sales_outcome_by), their win rate, and where
 * every deal in their book sits. The book uses the same scope as the
 * pipeline board (/api/crm/pipeline-board): quotations they own, were sent,
 * accepted, or that sit on a project whose lead they raised — one card per
 * quotation number.
 */
async function loadSales(q: Q, me: number, cutoff: string): Promise<SalesBlock> {
  const [dates, outcomes, book] = await Promise.all([
    q`
      select coalesce(sales_outcome_at, updated_at) as d
      from quotations
      where deleted_at is null
        and sales_outcome_by = ${me}
        and (sales_outcome = 'accepted' or transferred_at is not null)
        and coalesce(sales_outcome_at, updated_at) >= ${cutoff}
    ` as Promise<DateRow[]>,
    q`
      select
        count(*) filter (where sales_outcome = 'accepted' or transferred_at is not null) as won,
        count(*) filter (where sales_outcome = 'rejected') as lost,
        count(*) filter (where sales_outcome = 'held' and transferred_at is null) as held
      from quotations
      where deleted_at is null and sales_outcome_by = ${me}
    ` as Promise<Array<{ won: number; lost: number; held: number }>>,
    q`
      select q.id, q.ref, q.parent_ref,
             q.approved_at, q.rejected_at, q.sales_outcome, q.transferred_at,
             q.sent_to_sales_at, q.completed_at,
             p.status as project_status,
             coalesce(q.sales_outcome_at, q.approved_at, q.updated_at, q.created_at) as age_anchor
      from quotations q
      left join projects p on p.id = q.project_id
      where q.deleted_at is null
        and (q.parent_ref is null or q.sent_to_sales_at is not null)
        and (
          q.owner_id = ${me}
          or q.sent_to_sales_to = ${me}
          or q.sales_accepted_by = ${me}
          or exists (
            select 1 from leads l
            where l.deleted_at is null
              and l.created_by = ${me}
              and (l.quotation_id = q.id
                   or (q.project_id is not null
                       and (l.project_id = q.project_id
                            or l.sales_project_id = q.project_id)))
          )
        )
      limit 1000
    ` as Promise<BookRow[]>,
  ]);
  const counts = new Map<Stage, number>();
  for (const row of collapseVersions(book)) {
    const s = deriveStage(row);
    counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  const won = Number(outcomes[0].won);
  return {
    dealsWon: won,
    trend: trendSet(dates),
    outcomes: { won, lost: Number(outcomes[0].lost), held: Number(outcomes[0].held) },
    stages: STAGES.map((stage) => ({ stage, value: counts.get(stage) ?? 0 })),
  };
}

/** Projects: what was pushed to them, how far along it is, reports filed. */
async function loadProjects(q: Q, me: number, isManager: boolean, cutoff: string): Promise<ProjectsBlock> {
  const [kpiRows, awaitingRows, projectRowsRaw, reportDates] = await Promise.all([
    q`
      select
        (select count(distinct p.id) from project_assignments pa
           join projects p on p.id = pa.project_id and p.deleted_at is null
           where pa.user_id = ${me} and pa.deleted_at is null)::int as my_projects,
        (select count(distinct p.id) from project_assignments pa
           join projects p on p.id = pa.project_id and p.deleted_at is null
           where pa.user_id = ${me} and pa.deleted_at is null
             and p.status <> 'completed')::int as in_execution,
        (select count(distinct p.id) from project_assignments pa
           join projects p on p.id = pa.project_id and p.deleted_at is null
           where pa.user_id = ${me} and pa.deleted_at is null
             and p.status = 'completed')::int as completed,
        (select count(*) from execution_reports where author_id = ${me})::int as my_reports
    ` as Promise<
      Array<{ my_projects: number; in_execution: number; completed: number; my_reports: number }>
    >,
    isManager
      ? (q`
          select count(*)::int as n from project_handoffs
          where status = 'pending_assignment'
        ` as Promise<Array<{ n: number }>>)
      : Promise.resolve([] as Array<{ n: number }>),
    q`
      select p.id, p.name, p.status, pa.role, pa.notes,
             cf.name as client_name, p.updated_at,
             case
               when exists (
                 select 1 from execution_reports r
                 where r.project_id = p.id and r.kind = 'done'
               ) then 100
               when exists (
                 select 1 from execution_reports r
                 where r.project_id = p.id and r.progress is not null
               ) then (
                 select r.progress from execution_reports r
                 where r.project_id = p.id and r.progress is not null
                 order by r.created_at desc
                 limit 1
               )
               when exists (
                 select 1 from project_tasks t
                 where t.project_id = p.id and t.deleted_at is null
               ) then (
                 select round(
                   100.0 * count(*) filter (where t.done) / nullif(count(*), 0)
                 )::int
                 from project_tasks t
                 where t.project_id = p.id and t.deleted_at is null
               )
               else 0
             end::int as completion
      from project_assignments pa
      join projects p on p.id = pa.project_id and p.deleted_at is null
      join client_folders cf on cf.id = p.folder_id
      where pa.user_id = ${me} and pa.deleted_at is null
      order by p.updated_at desc
    ` as Promise<ExecutionProject[]>,
    q`
      select created_at as d from execution_reports
      where author_id = ${me} and created_at >= ${cutoff}
    ` as Promise<DateRow[]>,
  ]);
  // De-dupe to one row per project (latest first) in JS — replaces Postgres'
  // `distinct on (p.id)`, which SQLite/D1 doesn't support. Cap at 50.
  const seen = new Set<number>();
  const projects = projectRowsRaw
    .filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)))
    .slice(0, 50)
    .map((p) => ({ ...p, completion: Number(p.completion) || 0 }));
  const k = kpiRows[0];
  return {
    isManager,
    kpis: {
      myProjects: Number(k.my_projects),
      inExecution: Number(k.in_execution),
      completed: Number(k.completed),
      myReports: Number(k.my_reports),
      awaitingAssignment: awaitingRows.length > 0 ? Number(awaitingRows[0].n) : 0,
    },
    trend: trendSet(reportDates),
    projects,
  };
}

/** Storage: stock checks waiting, and how many they answered over time. */
async function loadStorage(q: Q, cutoff: string): Promise<StorageBlock> {
  const [k, checks, answered] = await Promise.all([
    q`
      select
        (select count(*) from quotation_stock_checks where status = 'pending')::int  as pending_checks,
        (select count(*) from quotation_stock_checks where status = 'answered')::int as answered_checks
    ` as Promise<Array<{ pending_checks: number; answered_checks: number }>>,
    q`
      select c.id, c.quotation_id, q.ref as quotation_ref, q.project_name,
             jsonb_array_length(c.items_json) as item_count, c.created_at
      from quotation_stock_checks c
      join quotations q on q.id = c.quotation_id
      where c.status = 'pending'
      order by c.created_at desc
      limit 20
    ` as Promise<StorageCheckRow[]>,
    q`
      select answered_at as d from quotation_stock_checks
      where status = 'answered' and answered_at >= ${cutoff}
    ` as Promise<DateRow[]>,
  ]);
  return {
    kpis: {
      pendingChecks: Number(k[0].pending_checks),
      answeredChecks: Number(k[0].answered_checks),
    },
    trend: trendSet(answered),
    checks,
  };
}

/** Admin: people, roles, departments, the company trend and this year's leaders. */
async function loadAdmin(q: Q, me: number, cutoff: string): Promise<AdminDashboardData> {
  const tenantIds = await getTenantUserIds(me);
  const [kpiRows, deptRows, dates, report] = await Promise.all([
    q`
      select
        (select count(*) from users)::int as users,
        (select count(*) from users where role = 'admin')::int as admins,
        (select count(distinct user_id) from user_module_roles
          where revoked_at is null)::int as with_role,
        (select count(distinct department_code) from users
          where coalesce(department_code, '') <> '')::int as departments
    ` as Promise<Array<{ users: number; admins: number; with_role: number; departments: number }>>,
    q`
      select
        coalesce(nullif(u.department_code, ''), 'Unassigned') as code,
        count(distinct u.id)::int as users,
        count(q.id)::int as quotations
      from users u
      left join quotations q
        on q.owner_id = u.id and q.deleted_at is null
      group by 1
      order by users desc, code asc
    ` as Promise<Array<{ code: string; users: number; quotations: number }>>,
    q`
      select created_at as d from quotations
      where deleted_at is null
        and owner_id = any(${tenantIds}::int[])
        and created_at >= ${cutoff}
    ` as Promise<DateRow[]>,
    getQuotationAchievements(me, new Date().getFullYear(), tenantIds),
  ]);
  const k = kpiRows[0];
  return {
    kpis: {
      users: Number(k.users),
      admins: Number(k.admins),
      withRole: Number(k.with_role),
      departments: Number(k.departments),
    },
    departments: deptRows.map((r) => ({
      code: r.code,
      users: Number(r.users),
      quotations: Number(r.quotations),
    })),
    trend: trendSet(dates),
    leaders: report.people
      .filter((p) => p.year > 0)
      .slice(0, 5)
      .map((p) => ({ id: p.id, name: p.name, department: p.department, thisYear: p.year, allTime: p.allTime })),
  };
}

/** Page frame: the glass backdrop, the top bar and the content column. */
function Shell({ user, renderedAt, children }: { user: SessionUser; renderedAt: number; children: ReactNode }) {
  return (
    <div className="relative isolate min-h-screen">
      <GlassBackdrop />
      <TopBar user={user} />
      {/* Keep the counts in step with the database: without this, Next's
          client-side Router Cache can serve a stale RSC payload when the user
          navigates back after deleting a quotation/client/company/project. */}
      <RouteRefresher renderedAt={renderedAt} />
      <main className="mx-auto max-w-[1400px] px-4 pb-14 pt-7 sm:px-6 lg:px-10">{children}</main>
    </div>
  );
}

/**
 * The dashboard. Admins get the administration board. Everyone else gets one
 * block per role they hold — presales, sales, projects, storage — shown as
 * tabs when they hold more than one. All reads for every role are dispatched
 * in one concurrent batch, so the page paints once (`loading.tsx` covers the
 * navigation gap).
 */
export default async function DashboardPage() {
  // Stamped into the payload so RouteRefresher can tell a fresh forward
  // navigation (skip the mount refresh) from a stale back/forward restore.
  const renderedAt = Date.now();
  const user = await getSessionUser();
  if (!user) redirect("/login");

  await ensureSchema();
  const q = sql();
  const cutoff = trendCutoff();
  const name = user.display_name || user.username;

  if (canReadAll(user)) {
    const data = await loadAdmin(q, user.id, cutoff);
    return (
      <Shell user={user} renderedAt={renderedAt}>
        <AdminBoard data={data} name={name} />
      </Shell>
    );
  }

  // One round-trip for every role signal (on D1 each query is an HTTPS hop).
  const grants = await getUserModuleRoles(user.id);
  const hasGrant = (m: string, r?: string) =>
    grants.some((g) => g.module === m && (r ? g.role === r : true));
  const isCrm = hasGrant("crm");
  const isSales = hasGrant("crm", "sales_manager") || hasGrant("crm", "sales");
  const isPresales = hasGrant("crm", "presales") || hasGrant("crm", "presales_manager");
  const isProjects = hasGrant("projects");
  const isProjectsManager = hasGrant("projects", "manager");
  const isStorage = hasGrant("storage");

  // A salesperson SELLS — they don't author quotations — so their block is
  // about deals won and win rate. Presales (and any CRM user who isn't
  // sales, or anyone with no grant at all) get the quotations block.
  const roles = {
    presales: isPresales || (isCrm && !isSales) || (!isCrm && !isProjects && !isStorage),
    sales: isSales,
    projects: isProjects,
    storage: isStorage,
  };

  const me = user.id;
  const [crm, presales, sales, projects, storage] = await Promise.all([
    roles.presales || roles.sales ? loadCrmCounts(q, me) : null,
    roles.presales ? loadPresales(q, me, cutoff) : null,
    roles.sales ? loadSales(q, me, cutoff) : null,
    roles.projects ? loadProjects(q, me, isProjectsManager, cutoff) : null,
    roles.storage ? loadStorage(q, cutoff) : null,
  ]);

  return (
    <Shell user={user} renderedAt={renderedAt}>
      <RoleDashboard
        name={name}
        data={{
          crm,
          presales: presales ?? undefined,
          sales: sales ?? undefined,
          projects: projects ?? undefined,
          storage: storage ?? undefined,
        }}
      />
    </Shell>
  );
}
