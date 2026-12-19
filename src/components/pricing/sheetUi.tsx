import type { ReactNode } from "react";
import { BrandTick } from "@/components/dashboard/kit";

/**
 * Shared look for the pricing sheet (manufacturer workspace), matching the
 * dashboard: frosted-glass cards, a red double-tick section title, soft
 * rounded fields and one family of buttons.
 */

/** Frosted card — same recipe as the dashboard's GLASS. */
export const SHEET_CARD =
  "rounded-[24px] border border-white/70 bg-white/60 shadow-mt-card backdrop-blur-xl";

const BTN =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-[13px] font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50";

/** Quiet white button. */
export const BTN_GHOST = `${BTN} border border-black/[0.08] bg-white/85 text-magic-charcoal hover:border-black/[0.14] hover:bg-white`;
/** Quiet button that turns red on hover (delete / clear). */
export const BTN_DANGER = `${BTN} border border-black/[0.08] bg-white/85 text-magic-graphite hover:border-magic-red/30 hover:bg-magic-red/[0.06] hover:text-magic-red`;
/** Charcoal button (save, add row). */
export const BTN_DARK = `${BTN} bg-magic-charcoal text-white shadow-[0_8px_18px_-10px_rgba(0,0,0,0.6)] hover:bg-black`;
/** Brand red call to action (convert to quotation). */
export const BTN_RED = `${BTN} bg-gradient-to-br from-magic-red to-magic-crimson text-white shadow-mt-red hover:-translate-y-0.5`;

/** Text / date field. */
export const FIELD =
  "w-full rounded-xl border border-black/[0.08] bg-white/90 px-3.5 py-2.5 text-sm text-magic-charcoal placeholder:text-magic-graphite/50 transition-colors focus:border-black/20 focus:outline-none focus:ring-4 focus:ring-black/[0.04]";

/** Small caps label above a field. */
export const FIELD_LABEL =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-magic-graphite";

/** Red double-tick + caps label + hairline, with optional items on the right. */
export function SheetTitle({
  label,
  meta,
  aside,
  asideClassName = "flex flex-wrap items-center gap-2",
}: {
  label: string;
  meta?: ReactNode;
  aside?: ReactNode;
  /** Layout of the right-hand group (default: wrapping row). */
  asideClassName?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <BrandTick />
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-magic-graphite">{label}</h2>
      {meta}
      <span className="hidden h-px min-w-[24px] flex-1 bg-black/[0.07] sm:block" />
      {aside && <div className={asideClassName}>{aside}</div>}
    </div>
  );
}

/** Glass section card with a title row. */
export function SheetCard({
  title,
  meta,
  aside,
  children,
  className = "",
}: {
  title?: string;
  meta?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`${SHEET_CARD} p-5 sm:p-6 ${className}`}>
      {title && <SheetTitle label={title} meta={meta} aside={aside} />}
      <div className={title ? "mt-5" : ""}>{children}</div>
    </section>
  );
}
