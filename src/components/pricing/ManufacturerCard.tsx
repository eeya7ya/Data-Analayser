"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Factory,
  FolderOpen,
  ArrowRight,
  Trash2,
  Tag,
  AlertTriangle,
} from "@/lib/icons";
import { cn } from "@/lib/pricing/utils";
import { getManufacturerColor } from "@/lib/pricing/manufacturerColors";
import { IconTile } from "@/components/dashboard/kit";

interface Props {
  id: number;
  name: string;
  color?: string | null;
  tag?: string | null;
  projectCount: number;
  /** Owner this card represents. For admins the same manufacturer can appear
   *  multiple times (once per user), so we scope the link by owner to keep
   *  projects isolated per user. */
  ownerUserId?: number | null;
  onDelete?: (id: number) => void;
}

export function ManufacturerCard({ id, name, color, tag, projectCount, ownerUserId, onDelete }: Props) {
  const palette = getManufacturerColor(color);
  const href =
    ownerUserId != null
      ? `/pricing/manufacturer/${id}?owner=${ownerUserId}`
      : `/pricing/manufacturer/${id}`;

  // Two-stage delete confirmation (0 = idle, 1 = confirm, 2 = final confirm).
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const [busy, setBusy] = useState(false);

  const projLabel = `${projectCount} ${projectCount === 1 ? "sheet" : "sheets"}`;

  return (
    <div
      className={cn(
        "group relative flex h-full flex-col rounded-[24px] p-5",
        "border border-white/70 bg-white/60 shadow-mt-card backdrop-blur-xl",
        "transition-all duration-300",
        "hover:-translate-y-0.5 hover:border-white hover:bg-white/80 hover:shadow-mt-lift"
      )}
    >
      {/* Delete button — always visible, muted until hover. */}
      {onDelete && stage === 0 && (
        <button
          type="button"
          aria-label={`Delete ${name}`}
          onClick={(e) => {
            e.preventDefault();
            setStage(1);
          }}
          className="absolute right-3.5 top-3.5 z-10 rounded-full p-1.5 text-magic-graphite/40 transition-all hover:bg-magic-red/10 hover:text-magic-red"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}

      {/* Two-stage delete confirmation overlay */}
      {onDelete && stage > 0 && (
        <div className="absolute inset-0 z-20 flex flex-col justify-center rounded-[24px] border border-magic-red/20 bg-white/95 p-5">
          <div className="mb-2 flex items-center gap-2 text-magic-red">
            <AlertTriangle className="h-5 w-5 flex-shrink-0" />
            <span className="text-sm font-semibold">
              {stage === 1 ? "Delete this manufacturer?" : "Are you sure?"}
            </span>
          </div>
          <p className="mb-4 text-xs leading-relaxed text-magic-graphite">
            {stage === 1 ? (
              <>
                <span className="font-semibold text-magic-charcoal">{name}</span> and
                its {projLabel} will be removed from your dashboard.
              </>
            ) : (
              <>
                This removes{" "}
                <span className="font-semibold text-magic-charcoal">{name}</span>{" "}
                and its {projLabel}. Click confirm to proceed.
              </>
            )}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={(e) => {
                e.preventDefault();
                setStage(0);
              }}
              className="rounded-full border border-black/10 bg-white px-3.5 py-1.5 text-xs font-semibold text-magic-charcoal transition-all hover:bg-black/[0.04] disabled:opacity-40"
            >
              Cancel
            </button>
            {stage === 1 ? (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setStage(2);
                }}
                className="rounded-full bg-magic-red px-3.5 py-1.5 text-xs font-semibold text-white transition-all hover:bg-magic-crimson"
              >
                Delete
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={(e) => {
                  e.preventDefault();
                  setBusy(true);
                  onDelete(id);
                }}
                className="rounded-full bg-magic-crimson px-3.5 py-1.5 text-xs font-semibold text-white transition-all hover:bg-[#9a0f09] disabled:opacity-60"
              >
                {busy ? "Deleting…" : "Yes, delete"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Icon + name. The colour the user picked stays as a small dot so
          same-name manufacturers can still be told apart. */}
      <div className="flex items-start gap-3 pr-8">
        <IconTile icon={Factory} tone="dark" />
        <div className="min-w-0">
          <h3 className="truncate text-[15px] font-bold leading-tight text-magic-charcoal">
            {name}
          </h3>
          <div className="mt-1 flex items-center gap-1.5 text-[12px] text-magic-graphite">
            <span
              aria-hidden
              className={cn("h-2 w-2 shrink-0 rounded-full", palette.dot)}
            />
            <FolderOpen className="h-3.5 w-3.5" />
            {projectCount} {projectCount === 1 ? "project" : "projects"}
          </div>
        </div>
      </div>

      {tag ? (
        <div className="mt-3">
          <span className="inline-flex items-center gap-1 rounded-full border border-black/[0.07] bg-white/80 px-2.5 py-0.5 text-[11px] font-semibold text-magic-graphite">
            <Tag className="h-2.5 w-2.5" />
            {tag}
          </span>
        </div>
      ) : null}

      {/* Keeps the button on the card floor when cards share a row. */}
      <div className="min-h-5 flex-1" />

      {/* Open link */}
      <Link
        href={href}
        className={cn(
          "flex items-center justify-between rounded-full px-4 py-2.5",
          "bg-magic-charcoal text-[13px] font-semibold text-white",
          "shadow-[0_8px_18px_-10px_rgba(0,0,0,0.6)] transition-all",
          "hover:bg-magic-red hover:shadow-mt-red"
        )}
      >
        Open sheet
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </div>
  );
}
