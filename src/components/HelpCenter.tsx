"use client";

import { useEffect, useMemo, useState } from "react";
import {
  X,
  Search,
  ChevronDown,
  HelpCircle,
  Compass,
  NotebookPen,
  Briefcase,
  ClipboardList,
  BadgeCheck,
  Tags,
  FolderKanban,
  Boxes,
  Truck,
  ShieldCheck,
  BookOpen,
  type LucideIcon,
} from "@/lib/icons";
import type { SessionUser } from "@/lib/auth";
import { canReadAll } from "@/lib/authShared";
import { docsForUser, type Grant, type HelpDoc } from "@/lib/help/content";
import { BrandTick, IconTile } from "@/components/dashboard/kit";

interface ModuleRole {
  module: string;
  role: string;
}

const ICONS: Record<string, LucideIcon> = {
  Compass,
  NotebookPen,
  Briefcase,
  ClipboardList,
  BadgeCheck,
  Tags,
  FolderKanban,
  Boxes,
  Truck,
  ShieldCheck,
  BookOpen,
};

// Icon tiles follow the brand: the "start here" guide (tone "red") gets the
// red tile, every role guide gets the charcoal one — no rainbow per role.
const tileTone = (tone: string): "red" | "dark" => (tone === "red" ? "red" : "dark");

/** Help-marker glyph used in the guide text; drawn as the real icon. */
const MARK = "\u2370";

/** Render guide text, swapping each marker glyph for the inline help icon. */
function withMarks(text: string) {
  if (!text.includes(MARK)) return text;
  return text.split(MARK).flatMap((part, i) =>
    i === 0
      ? [part]
      : [
          <span
            key={i}
            className="mx-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-white align-[-3px] text-magic-red ring-1 ring-black/[0.1]"
          >
            <HelpCircle className="h-3 w-3" />
          </span>,
          part,
        ],
  );
}

/** Flatten a doc's text so the search box can match section content too. */
function docText(doc: HelpDoc): string {
  const parts = [doc.title, doc.intro];
  for (const s of doc.sections) {
    parts.push(s.heading, s.body, ...(s.steps ?? []));
  }
  return parts.join(" ").toLowerCase();
}

/**
 * The Help Center — a right-hand drawer that mirrors the SideNav's slide
 * motion (so the app's "moving UI" feels consistent) but opens from the
 * opposite side to stay distinct from navigation. It shows the walk-through
 * documentation, filtered to the signed-in user's role: a salesperson reads
 * Sales, a technician reads Projects, an admin reads everything. A search box
 * narrows across every visible doc.
 */
export default function HelpCenter({
  open,
  onClose,
  user,
  moduleRoles,
}: {
  open: boolean;
  onClose: () => void;
  user: SessionUser;
  moduleRoles: ModuleRole[] | null;
}) {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  const isAdmin = canReadAll(user);
  const grants: Grant[] = moduleRoles ?? [];

  const docs = useMemo(
    () => docsForUser({ isAdmin, grants }),
    // grants identity changes when moduleRoles changes; stringify to keep the
    // memo honest without depending on a fresh array reference each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isAdmin, JSON.stringify(grants)],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return docs;
    return docs.filter((d) => docText(d).includes(q));
  }, [docs, query]);

  // Open the first doc by default so the panel is never a wall of collapsed
  // rows; re-anchor it whenever the visible set changes.
  useEffect(() => {
    if (!open) return;
    setExpanded((cur) => {
      if (cur && filtered.some((d) => d.id === cur)) return cur;
      return filtered[0]?.id ?? null;
    });
  }, [open, filtered]);

  // Close on Escape for keyboard users.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <>
      {/* Backdrop — plain dim layer (no blur, matching the SideNav). */}
      <div
        aria-hidden={!open}
        onClick={onClose}
        className={`fixed inset-0 z-50 bg-magic-ink/40 transition-opacity duration-200 ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      {/* Floating drawer — the SideNav's twin, opening from the right. */}
      <aside
        role="dialog"
        aria-label="Help center"
        aria-hidden={!open}
        className={`fixed inset-y-3 right-3 z-50 flex w-[400px] max-w-[calc(92vw-12px)] flex-col overflow-hidden rounded-[24px] border border-white/80 bg-[#F7F7F8] shadow-[0_30px_60px_-24px_rgba(0,0,0,0.45)] transition-transform duration-200 ease-out will-change-transform ${
          open ? "translate-x-0" : "translate-x-[calc(100%+16px)]"
        }`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pb-4 pt-5">
          <div className="min-w-0">
            <span className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-magic-graphite">
              <BrandTick />
              Help center
            </span>
            <p className="mt-2 text-xl font-bold tracking-tight text-magic-charcoal">Guides for your role</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close help"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-black/[0.06] bg-white text-magic-charcoal/70 transition-colors hover:border-magic-red/30 hover:text-magic-red"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search */}
        <div className="px-4 pb-3">
          <div className="flex items-center gap-2.5 rounded-2xl border border-black/[0.06] bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-shadow focus-within:border-magic-red/40 focus-within:ring-4 focus-within:ring-magic-red/10">
            <Search className="h-4 w-4 shrink-0 text-magic-graphite" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search help…"
              className="w-full bg-transparent text-sm text-magic-charcoal placeholder:text-magic-graphite/80 focus:outline-none"
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="text-magic-graphite hover:text-magic-charcoal"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Docs */}
        <div className="flex-1 space-y-2 overflow-y-auto px-4 pb-4">
          {filtered.length === 0 && (
            <p className="mt-6 text-center text-sm text-magic-graphite">
              No help topics match “{query}”.
            </p>
          )}
          {filtered.map((doc) => {
            const Icon = ICONS[doc.icon] ?? BookOpen;
            const isOpen = expanded === doc.id;
            return (
              <div
                key={doc.id}
                className={`overflow-hidden rounded-[20px] bg-white transition-shadow ${
                  isOpen
                    ? "shadow-[0_14px_30px_-18px_rgba(0,0,0,0.35)] ring-1 ring-black/[0.05]"
                    : "ring-1 ring-black/[0.04] hover:shadow-[0_8px_20px_-14px_rgba(0,0,0,0.3)]"
                }`}
              >
                <button
                  onClick={() => setExpanded(isOpen ? null : doc.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center gap-3 px-3.5 py-3 text-left"
                >
                  <IconTile icon={Icon} tone={tileTone(doc.tone)} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold text-magic-charcoal">
                      {doc.title}
                    </span>
                    <span className="block truncate text-xs text-magic-graphite">
                      {doc.intro}
                    </span>
                  </span>
                  <span
                    className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-all ${
                      isOpen ? "rotate-180 bg-magic-charcoal text-white" : "bg-[#F2F2F4] text-magic-graphite"
                    }`}
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </span>
                </button>

                {isOpen && (
                  <div className="space-y-4 border-t border-black/[0.06] px-4 pb-4 pt-3.5">
                    {doc.sections.map((s, i) => (
                      <div key={i}>
                        <h5 className="flex items-center gap-2 text-[13px] font-semibold text-magic-charcoal">
                          <span className="h-3.5 w-[3px] shrink-0 rounded-full bg-magic-red" />
                          <span>{withMarks(s.heading)}</span>
                        </h5>
                        <p className="mt-1 text-[13px] leading-relaxed text-magic-graphite">
                          {withMarks(s.body)}
                        </p>
                        {s.steps && s.steps.length > 0 && (
                          <ol className="mt-2.5 space-y-1.5">
                            {s.steps.map((step, j) => (
                              <li
                                key={j}
                                className="flex gap-2.5 rounded-xl bg-[#F7F7F8] px-2.5 py-2 text-[13px] leading-relaxed text-magic-charcoal/80"
                              >
                                <span className="mt-px inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-magic-charcoal text-[10px] font-bold text-white">
                                  {j + 1}
                                </span>
                                <span className="min-w-0">{withMarks(step)}</span>
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer hint */}
        <div className="border-t border-black/[0.06] px-5 py-3.5">
          <p className="text-[11px] leading-relaxed text-magic-graphite">
            Tap the{" "}
            <span className="mx-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-white align-[-4px] text-magic-red ring-1 ring-black/[0.08]">
              <HelpCircle className="h-3 w-3" />
            </span>{" "}
            markers around the app for a quick explanation of any area.
          </p>
        </div>
      </aside>
    </>
  );
}
