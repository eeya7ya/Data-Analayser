import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { ensureSchema } from "@/lib/db";
import TopBar from "@/components/TopBar";
import SyncFolderClient from "@/components/SyncFolderClient";
import PageHeader from "@/components/PageHeader";

export const dynamic = "force-dynamic";

/**
 * /sync — the personal "Sync folder" surface. Available to every signed-in
 * user. Mirrors their own files (uploads + files in the clients/projects they
 * own) to/from a folder they pick on their PC, while the app tab is open in a
 * Chromium browser. All the actual filesystem work happens client-side in
 * SyncFolderClient (File System Access API); the server only serves the file
 * manifest and the existing per-file presign/upload endpoints.
 */
export default async function SyncPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  await ensureSchema();

  return (
    <div className="mt-page flex min-h-screen flex-col">
      <TopBar user={user} />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 pb-14 pt-7 sm:px-6 lg:px-10">
        <PageHeader
          eyebrow="Files"
          title="Sync folder"
          subtitle="Keep a folder on your PC mirrored with your files in the app."
        />
        <SyncFolderClient />
      </main>
    </div>
  );
}
