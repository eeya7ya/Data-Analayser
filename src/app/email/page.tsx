import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import TopBar from "@/components/TopBar";
import EmailClient from "@/components/EmailClient";

export const dynamic = "force-dynamic";

export default async function EmailPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return (
    <div className="mt-page min-h-screen">
      <TopBar user={user} />
      <main className="mx-auto max-w-screen-2xl px-4 pb-14 pt-7 sm:px-6 lg:px-10">
        <EmailClient />
      </main>
    </div>
  );
}
