"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Menu, LogOut, ArrowLeft, HelpCircle } from "@/lib/icons";
import type { SessionUser } from "@/lib/auth";
import NotificationsBell, {
  clearNotificationsCache,
} from "@/components/NotificationsBell";
import SideNav from "@/components/SideNav";
import HelpCenter from "@/components/HelpCenter";
import AppFooter from "@/components/AppFooter";
import WhatsNewPopup, { resetWhatsNew } from "@/components/WhatsNewPopup";
import { BrandTick } from "@/components/dashboard/kit";

/** Round glass icon button shared by every control in the bar. */
const ICON_BTN =
  "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-black/[0.06] bg-white/80 text-magic-charcoal/80 shadow-[0_1px_2px_rgba(0,0,0,0.05)] transition-colors hover:border-magic-red/30 hover:bg-white hover:text-magic-red";

interface ModuleRole {
  module: string;
  role: string;
}

// Module roles barely change within a session, and every page mounts its
// own TopBar — cache the first fetch so navigation doesn't re-hit
// /api/auth/me on each page. A hard reload naturally refreshes it.
let moduleRolesCache: ModuleRole[] | null = null;

/**
 * V1.3a app chrome. The top bar is now intentionally minimal — brand,
 * the LHS-drawer toggle, the notification bell, and the user/sign-out
 * controls. All module navigation (CRM, Storage, Pricing, Projects) and
 * Admin moved into the collapsible SideNav drawer so the bar stays
 * clean and fills the full width. The fixed AppFooter (version bar) and
 * the SideNav are rendered here so every page that mounts <TopBar/>
 * gets the full chrome with no per-page wiring.
 */
export default function TopBar({ user }: { user: SessionUser }) {
  const router = useRouter();
  const pathname = usePathname();
  const [moduleRoles, setModuleRoles] = useState<ModuleRole[] | null>(
    moduleRolesCache
  );
  const [navOpen, setNavOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  // The dashboard ("/") is the top of the hierarchy — nothing to go back to —
  // so the global Back control is hidden there and shown on every other page.
  const showBack = pathname !== "/";

  function goBack() {
    // history.length > 1 means there's a real previous entry to pop. When the
    // page was opened directly (deep link, new tab), fall back to the
    // dashboard so the button is never a dead end.
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  }

  useEffect(() => {
    if (moduleRolesCache) return;
    let cancelled = false;
    void fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { module_roles?: ModuleRole[] }) => {
        if (Array.isArray(data.module_roles)) {
          moduleRolesCache = data.module_roles;
          if (!cancelled) setModuleRoles(data.module_roles);
        }
      })
      .catch(() => {
        if (!cancelled) setModuleRoles([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    moduleRolesCache = null;
    clearNotificationsCache();
    resetWhatsNew();
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      <header className="sticky top-0 z-40 px-3 pt-3 sm:px-5">
        <div className="mx-auto flex max-w-screen-2xl items-center justify-between gap-3 rounded-[22px] border border-white/70 bg-white/70 px-2.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_14px_34px_-20px_rgba(20,20,20,0.35)] backdrop-blur-xl backdrop-saturate-150 sm:px-3">
          <div className="flex min-w-0 items-center gap-2">
            {showBack && (
              <button
                type="button"
                onClick={goBack}
                aria-label="Go back to the previous page"
                title="Back"
                className={ICON_BTN}
              >
                <ArrowLeft className="h-[18px] w-[18px]" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setNavOpen(true)}
              aria-label="Open navigation"
              title="Menu"
              className={ICON_BTN}
            >
              <Menu className="h-[18px] w-[18px]" />
            </button>
            <Link
              href="/"
              className="group ml-1 flex min-w-0 items-center gap-3"
              aria-label="Magic Tech · Dashboard"
            >
              <Image
                src="/logo.png"
                alt="Magic Tech"
                width={680}
                height={200}
                priority
                className="h-8 w-auto object-contain transition-transform group-hover:scale-[1.02] sm:h-9"
              />
              <span className="hidden items-center gap-3 md:inline-flex">
                <span aria-hidden className="h-6 w-px bg-black/10" />
                <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-magic-charcoal/70">
                  <BrandTick />
                  Dashboard
                </span>
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="Open help center"
              title="Help"
              className={ICON_BTN}
            >
              {/* A question mark reads as "help" at 16px; the lifebuoy's spokes
                  collapsed into an unreadable wheel at this size. */}
              <HelpCircle className="h-[18px] w-[18px]" />
            </button>
            <NotificationsBell />
            <WhatsNewPopup />
            <span className="ml-1 hidden items-center gap-2.5 rounded-full border border-black/[0.06] bg-white/80 py-1 pl-1 pr-4 sm:inline-flex">
              <span className="relative grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-magic-red to-magic-crimson text-[13px] font-bold uppercase text-white shadow-[0_4px_10px_-4px_rgba(226,35,26,0.6)]">
                {(user.display_name || user.username || "?").trim().charAt(0)}
                <span aria-hidden className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-tone-500" />
              </span>
              <span className="leading-tight">
                <span className="block max-w-[10rem] truncate text-[13px] font-semibold text-magic-charcoal">
                  {user.display_name || user.username}
                </span>
                <span className="block text-[11px] capitalize text-magic-graphite">{user.role}</span>
              </span>
            </span>
            <button
              onClick={logout}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-magic-charcoal text-white shadow-[0_6px_14px_-8px_rgba(0,0,0,0.6)] transition-colors hover:bg-magic-red"
            >
              <LogOut className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      </header>

      <SideNav
        open={navOpen}
        onClose={() => setNavOpen(false)}
        user={user}
        moduleRoles={moduleRoles}
      />
      <HelpCenter
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        user={user}
        moduleRoles={moduleRoles}
      />
      <AppFooter />
    </>
  );
}
