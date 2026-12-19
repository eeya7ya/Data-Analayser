import type { Stage } from "@/lib/pipeline";

/**
 * Data shapes for the role dashboard. Kept in a plain module (no "use client")
 * so the server page can build them and hand them to the client board.
 */

export type TrendPoint = { label: string; count: number };

/** The same series bucketed three ways, for the Daily / Weekly / Monthly switch. */
export type TrendSet = {
  daily: TrendPoint[];
  weekly: TrendPoint[];
  monthly: TrendPoint[];
};

export type Outcomes = { won: number; lost: number; held: number };

export type Slice = { name: string; value: number };

/** Shared CRM counts for the top strip (rows the user owns). */
export interface CrmCounts {
  quotations: number;
  clients: number;
  companies: number;
  projects: number;
}

/** Presales: quotations they author, and how many the client accepted. */
export interface PresalesBlock {
  trend: TrendSet;
  outcomes: Outcomes;
  status: Slice[];
}

/** Sales: deals they close, their win rate and where their book sits. */
export interface SalesBlock {
  dealsWon: number;
  trend: TrendSet;
  outcomes: Outcomes;
  stages: Array<{ stage: Stage; value: number }>;
}

export interface ExecutionProject {
  id: number;
  name: string;
  status: string;
  role: string;
  notes: string | null;
  client_name: string | null;
  updated_at: string;
  /** Derived completion % (latest reported progress; 100 once `done`). */
  completion: number;
}

/** Projects: what was pushed to them and how far along it is. */
export interface ProjectsBlock {
  isManager: boolean;
  kpis: {
    myProjects: number;
    inExecution: number;
    completed: number;
    myReports: number;
    awaitingAssignment: number;
  };
  /** Execution reports they filed, bucketed. */
  trend: TrendSet;
  projects: ExecutionProject[];
}

export interface StorageCheckRow {
  id: number;
  quotation_id: number;
  quotation_ref: string;
  project_name: string | null;
  item_count: number;
  created_at: string;
}

/** Storage: stock checks waiting on them, and how fast they answer. */
export interface StorageBlock {
  kpis: { pendingChecks: number; answeredChecks: number };
  /** Stock checks answered, bucketed. */
  trend: TrendSet;
  checks: StorageCheckRow[];
}

export type RoleKey = "presales" | "sales" | "projects" | "storage";

export interface RoleDashboardData {
  /** Null when the user has no CRM hat (projects / storage only). */
  crm: CrmCounts | null;
  presales?: PresalesBlock;
  sales?: SalesBlock;
  projects?: ProjectsBlock;
  storage?: StorageBlock;
}

/* ── admin ──────────────────────────────────────────────────────────────── */

export interface DepartmentRow {
  code: string;
  users: number;
  quotations: number;
}

/** One person's quotation count, for the admin leaderboard. */
export interface AchievementRow {
  id: number;
  name: string;
  department: string | null;
  thisYear: number;
  allTime: number;
}

export interface AdminDashboardData {
  kpis: {
    users: number;
    admins: number;
    withRole: number;
    departments: number;
  };
  departments: DepartmentRow[];
  /** Company-wide quotations created, bucketed. */
  trend: TrendSet;
  /** Top people by quotations created this year. */
  leaders: AchievementRow[];
}
