/**
 * Hero-screen loader: the Magic Tech logo "loads" itself. A faint grey copy
 * of the logo sits underneath, and the full-colour logo wipes in over it with
 * an edge slanted at the same angle as the logo's T's, holds, gets a light
 * glint, then wipes out to the right and repeats. Used by every
 * `loading.tsx` route skeleton and full-card loading states.
 *
 * No "use client", no runtime style injection: the keyframes live in
 * globals.css, so it animates on the very first paint, including inside
 * server-rendered route loaders before any client JS runs.
 *
 *   <PageLoader />                              defaults.
 *   <PageLoader label="Building your deal…" />  custom message.
 *   <PageLoader fullScreen />                   pads to the viewport.
 */
export default function PageLoader({
  label = "Hang tight, almost there…",
  fullScreen = false,
  className = "",
}: {
  label?: string;
  fullScreen?: boolean;
  className?: string;
}) {
  const wrapperClass = fullScreen
    ? `flex min-h-[60vh] w-full flex-col items-center justify-center gap-6 ${className}`
    : `flex w-full flex-col items-center justify-center gap-5 py-10 ${className}`;

  return (
    <div role="status" aria-live="polite" className={wrapperClass}>
      <div
        aria-hidden="true"
        className="mt-logo-loader"
        style={{ width: fullScreen ? 236 : 188 }}
      >
        {/* Plain <img>: this component also renders in server loaders. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" className="mt-logo-ghost" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" className="mt-logo-fill" />
        <span className="mt-logo-shine" />
      </div>
      <p className="m-0 text-center text-sm font-medium tracking-wide text-magic-graphite">
        {label}
      </p>
    </div>
  );
}
