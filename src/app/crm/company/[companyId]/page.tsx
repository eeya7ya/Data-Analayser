import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionUser, canReadAll } from "@/lib/auth";
import { sql, ensureSchema } from "@/lib/db";
import { syncCompanyPeopleAndFolders } from "@/lib/crmPeople";
import { assignedCompanyIds, assignedFolderIds } from "@/lib/projectAccess";
import TopBar from "@/components/TopBar";
import ContactsPanel, { type ContactRow } from "@/components/ContactsPanel";
import { EditCompanyButton } from "@/components/EditCompanyDialog";

export const dynamic = "force-dynamic";

/**
 * /crm/company/[companyId] — one company entity with its unified
 * "People at this company" list. Each person is both a contact and a
 * client: their row links to the existing client-folder drill-down at
 * /crm/company/[companyId]/clients/[folderId], so projects + quotations
 * surface one click away.
 *
 * Legacy data — bare contacts and bare "+ New client" folders — is
 * reconciled by syncCompanyPeopleAndFolders so nothing disappears
 * after the merge.
 */

interface CompanyRow {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  size_bucket: string | null;
  notes: string | null;
  owner_id: number | null;
  deleted_at: string | null;
}

const TOOL_LABELS: Record<string, string> = {
  sales: "Sales",
  presales: "Presales",
  projects: "Projects",
};

export default async function CompanyDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ companyId: string }>;
  searchParams: Promise<{ tool?: string }>;
}) {
  const { companyId: idParam } = await params;
  const { tool } = await searchParams;
  const toolLabel = tool ? TOOL_LABELS[tool] : undefined;
  const toolQuery = toolLabel ? `?tool=${tool}` : "";
  const companyId = Number(idParam);
  if (!Number.isFinite(companyId) || companyId <= 0) notFound();

  const user = await getSessionUser();
  if (!user) redirect("/login");
  await ensureSchema();

  const q = sql();
  const cRows = (await q`
    select id, name, website, industry, size_bucket, notes,
           owner_id, deleted_at
    from companies where id = ${companyId}
  `) as CompanyRow[];
  if (cRows.length === 0) {
    // Soft-migration fallback: a pre-refactor bookmark to
    // /crm/company/<folderId> would land here with a folder ID, not a
    // company ID. Redirect to the legacy folder page so the user's
    // data is still reachable — no 404 just because the URL semantics
    // changed mid-flight.
    const folderCheck = (await q`
      select id from client_folders where id = ${companyId} and deleted_at is null
    `) as Array<{ id: number }>;
    if (folderCheck.length > 0) {
      redirect(`/folder/${companyId}`);
    }
    notFound();
  }
  const company = cRows[0];

  const isAdmin = canReadAll(user);
  const ownsCompany = isAdmin || company.owner_id === user.id;
  // A technician reaches a company only through a project assigned to them,
  // and then sees just the people/clients behind those assigned projects.
  const assignedCo = isAdmin ? [] : await assignedCompanyIds(user.id);
  if (!ownsCompany && !assignedCo.includes(companyId)) {
    return (
      <div className="mt-page min-h-screen">
        <TopBar user={user} />
        <main className="max-w-3xl mx-auto p-6 text-center">
          <h1 className="mb-2 text-[26px] font-bold tracking-tight text-magic-charcoal sm:text-[28px]">
            You don&apos;t have access to this company
          </h1>
          <p className="text-sm text-magic-ink/60">
            Ask the owner to share access or an admin to grant module roles.
          </p>
          <Link
            href="/crm/company"
            className="inline-block mt-4 rounded-lg border border-magic-border px-3 py-1.5 text-sm font-semibold hover:bg-magic-soft transition-colors"
          >
            ← All companies
          </Link>
        </main>
      </div>
    );
  }
  // Folders this user is assigned to — used to narrow the people list for a
  // technician who only has assigned-work access (empty for owners/admins).
  const assignedFolders = ownsCompany ? [] : await assignedFolderIds(user.id);

  // Reconcile contacts ↔ folders so the unified "People at this company"
  // list shows every person and every legacy client folder. Only the owner
  // (or an admin) runs the sync — a technician's read-only visit must never
  // re-own folders; the owner's visits keep the data reconciled.
  if (ownsCompany) {
    await syncCompanyPeopleAndFolders({
      companyId,
      userId: user.id,
      isAdmin,
    });
  }

  const contactRows = (await q`
    select c.id, c.owner_id, c.folder_id, c.company_id,
           c.first_name, c.last_name, c.email, c.phone, c.title, c.notes,
           c.deleted_at,
           coalesce((select count(*) from projects p
              where p.folder_id = c.folder_id and p.deleted_at is null), 0)::int as project_count,
           coalesce((select count(*) from quotations qq
              where qq.folder_id = c.folder_id and qq.deleted_at is null), 0)::int as quotation_count
    from contacts c
    where c.company_id = ${companyId} and c.deleted_at is null
      and (${ownsCompany}::boolean or c.folder_id = any(${assignedFolders}::int[]))
    order by coalesce(c.last_name, ''), coalesce(c.first_name, '')
    limit 200
  `) as ContactRow[];

  return (
    <div className="mt-page min-h-screen">
      <TopBar user={user} />
      <main className="max-w-5xl mx-auto px-6 py-8 lg:px-10 space-y-5">
        <div>
          <div className="text-xs text-magic-ink/50">
            <Link href="/" className="hover:text-magic-red">
              Dashboard
            </Link>{" "}
            <span>→</span>{" "}
            <Link href="/crm" className="hover:text-magic-red">
              CRM
            </Link>{" "}
            {toolLabel && (
              <>
                <span>→</span>{" "}
                <Link
                  href={`/crm?tool=${tool}`}
                  className="hover:text-magic-red"
                >
                  {toolLabel}
                </Link>{" "}
              </>
            )}
            <span>→</span>{" "}
            <Link
              href={`/crm/company${toolQuery}`}
              className="hover:text-magic-red"
            >
              Companies
            </Link>
          </div>
          <div className="mt-1 flex items-center gap-3">
            <h1 className="text-[26px] font-bold tracking-tight text-magic-charcoal sm:text-[28px]">
              {company.name}
              {company.deleted_at && (
                <span className="ml-2 inline-flex items-center rounded-full border border-warm-300 bg-warm-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-warm-800 align-middle">
                  Archived
                </span>
              )}
            </h1>
            <EditCompanyButton
              company={{
                id: company.id,
                name: company.name,
                website: company.website,
                industry: company.industry,
                size_bucket: company.size_bucket,
                notes: company.notes,
              }}
            />
          </div>
          <div className="mt-1 text-xs text-magic-ink/60 flex flex-wrap gap-x-4 gap-y-1">
            {company.industry && <span>{company.industry}</span>}
            {company.website && (
              <a
                href={
                  company.website.startsWith("http")
                    ? company.website
                    : `https://${company.website}`
                }
                target="_blank"
                rel="noreferrer"
                className="hover:text-magic-red"
              >
                {company.website}
              </a>
            )}
            {company.size_bucket && <span>{company.size_bucket}</span>}
          </div>
          {company.notes && (
            <p className="mt-3 text-sm text-magic-ink/80 whitespace-pre-line">
              {company.notes}
            </p>
          )}
        </div>

        <section>
          <h2 className="text-lg font-semibold text-magic-ink mb-3">
            People at this company
            <span className="ml-2 text-xs font-normal text-magic-ink/60">
              ({contactRows.length})
            </span>
          </h2>
          <p className="text-xs text-magic-ink/50 -mt-2 mb-3">
            Each person is a client — click the name to open their projects
            and quotations.
          </p>
          <ContactsPanel
            initial={contactRows}
            companyId={companyId}
            folderId={null}
            linkBase={`/crm/company/${companyId}/clients`}
          />
        </section>
      </main>
    </div>
  );
}
