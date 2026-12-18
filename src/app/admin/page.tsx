import { redirect } from "next/navigation";
import { canReadAll, getSessionUser } from "@/lib/auth";
import TopBar from "@/components/TopBar";
import AdminTabs from "@/components/AdminTabs";
import PageHeader from "@/components/PageHeader";
import { getAppSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  // Kick the settings fetch off in parallel with the auth check so its
  // DB round-trip overlaps with the JWT verification. `fresh: true`
  // bypasses the per-instance cache so the admin always seeds the form
  // from the latest persisted row — on Vercel each lambda keeps its own
  // cache, so without a fresh read a reload landing on a different
  // instance would render pre-save values.
  const settingsPromise = getAppSettings({ fresh: true });
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!canReadAll(user)) redirect("/crm");
  const readOnly = user.role !== "admin";
  const settings = await settingsPromise;
  const sp = await searchParams;
  return (
    <div className="mt-page min-h-screen">
      <TopBar user={user} />
      <main className="mx-auto w-full max-w-[1800px] px-4 pb-14 pt-7 sm:px-6 lg:px-10">
        <PageHeader
          className="mb-5"
          eyebrow="Administration"
          title="Admin console"
          subtitle="People, roles, the team report, settings and backups."
        />
        {readOnly && (
          <div className="mb-4 rounded-2xl border border-warm-200 bg-warm-50/90 px-4 py-2.5 text-sm text-warm-900">
            You&apos;re signed in as a <strong>viewer</strong>. Every tab is
            visible, but Save / Create / Delete actions are disabled.
          </div>
        )}
        <AdminTabs
          initialSettings={settings}
          readOnly={readOnly}
          initialTab={sp.tab}
        />
      </main>
    </div>
  );
}
