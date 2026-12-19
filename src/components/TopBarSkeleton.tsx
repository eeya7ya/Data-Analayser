import Image from "next/image";

/**
 * Static, no-DB, no-auth version of <TopBar /> used by every loading.tsx
 * boundary. Keeping the header in place during navigation stops the whole
 * page from visibly jumping while the real server component finishes
 * rendering — the user gets an instant response instead of staring at the
 * previous page for a couple of seconds.
 */
export default function TopBarSkeleton() {
  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-5">
      <div className="mx-auto flex max-w-screen-2xl items-center justify-between gap-3 rounded-[22px] border border-white/70 bg-white/70 px-2.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_14px_34px_-20px_rgba(20,20,20,0.35)] backdrop-blur-xl sm:px-3">
        <div className="flex items-center gap-2">
          <span className="h-10 w-10 rounded-full border border-black/[0.06] bg-white/80" />
          <Image
            src="/logo.png"
            alt="Magic Tech"
            width={680}
            height={200}
            priority
            className="ml-1 h-8 w-auto object-contain sm:h-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="h-10 w-10 rounded-full border border-black/[0.06] bg-white/80" />
          <span className="h-10 w-10 rounded-full border border-black/[0.06] bg-white/80" />
          <span className="hidden h-10 w-36 animate-pulse rounded-full bg-black/[0.05] sm:block" />
          <span className="h-10 w-10 rounded-full bg-magic-charcoal" />
        </div>
      </div>
    </header>
  );
}
