import TopBarSkeleton from "@/components/TopBarSkeleton";
import PageLoader from "@/components/PageLoader";

/**
 * Opening loader (dashboard). Same look as every inner page's loader: the
 * quiet page background, the top bar in place and the logo loading in the
 * middle — no large brand artwork while the dashboard is on its way.
 */
export default function DashboardLoading() {
  return (
    <div className="mt-page min-h-screen">
      <TopBarSkeleton />
      <main className="mx-auto max-w-[1400px] px-4 pb-14 pt-7 sm:px-6 lg:px-10">
        <PageLoader fullScreen label="Loading your dashboard…" />
      </main>
    </div>
  );
}
