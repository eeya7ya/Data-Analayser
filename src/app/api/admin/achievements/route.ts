import { NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";
import { requireReadAll } from "@/lib/auth";
import { getQuotationAchievements } from "@/lib/achievements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/admin/achievements?year=2026
 *
 * The admin "Team report": quotations each person created in the year and
 * since the app started. Read-only; admins and viewers only, scoped to their
 * own tenant (see getQuotationAchievements).
 */
export async function GET(req: Request) {
  try {
    const user = await requireReadAll();
    await ensureSchema();
    const raw = Number(new URL(req.url).searchParams.get("year"));
    const now = new Date().getFullYear();
    const year = Number.isInteger(raw) && raw >= 2000 && raw <= now ? raw : now;
    const report = await getQuotationAchievements(user.id, year);
    return NextResponse.json(report);
  } catch (err) {
    const msg = (err as Error).message;
    const status = msg === "UNAUTHENTICATED" ? 401 : msg === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
