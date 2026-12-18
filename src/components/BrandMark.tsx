/**
 * The logo's double-T mark ("TT" of Magic Tech) as a vector, traced from
 * /logo.png so it lines up with the real logo. Both T's lean right at the
 * logo's slant (about 18°: 1 unit across for every 3 down).
 *
 * Server-safe (no "use client"): it renders inside loading.tsx skeletons
 * and animates from CSS keyframes in globals.css, so it moves on first paint.
 *
 *   <BrandMark className="h-6" />            static mark, brand red
 *   <BrandMark animated className="h-4" />   the loader animation
 *
 * The fill is `currentColor`, so a parent `text-*` class recolours it
 * (e.g. white on a red button).
 */
export const BRAND_MARK_VIEWBOX = "0 0 590 727";

// First (upper) T and second (lower) T, in logo pixel units.
const T1 = "M36 0H292Q315 0 309 20L115 601H4L168 108H0Z";
const T2 = "M337 108H589L553 218H384L216 727H106L304 130Q311 108 337 108Z";
export const BRAND_MARK_PATHS = [T1, T2] as const;

export default function BrandMark({
  animated = false,
  className = "",
  style,
}: {
  animated?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      viewBox={BRAND_MARK_VIEWBOX}
      aria-hidden="true"
      focusable="false"
      className={`${animated ? "mt-tt-loader" : ""} ${className}`}
      style={{ overflow: "hidden", ...style }}
      fill="currentColor"
    >
      <path className="mt-tt-a" d={T1} />
      <path className="mt-tt-b" d={T2} />
    </svg>
  );
}
