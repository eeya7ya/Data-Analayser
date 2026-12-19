import BrandMark from "@/components/BrandMark";

/**
 * Inline brand loader: the logo's double-T mark, its two T's sliding in
 * along the logo's slant one after the other. Scales with `size` (the mark's
 * height in px). Used inside buttons, panels and tab bodies.
 *
 * No "use client", no runtime style injection: the keyframes live in
 * globals.css, so it animates on the first paint (server-rendered too).
 *
 *   <Spinner />                           bare 16-px indicator, brand red.
 *   <Spinner size={20} label="Loading…"/> with text on the right.
 *   <Spinner className="text-white" />    recoloured (e.g. on a red button).
 */
export default function Spinner({
  size = 16,
  className = "",
  label,
}: {
  size?: number;
  className?: string;
  label?: string;
}) {
  // A caller-supplied text colour (e.g. "text-white" inside a red button)
  // recolours the mark; otherwise it is brand red.
  const hasTone = /(^|\s)text-/.test(className);
  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 ${hasTone ? "" : "text-magic-red"} ${className}`}
    >
      <BrandMark
        animated
        style={{ height: size, width: Math.round(size * 0.81), flexShrink: 0 }}
      />
      {label && (
        <span
          className={`text-xs font-medium ${hasTone ? "opacity-80" : "text-magic-graphite"}`}
        >
          {label}
        </span>
      )}
    </span>
  );
}
