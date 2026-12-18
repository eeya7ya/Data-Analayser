"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  ShieldCheck,
  CalendarDays,
  CalendarClock,
  NotebookPen,
  Megaphone,
  Library,
  Mail,
  FolderSync,
  Truck,
  X,
  type LucideIcon,
} from "@/lib/icons";
import { BrandTick } from "@/components/dashboard/kit";
import type { SessionUser } from "@/lib/auth";
import { canReadAll } from "@/lib/authShared";

interface ModuleRole {
  module: string;
  role: string;
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  show: boolean;
}

/**
 * Left-hand-side navigation drawer — the "toggle rectangle". Closed by
 * default and opened from the TopBar toggle. Overlays content (no
 * reflow) so every page keeps its existing layout. Admin lives here
 * (bottom section) rather than in the top bar, per the V1.3a chrome
 * spec. The old legacy cross-client quotation surfaces (the "Quotation
 * tools" group: All quotations + Purchase orders) were retired in
 * V1.4C — those flat lists are superseded by the CRM drill-down
 * (Company → Client → Project → Quotations), so they're no longer in
 * the nav. The Catalogue now lives inside the CRM → Storage workspace
 * (a Storage-people surface), so it is no longer listed here. The
 * Designer / AI Designer are reached in-context from the CRM flow, so
 * they're not nav entries.
 */
export default function SideNav({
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
  const pathname = usePathname();

  // Close on Escape for keyboard users.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const isAdmin = canReadAll(user);
  const has = (m: string) =>
    isAdmin ||
    moduleRoles === null ||
    moduleRoles.length === 0 ||
    moduleRoles.some((r) => r.module === m);
  // CRM is the single hub for the work modules (Sales / Presales /
  // Storage / Projects / Pricing live as tabs inside it), so the drawer
  // intentionally does NOT repeat them — only the top-level surfaces.
  // Personal tools — available to every signed-in user, each with its own
  // private data. Kept alongside the primary surfaces (not behind a
  // separate group) so they're one tap away.
  // "CRM" and "Day schedule" are working-module surfaces (sales / presales /
  // projects). The admin console is for people/roles/settings, so these two
  // are removed from the admin's navigation; staff who hold the relevant
  // module roles still get them. (CRM also stays reachable from the dashboard
  // and contextual links regardless.)
  const primary: NavItem[] = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard, show: true },
    {
      href: "/crm",
      label: "CRM",
      icon: Building2,
      show: !isAdmin && (has("crm") || has("projects")),
    },
    {
      href: "/projects/schedule",
      label: "Day schedule",
      icon: CalendarClock,
      show: !isAdmin && has("projects"),
    },
    {
      href: "/delivery",
      label: "Delivery",
      icon: Truck,
      show: !isAdmin && has("delivery"),
    },
    {
      href: "/catalog",
      label: "Catalogue Modifier",
      icon: Library,
      // Admins, whoever holds the per-user `catalogue.editor` grant, and
      // storage staff — the same set the page and its write endpoints allow.
      // Deliberately NOT the `has()` helper: its no-grants-yet fallback would
      // surface catalogue editing to every un-assigned user.
      show:
        isAdmin ||
        (moduleRoles ?? []).some(
          (r) => r.module === "catalogue" || r.module === "storage",
        ),
    },
    { href: "/calendar", label: "Calendar", icon: CalendarDays, show: true },
    { href: "/email", label: "Email", icon: Mail, show: true },
    { href: "/notes", label: "My Notes", icon: NotebookPen, show: true },
    { href: "/sync", label: "Sync folder", icon: FolderSync, show: true },
    { href: "/updates", label: "Updates", icon: Megaphone, show: true },
  ].filter((i) => i.show);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <>
      {/* Backdrop — a plain dim layer (no backdrop-blur: blurring the whole
          page every frame while the drawer slides is what made the open feel
          laggy). */}
      <div
        aria-hidden={!open}
        onClick={onClose}
        className={`fixed inset-0 z-50 bg-magic-ink/40 transition-opacity duration-200 ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      {/* Drawer — solid background + GPU-promoted transform (no backdrop-blur)
          so the slide-in is smooth instead of janky. */}
      <aside
        role="dialog"
        aria-label="Navigation"
        aria-hidden={!open}
        className={`fixed inset-y-3 left-3 z-50 flex w-72 max-w-[calc(85vw-12px)] flex-col overflow-hidden rounded-[24px] border border-white/80 bg-[#F7F7F8] shadow-[0_30px_60px_-24px_rgba(0,0,0,0.45)] transition-transform duration-200 ease-out will-change-transform ${
          open ? "translate-x-0" : "-translate-x-[calc(100%+16px)]"
        }`}
      >
        <div className="flex items-center justify-between px-5 pb-3 pt-5">
          <span className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-magic-graphite">
            <BrandTick />
            Menu
          </span>
          <button
            onClick={onClose}
            aria-label="Close navigation"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.06] bg-white text-magic-charcoal/70 transition-colors hover:border-magic-red/30 hover:text-magic-red"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-3">
          <ul className="space-y-1">
            {primary.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onClose}
                    className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-all ${
                      active
                        ? "bg-magic-charcoal text-white shadow-[0_8px_18px_-10px_rgba(0,0,0,0.6)]"
                        : "text-magic-charcoal/75 hover:bg-white hover:text-magic-charcoal hover:shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                    }`}
                  >
                    <Icon
                      weight={active ? "fill" : "regular"}
                      className={`h-[18px] w-[18px] shrink-0 ${active ? "text-magic-red" : "text-magic-graphite"}`}
                    />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Admin — the LHS toggle entry, gated to admins. */}
        {isAdmin && (
          <div className="border-t border-black/[0.06] p-3">
            <Link
              href="/admin"
              onClick={onClose}
              className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition-all ${
                isActive("/admin")
                  ? "bg-gradient-to-br from-magic-red to-magic-crimson text-white shadow-mt-red"
                  : "bg-white text-magic-charcoal ring-1 ring-black/[0.06] hover:text-magic-red"
              }`}
            >
              <ShieldCheck className="h-[18px] w-[18px] shrink-0" />
              Admin console
            </Link>
          </div>
        )}
      </aside>
    </>
  );
}
