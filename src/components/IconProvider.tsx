"use client";

import { IconContext } from "@phosphor-icons/react";

/**
 * Sets the app-wide default look for every Phosphor icon (see src/lib/icons.ts).
 *
 * `weight` is the single knob for how the whole icon set reads:
 *   "thin" | "light" | "regular" | "bold" | "fill" | "duotone"
 * We use "bold": one crisp line at about 1.5px on a 16px icon, so symbols stay
 * sharp on ordinary (1x) screens. "duotone" was tried first, but it paints a
 * faint square behind simple glyphs (X, +, check, download), which read as
 * smudged boxes. Individual icons can still override it with their own
 * `weight` prop (filled icon tiles, the active nav item).
 *
 * This is a Client Component so it can hold the React context; it renders its
 * (server or client) children through untouched, so wrapping the whole app in
 * the root layout is free.
 */
export default function IconProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <IconContext.Provider value={{ weight: "bold" }}>
      {children}
    </IconContext.Provider>
  );
}
