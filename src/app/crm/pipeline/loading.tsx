import TopBarSkeleton from "@/components/TopBarSkeleton";
import PageLoader from "@/components/PageLoader";

/**
 * Route-level loading UI for the pipeline. The page server-component does role
 * resolution + ensureSchema before the client board mounts, so without this the
 * route showed a blank gap. Next renders this instantly on navigation.
 */
export default function PipelineLoading() {
  return (
    <div className="mt-page min-h-screen">
      <TopBarSkeleton />
      <main className="mx-auto max-w-screen-2xl space-y-6 px-4 pb-14 pt-7 sm:px-6 lg:px-10">
        <PageLoader fullScreen label="Loading your pipeline…" />
      </main>
    </div>
  );
}
