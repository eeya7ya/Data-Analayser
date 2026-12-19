import type { ReactNode } from "react";
import { BrandTick } from "@/components/dashboard/kit";

/**
 * Inner-page heading in the dashboard style: a small red double-tick
 * eyebrow, a big charcoal title, one line of context and actions on the
 * right. Works in server and client components (no hooks).
 */
export default function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
  className = "",
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={`flex flex-wrap items-end justify-between gap-4 pb-1 ${className}`}>
      <div className="min-w-0">
        {eyebrow && (
          <p className="flex h-4 items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-magic-graphite">
            <BrandTick />
            {eyebrow}
          </p>
        )}
        <h1 className="mt-2 text-[26px] font-bold tracking-tight text-magic-charcoal sm:text-[30px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-magic-graphite">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
