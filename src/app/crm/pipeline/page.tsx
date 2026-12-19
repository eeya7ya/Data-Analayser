import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { ensureSchema } from "@/lib/db";
import { getUserModuleRoles } from "@/lib/modules";
import TopBar from "@/components/TopBar";
import PipelineBoardClient from "@/components/PipelineBoardClient";
import PageHeader from "@/components/PageHeader";

export const dynamic = "force-dynamic";

/**
 * /crm/pipeline — the Quote-to-Delivery pipeline. One Kanban across the whole
 * lifecycle (quoting → approval → won/held → execution → delivered), priced
 * with each quotation's real BoQ total and a weighted forecast on top. This is
 * the single pipeline view; the old standalone Held/Won/Lost board
 * (/crm/sales-pipeline) now redirects here.
 */
export default async function PipelinePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  await ensureSchema();

  // Admin is deliberately NOT granted access — it is for the entry panel,
  // backups and configuration, not for monitoring deals. Access is a CRM
  // sales / sales_manager grant, OR the read-only `viewer` role: a viewer
  // observes the whole pipeline but cannot act on any deal.
  const grants = await getUserModuleRoles(user.id);
  const isSales = grants.some(
    (g) =>
      g.module === "crm" && (g.role === "sales" || g.role === "sales_manager"),
  );
  const isViewer = user.role === "viewer";
  if (!isSales && !isViewer) {
    return (
      <div className="mt-page min-h-screen">
        <TopBar user={user} />
        <main className="mx-auto max-w-screen-2xl px-4 pb-14 pt-7 sm:px-6 lg:px-10">
          <PageHeader
            eyebrow="CRM / Pipeline"
            title="Quote-to-Delivery pipeline"
            subtitle="You need a sales role to see the pipeline."
          />
        </main>
      </div>
    );
  }

  return (
    <div className="mt-page min-h-screen">
      <TopBar user={user} />
      <main className="mx-auto max-w-screen-2xl space-y-6 px-4 pb-14 pt-7 sm:px-6 lg:px-10">
        <PageHeader
          eyebrow={
            <>
              <Link href="/crm?tool=sales" className="hover:text-magic-red">
                CRM
              </Link>
              <span className="text-magic-graphite/50">/</span>
              Pipeline
            </>
          }
          title="Quote-to-Delivery pipeline"
          subtitle="Every live deal from quote to delivery, valued by its real BoQ total with a weighted forecast on top."
        />

        <PipelineBoardClient readOnly={!isSales} />
      </main>
    </div>
  );
}
