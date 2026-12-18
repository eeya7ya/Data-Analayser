import { sql } from "@/lib/db";
import { getTenantUserIds } from "@/lib/scope";

/**
 * Team achievements — how many quotations each person has created, in a
 * chosen year and since the app started. Used by the admin "Team report" tab
 * and the leaderboard on the admin dashboard.
 *
 * A quotation is counted once per quotation NUMBER: drafts and revisions
 * (`parent_ref` set) are versions of a quotation that already counted, so
 * they are tallied separately as `revisions`. Deleted quotations are left
 * out. Only people in the viewer's own tenant are listed.
 *
 * Plain SQL that runs on both D1/SQLite and Postgres; the month buckets are
 * built in JS (no date_trunc / to_char on D1).
 */

export interface AchievementPerson {
  id: number;
  name: string;
  username: string;
  department: string | null;
  /** Quotations created in the chosen year. */
  year: number;
  /** Quotations created since the app started. */
  allTime: number;
  /** Drafts / revisions saved on top of their quotations (all time). */
  revisions: number;
  /** When their latest quotation was created (ISO), or null. */
  lastAt: string | null;
  /** Quotations created in each month of the chosen year (Jan → Dec). */
  months: number[];
}

export interface AchievementReport {
  year: number;
  /** Every year that has a quotation, newest first (always has `year`). */
  years: number[];
  people: AchievementPerson[];
  /** People in the tenant with no quotation at all (not listed). */
  idle: number;
  totals: { year: number; allTime: number };
  generatedAt: string;
}

type Row = {
  id: number;
  name: string;
  username: string;
  department: string | null;
  all_time: number;
  in_year: number;
  revisions: number;
  last_at: string | Date | null;
};

function iso(v: string | Date | null): string | null {
  if (!v) return null;
  const d = new Date(v as string);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export async function getQuotationAchievements(
  viewerId: number,
  year: number = new Date().getFullYear(),
  /** The viewer's tenant user ids, when the caller already has them. */
  tenantIds?: number[],
): Promise<AchievementReport> {
  const ids = tenantIds ?? (await getTenantUserIds(viewerId));
  const from = `${year}-01-01`;
  const to = `${year + 1}-01-01`;
  const q = sql();

  const [rows, dates, firstRows] = await Promise.all([
    q`
      select u.id,
             coalesce(nullif(u.display_name, ''), u.username) as name,
             u.username,
             nullif(u.department_code, '') as department,
             count(q.id) filter (where q.parent_ref is null)::int as all_time,
             count(q.id) filter (
               where q.parent_ref is null
                 and q.created_at >= ${from} and q.created_at < ${to}
             )::int as in_year,
             count(q.id) filter (where q.parent_ref is not null)::int as revisions,
             max(q.created_at) filter (where q.parent_ref is null) as last_at
      from users u
      left join quotations q
        on q.owner_id = u.id and q.deleted_at is null
      where u.id = any(${ids}::int[])
      group by u.id, u.display_name, u.username, u.department_code
    ` as Promise<Row[]>,
    q`
      select owner_id, created_at as d
      from quotations
      where deleted_at is null
        and parent_ref is null
        and owner_id = any(${ids}::int[])
        and created_at >= ${from} and created_at < ${to}
    ` as Promise<Array<{ owner_id: number; d: string | Date | null }>>,
    q`
      select min(created_at) as first
      from quotations
      where deleted_at is null and owner_id = any(${ids}::int[])
    ` as Promise<Array<{ first: string | Date | null }>>,
  ]);

  const months = new Map<number, number[]>();
  for (const r of dates) {
    if (!r.d) continue;
    const dt = new Date(r.d as string);
    if (Number.isNaN(dt.getTime())) continue;
    const list = months.get(Number(r.owner_id)) ?? Array.from({ length: 12 }, () => 0);
    list[dt.getMonth()]++;
    months.set(Number(r.owner_id), list);
  }

  const people: AchievementPerson[] = rows
    .map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      username: String(r.username),
      department: r.department ? String(r.department) : null,
      year: Number(r.in_year) || 0,
      allTime: Number(r.all_time) || 0,
      revisions: Number(r.revisions) || 0,
      lastAt: iso(r.last_at),
      months: months.get(Number(r.id)) ?? Array.from({ length: 12 }, () => 0),
    }))
    .filter((p) => p.allTime > 0 || p.revisions > 0)
    .sort((a, b) => b.year - a.year || b.allTime - a.allTime || a.name.localeCompare(b.name));

  const thisYear = new Date().getFullYear();
  const firstIso = iso(firstRows[0]?.first ?? null);
  const firstYear = firstIso ? new Date(firstIso).getFullYear() : thisYear;
  const years: number[] = [];
  for (let y = Math.max(thisYear, year); y >= Math.min(firstYear, year); y--) years.push(y);

  return {
    year,
    years,
    people,
    idle: rows.length - people.length,
    totals: {
      year: people.reduce((s, p) => s + p.year, 0),
      allTime: people.reduce((s, p) => s + p.allTime, 0),
    },
    generatedAt: new Date().toISOString(),
  };
}
