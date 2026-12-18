import TopBarSkeleton from "@/components/TopBarSkeleton";
import PageLoader from "@/components/PageLoader";
import { GlassBackdrop } from "@/components/dashboard/glass";

export default function DashboardLoading() {
  return (
    <div className="relative isolate min-h-screen">
      <GlassBackdrop />
      <TopBarSkeleton />
      <main className="mx-auto max-w-[1400px] px-4 pb-14 pt-7 sm:px-6 lg:px-10">
        <PageLoader fullScreen label="Loading your dashboard…" />
      </main>
    </div>
  );
}
