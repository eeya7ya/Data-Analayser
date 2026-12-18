"use client";

import BackButton from "@/components/BackButton";
import { BrandTick, IconTile } from "@/components/dashboard/kit";
import { FileText } from "@/lib/icons";

/**
 * Title block for the Quotation Designer, in the same style as the pricing
 * sheet: red double-tick + "Back" caps link, then a dark icon tile with the
 * page title and one line of help text.
 */
export default function DesignerHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <header className="no-print mb-6">
      <div className="flex items-center gap-2.5">
        <BrandTick />
        <BackButton
          fallbackHref="/crm"
          fallbackLabel="Back"
          className="!text-[11px] font-semibold uppercase tracking-[0.18em] !text-magic-graphite hover:!text-magic-red"
        />
      </div>
      <div className="mt-3 flex items-center gap-3.5">
        <IconTile icon={FileText} tone="dark" />
        <div className="min-w-0">
          <h1 className="truncate text-[24px] font-bold tracking-tight text-magic-charcoal sm:text-[30px]">
            {title}
          </h1>
          <p className="mt-0.5 text-[13px] text-magic-graphite">{subtitle}</p>
        </div>
      </div>
    </header>
  );
}
