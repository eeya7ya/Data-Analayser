"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { NotificationItem } from "@/app/api/notifications/route";
import { Bell } from "@/lib/icons";
import {
  isPushSupported,
  currentPermission,
  hasActiveSubscription,
  enablePush,
  disablePush,
} from "@/lib/pushClient";

/**
 * Bell button + dropdown panel for the TopBar. Replaces the inline
 * "X quotations need your approval" and "N folders not attached"
 * banners that used to live on /crm and /crm/company.
 *
 * Polls /api/notifications every 60s so badges stay roughly fresh
 * without hammering the DB. The dropdown closes on click-outside
 * and on Escape — mouse-leave dismiss is wrong here because the
 * panel has actionable links the user might pass over.
 *
 * Opening a notification clears it and jumps to its page (see
 * `dismissAndGo`). Read items never show in the bell — they're "done".
 */

// Each page mounts its own <TopBar/>, so client navigation remounts the
// bell. Without a cache the badge starts empty and re-fetches on every
// page change, which reads as a "loading" flash. The module-level cache
// survives remounts within a tab; sessionStorage carries the last-known
// items across hard reloads so the badge paints instantly either way.
const NOTIF_CACHE_KEY = "mt.notifications.v1";
const NOTIF_POLL_MS = 60_000;

type NotifCache = { items: NotificationItem[]; at: number };

let notifCache: NotifCache | null = null;
// Whether the server has push configured (VAPID keys) never changes
// within a session — check it once, not on every page.
let pushConfiguredCache: boolean | null = null;

function readNotifCache(): NotifCache | null {
  if (notifCache) return notifCache;
  try {
    const raw = sessionStorage.getItem(NOTIF_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NotifCache;
    if (!Array.isArray(parsed.items) || typeof parsed.at !== "number") {
      return null;
    }
    notifCache = parsed;
    return parsed;
  } catch {
    return null;
  }
}

/** Called on logout so the next account in this tab starts clean. */
export function clearNotificationsCache() {
  notifCache = null;
  try {
    sessionStorage.removeItem(NOTIF_CACHE_KEY);
  } catch {
    // storage unavailable — nothing to clear
  }
}

function writeNotifCache(items: NotificationItem[], at = Date.now()) {
  notifCache = { items, at };
  try {
    sessionStorage.setItem(NOTIF_CACHE_KEY, JSON.stringify(notifCache));
  } catch {
    // storage unavailable — the in-memory cache still covers remounts
  }
}

// Fired when a message is marked read outside the bell (the "What's new"
// popup), so every mounted bell drops it without waiting for the next poll.
const NOTIF_READ_EVENT = "mt:notification-read";

/** Persist a message notification as read for this user and clear it from the bell. */
export function markNotificationRead(key: string) {
  void fetch("/api/notifications", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ key, status: "read" }),
  }).catch(() => {
    // best-effort — the item is already gone locally
  });
  window.dispatchEvent(new CustomEvent<string>(NOTIF_READ_EVENT, { detail: key }));
}

const SEVERITY_STYLES: Record<
  NotificationItem["severity"],
  { dot: string; chip: string; title: string }
> = {
  critical: {
    dot: "bg-magic-red",
    chip: "bg-magic-red/10 text-magic-red border-magic-red/30",
    title: "text-magic-red",
  },
  warning: {
    dot: "bg-warm-500",
    chip: "bg-warm-50 text-warm-800 border-warm-300",
    title: "text-warm-800",
  },
  info: {
    dot: "bg-tone-500",
    chip: "bg-tone-50 text-tone-800 border-tone-300",
    title: "text-tone-800",
  },
};

/**
 * One short line for the panel. Release notes carry a whole changelog in
 * their body ("- Label — detail" bullets); the panel only shows its opening
 * sentence — the full note lives in Product updates.
 */
function briefOf(n: NotificationItem): string | null {
  if (!n.body) return null;
  const lines = n.body.split("\n").map((l) => l.trim()).filter(Boolean);
  if (n.id.startsWith("news:")) {
    const lead = lines.find((l) => !l.startsWith("- ")) ?? lines[0] ?? "";
    return lead.replace(/^-\s*/, "") || null;
  }
  return lines.join(" ");
}

export default function NotificationsBell() {
  // Initialize from the in-memory cache only — it's always empty during
  // SSR/hydration, so server and client first paints match. sessionStorage
  // (hard-reload survival) is folded in by the load effect below.
  const [items, setItems] = useState<NotificationItem[]>(
    () => notifCache?.items ?? []
  );
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const router = useRouter();
  // Push state: "on" = subscribed, "off" = supported but not subscribed,
  // "denied" = browser-blocked, "unsupported"/"unconfigured" = hide.
  const [pushState, setPushState] = useState<
    "loading" | "on" | "off" | "denied" | "unsupported" | "unconfigured"
  >("loading");
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMsg, setPushMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      if (!isPushSupported()) {
        if (!cancelled) setPushState("unsupported");
        return;
      }
      // Push must also be configured server-side (VAPID keys present).
      if (pushConfiguredCache === null) {
        try {
          const res = await fetch("/api/push/public-key", { cache: "no-store" });
          const { key } = (await res.json()) as { key: string | null };
          pushConfiguredCache = Boolean(key);
        } catch {
          // network hiccup — treat as unconfigured for now but don't cache
          // the failure, so the next page mount can retry
          if (!cancelled) setPushState("unconfigured");
          return;
        }
      }
      if (!pushConfiguredCache) {
        if (!cancelled) setPushState("unconfigured");
        return;
      }
      const perm = currentPermission();
      if (perm === "denied") {
        if (!cancelled) setPushState("denied");
        return;
      }
      const active = await hasActiveSubscription();
      if (!cancelled) setPushState(active ? "on" : "off");
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  async function togglePush() {
    setPushBusy(true);
    setPushMsg(null);
    try {
      if (pushState === "on") {
        await disablePush();
        setPushState("off");
        setPushMsg("Notifications turned off on this device.");
      } else {
        await enablePush();
        setPushState("on");
        setPushMsg("Notifications enabled on this device.");
      }
    } catch (err) {
      const m = (err as Error).message;
      if (m === "blocked") {
        setPushState("denied");
        setPushMsg("Permission blocked — allow notifications in your browser settings.");
      } else if (m === "unsupported") {
        setPushState("unsupported");
      } else if (m === "unconfigured") {
        setPushState("unconfigured");
      } else {
        setPushMsg(m || "Could not change notification settings.");
      }
    } finally {
      setPushBusy(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/notifications", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { items?: NotificationItem[] };
        if (Array.isArray(data.items)) {
          // Read items are "done" — keep them out of the bell entirely.
          const unread = data.items.filter((i) => !i.read);
          writeNotifCache(unread);
          if (!cancelled) setItems(unread);
        }
      } catch {
        // soft-fail — the bell goes quiet rather than throwing
      }
    }
    // After a hard reload the in-memory cache is gone but sessionStorage
    // may still have the last-known items — paint those right away while
    // the schedule below revalidates.
    const cached = readNotifCache();
    if (cached) setItems(cached.items);
    // If the cache is still fresh (younger than one poll interval) skip
    // the immediate fetch — navigating between pages shouldn't re-hit
    // the API. The first fetch is delayed by the cache's remaining TTL.
    let t: ReturnType<typeof setInterval> | undefined;
    const age = Date.now() - (cached?.at ?? 0);
    const kick = setTimeout(
      () => {
        void load();
        // re-align the steady poll to the (possibly delayed) first fetch
        t = setInterval(load, NOTIF_POLL_MS);
      },
      age < NOTIF_POLL_MS ? NOTIF_POLL_MS - age : 0
    );
    return () => {
      cancelled = true;
      clearTimeout(kick);
      if (t) clearInterval(t);
    };
  }, []);

  useEffect(() => {
    function onRead(e: Event) {
      const key = (e as CustomEvent<string>).detail;
      setItems((prev) => {
        const next = prev.filter((x) => x.id !== key);
        writeNotifCache(next, notifCache?.at ?? Date.now());
        return next;
      });
    }
    window.addEventListener(NOTIF_READ_EVENT, onRead);
    return () => window.removeEventListener(NOTIF_READ_EVENT, onRead);
  }, []);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (!wrapRef.current) return;
      if (!wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Opening a notification clears it and jumps to its page. Messages
  // (news / lead notes) are one-off, so we persist them as read and they
  // stay gone. Alarms are derived from live counts and self-clear when the
  // underlying work is done, so we only dismiss them from the current view
  // (no persisted read) — they return on the next poll if still relevant,
  // which keeps critical alarms like "leads waiting" from being lost.
  function dismissAndGo(n: NotificationItem, href: string | null) {
    setOpen(false);
    if (n.kind === "message") {
      void fetch("/api/notifications", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key: n.id, status: "read" }),
      }).catch(() => {
        // best-effort — the optimistic removal already cleared it locally
      });
    }
    setItems((prev) => {
      const next = prev.filter((x) => x.id !== n.id);
      // keep the cache's timestamp — dismissing isn't a refresh, so the
      // next poll still happens on schedule (alarms may legitimately return)
      writeNotifCache(next, notifCache?.at ?? Date.now());
      return next;
    });
    if (href) router.push(href);
  }
  const openNotif = (n: NotificationItem) =>
    dismissAndGo(n, n.action?.href ?? n.secondary?.href ?? null);
  const openSecondary = (n: NotificationItem) =>
    dismissAndGo(n, n.secondary?.href ?? null);

  const count = items.length;
  const hasCritical = items.some((i) => i.severity === "critical");

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={
          count === 0
            ? "No notifications"
            : `${count} notification${count === 1 ? "" : "s"}`
        }
        className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-black/[0.06] bg-white/80 text-magic-charcoal/80 shadow-[0_1px_2px_rgba(0,0,0,0.05)] transition-colors hover:border-magic-red/30 hover:bg-white hover:text-magic-red"
      >
        <Bell className="h-[18px] w-[18px]" />
        {count > 0 && (
          <span
            className={`absolute -top-1 -right-1 inline-flex items-center justify-center min-w-[1.1rem] h-[1.1rem] rounded-full text-white text-[9px] font-bold px-1 ${
              hasCritical ? "bg-magic-red" : "bg-warm-500"
            }`}
          >
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[23rem] max-w-[calc(100vw-1rem)] overflow-hidden rounded-[22px] border border-black/[0.06] bg-white shadow-mt-lift">
          <div className="flex items-center gap-2.5 px-4 pb-2.5 pt-3.5">
            <span aria-hidden className="inline-flex items-start gap-[3px]">
              <span className="h-3 w-[4px] -skew-x-[18deg] rounded-[1.5px] bg-magic-red" />
              <span className="mt-[2px] h-3 w-[4px] -skew-x-[18deg] rounded-[1.5px] bg-magic-red/50" />
            </span>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-magic-graphite">
              Notifications
            </h3>
            {count > 0 && (
              <span className="ml-auto rounded-full bg-black/[0.05] px-2 py-0.5 text-[10px] font-semibold text-magic-graphite">
                {count} active
              </span>
            )}
          </div>
          {count === 0 ? (
            <p className="px-4 pb-6 pt-4 text-center text-[13px] text-magic-graphite">
              You&apos;re all caught up.
            </p>
          ) : (
            <ul className="max-h-[60vh] space-y-1 overflow-y-auto px-2 pb-2">
              {items.map((n) => {
                const s = SEVERITY_STYLES[n.severity];
                const isNews = n.id.startsWith("news:");
                const brief = briefOf(n);
                return (
                  <li key={n.id}>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => openNotif(n)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openNotif(n);
                        }
                      }}
                      className="cursor-pointer rounded-2xl px-3 py-2.5 transition-colors hover:bg-black/[0.035] focus:bg-black/[0.035] focus:outline-none"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-[5px] inline-block h-2 w-2 shrink-0 rounded-full ${
                            isNews ? "bg-magic-red" : s.dot
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-[13px] font-semibold leading-snug ${
                              isNews ? "text-magic-charcoal" : s.title
                            }`}
                          >
                            {n.title}
                          </p>
                          {brief && (
                            <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-magic-graphite">
                              {brief}
                            </p>
                          )}
                          {(n.action || n.secondary) && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {n.action && (
                                <span
                                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${s.chip}`}
                                >
                                  {n.action.label} →
                                </span>
                              )}
                              {n.secondary && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openSecondary(n);
                                  }}
                                  className="inline-flex items-center rounded-full border border-black/[0.08] bg-white px-2.5 py-0.5 text-[10.5px] font-semibold text-magic-graphite transition-colors hover:text-magic-charcoal"
                                >
                                  {n.secondary.label}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {pushState !== "loading" &&
            pushState !== "unsupported" &&
            pushState !== "unconfigured" && (
              <div className="border-t border-black/[0.06] px-4 pb-3 pt-2.5">
                {pushState === "denied" ? (
                  <p className="text-[11px] text-magic-graphite">
                    Notifications are blocked in your browser. Enable them in
                    the site settings to get alerts on this device.
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => void togglePush()}
                    disabled={pushBusy}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-black/[0.08] bg-white px-3 py-1.5 text-[12px] font-semibold text-magic-charcoal transition-colors hover:bg-black/[0.03] disabled:opacity-50"
                  >
                    {pushState === "on"
                      ? "Disable device notifications"
                      : "Enable notifications on this device"}
                  </button>
                )}
                {pushMsg && (
                  <p className="mt-1 text-[11px] text-magic-graphite">{pushMsg}</p>
                )}
              </div>
            )}
        </div>
      )}
    </div>
  );
}
