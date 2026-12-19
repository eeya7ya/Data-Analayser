"use client";

import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { X } from "@/lib/icons";
import type { NotificationItem } from "@/app/api/notifications/route";
import { RELEASE_NOTES } from "@/lib/releaseNotes";
import { APP_VERSION_LABEL } from "@/lib/version";
import { markNotificationRead } from "@/components/NotificationsBell";
import { renderBody } from "@/components/UpdatesFeed";
import { showcaseForTitle } from "@/components/releaseShowcases";
import { BrandTick } from "@/components/dashboard/kit";
import { GHOST_BTN, PRIMARY_BTN } from "@/components/dashboard/glass";
import { BRAND_MARK_PATHS, BRAND_MARK_VIEWBOX } from "@/components/BrandMark";

/**
 * One-time "What's new" popup for the current release.
 *
 * The newest release note is seeded into `news_posts` (see releaseNotes.ts),
 * so it already reaches every user as a bell message with a per-user read
 * state. This pops that message open the first time the user lands on any
 * page; closing it marks it read — server-side, so it never pops again on
 * any device and drops out of the bell — while it stays in /updates.
 */

// Every page mounts its own <TopBar/>; look the note up once per tab and share
// the answer across remounts.
let latestUnread: Promise<NotificationItem | null> | null = null;

function findLatestUnread(): Promise<NotificationItem | null> {
  const latest = RELEASE_NOTES[0];
  if (!latest) return Promise.resolve(null);
  latestUnread ??= fetch("/api/notifications", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then(
      (data: { items?: NotificationItem[] } | null) =>
        data?.items?.find(
          (i) =>
            i.id.startsWith("news:") && i.title === latest.title && !i.read,
        ) ?? null,
    )
    .catch(() => {
      latestUnread = null; // retry on the next page
      return null;
    });
  return latestUnread;
}

/** Called on logout so the next account in this tab is checked afresh. */
export function resetWhatsNew() {
  latestUnread = null;
}

export default function WhatsNewPopup() {
  const [note, setNote] = useState<NotificationItem | null>(null);
  // The visible part of the screen. On a phone a page that overflows sideways
  // widens the layout viewport past the screen, and a plain `fixed inset-0`
  // overlay would centre the dialog partly off-screen; pin it to what's visible.
  const [visible, setVisible] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void findLatestUnread().then((item) => {
      if (!cancelled) setNote(item);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!note || !vv) return;
    const update = () =>
      setVisible({
        left: vv.offsetLeft,
        top: vv.offsetTop,
        width: vv.width,
        height: vv.height,
      });
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, [note]);

  useEffect(() => {
    if (!note) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note]);

  if (!note) return null;
  const showcase = showcaseForTitle(note.title);

  function close() {
    if (!note) return;
    markNotificationRead(note.id);
    latestUnread = Promise.resolve(null);
    setNote(null);
  }

  // Wide two-column box when the release's showcase lists its steps.
  const wide = !!(showcase && showcase.Steps);

  const header = (
    <>
      <p className="flex h-4 items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-magic-graphite">
        <BrandTick />
        What&apos;s new · {APP_VERSION_LABEL}
      </p>
      <h2
        id="whats-new-title"
        className="mt-2.5 pr-8 text-[24px] font-bold leading-tight tracking-tight text-magic-charcoal sm:text-[28px]"
      >
        {showcase?.headline ?? note.title}
      </h2>
      {wide && showcase?.subtitle && (
        <p className="mt-1.5 text-sm text-magic-graphite">{showcase.subtitle}</p>
      )}
    </>
  );

  const buttons = (
    <div className={`grid grid-cols-2 gap-2 sm:flex sm:justify-end ${wide ? "mt-6 md:mt-auto md:pt-6" : "mt-6"}`}>
      <Link href="/updates" onClick={close} className={`${GHOST_BTN} justify-center ring-1 ring-black/[0.08]`}>
        All updates
      </Link>
      <button type="button" onClick={close} className={`${PRIMARY_BTN} justify-center px-6`}>
        Got it
      </button>
    </div>
  );

  // Portalled to <body>: the TopBar header's backdrop-blur would otherwise
  // become the containing block and trap this `fixed` overlay inside it.
  return createPortal(
    <div
      className="wn-fade no-print fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
      style={visible ? { ...visible, right: "auto", bottom: "auto" } : undefined}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="whats-new-title"
        className={`wn-pop relative max-h-[88vh] w-full overflow-y-auto rounded-[28px] bg-white shadow-mt-lift ring-1 ring-black/[0.04] ${
          wide
            ? "grid max-w-[880px] md:grid-cols-[minmax(0,1.18fr)_minmax(0,1fr)]"
            : `p-5 sm:p-7 ${showcase ? "max-w-md" : "max-w-lg"}`
        }`}
      >
        {wide && showcase?.Steps ? (
          <>
            {/* The animation, straight on the dashboard canvas. */}
            <div className="relative isolate flex items-center px-3 pb-2 pt-12 sm:px-5 md:p-7">
              <StageBackdrop />
              <div className="w-full">
                <showcase.Visual bare />
              </div>
            </div>
            <div className="flex flex-col p-5 sm:p-7">
              {header}
              <div className="mt-5">
                <showcase.Steps />
              </div>
              {buttons}
            </div>
          </>
        ) : (
          <>
            {header}
            {showcase ? (
              <div className="mt-4">
                <showcase.Visual />
              </div>
            ) : (
              renderBody(note.body ?? "")
            )}
            {buttons}
          </>
        )}
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-magic-graphite shadow-mt-card ring-1 ring-black/[0.06] transition-colors hover:text-magic-red"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>,
    document.body,
  );
}

/**
 * The dashboard canvas behind the animation: soft grey, a white glow top-left
 * and the big red / graphite double-T, as on the home page.
 */
function StageBackdrop() {
  const id = useId().replace(/:/g, "");
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[#EFEFF1]">
      <div
        className="absolute inset-0"
        style={{ background: "radial-gradient(420px 320px at 0% 0%, rgba(255,255,255,0.95), transparent 70%)" }}
      />
      <svg viewBox={BRAND_MARK_VIEWBOX} className="absolute -right-[8%] top-[6%] h-[118%]">
        <defs>
          <linearGradient id={`wa${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FF4A3F" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#B8140D" stopOpacity="0.3" />
          </linearGradient>
          <linearGradient id={`wb${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3a3a3c" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#606060" stopOpacity="0.16" />
          </linearGradient>
        </defs>
        <path d={BRAND_MARK_PATHS[0]} fill={`url(#wa${id})`} />
        <path d={BRAND_MARK_PATHS[1]} fill={`url(#wb${id})`} />
      </svg>
    </div>
  );
}
