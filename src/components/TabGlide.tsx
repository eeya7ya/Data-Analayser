"use client";

import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

/**
 * Animated tab row. Wrap any row of tab buttons with it and mark the
 * selected one with `data-glide-active` (or `aria-selected`):
 *
 *  - a soft highlight glides under whichever tab the mouse is on, and
 *    fades out when the mouse leaves the row;
 *  - the selected tab's pill (or underline) slides to the new tab when the
 *    selection changes, instead of jumping.
 *
 * Until the first measure (server render, first paint) the tabs keep their
 * own styling, so nothing flashes; after that `globals.css` (.mt-glide)
 * clears the tabs' own backgrounds and the two sliding layers take over.
 * Touch taps skip the hover layer; the selected pill still slides. Give
 * a non-tab child of the row (a divider, a count) `data-glide-skip`.
 */

type Box = { x: number; y: number; w: number; h: number; r: string };

const ACTIVE_SELECTOR = '[data-glide-active="true"],[aria-selected="true"]';

const box = (el: HTMLElement): Box => ({
  x: el.offsetLeft,
  y: el.offsetTop,
  w: el.offsetWidth,
  h: el.offsetHeight,
  r: getComputedStyle(el).borderRadius,
});

const same = (a: Box | null, b: Box | null) =>
  !!a && !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h && a.r === b.r;

const MOVE =
  "transition-[transform,width,height,opacity] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]";

export default function TabGlide({
  children,
  className = "",
  variant = "pill",
  activeClassName,
  hoverClassName,
  style,
  role,
  ariaLabel,
}: {
  children: ReactNode;
  className?: string;
  /** "pill": the selected tab sits on a filled pill. "underline": the
   *  selected tab is marked by a bar along the bottom edge. */
  variant?: "pill" | "underline";
  /** Look of the sliding selected pill / bar. */
  activeClassName?: string;
  /** Look of the hover highlight. */
  hoverClassName?: string;
  style?: CSSProperties;
  role?: string;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // Selected tab: placed without animation first, then slides.
  const [active, setActive] = useState<Box | null>(null);
  const [activeGlides, setActiveGlides] = useState(false);

  // Hover highlight: fades in under the first tab the mouse enters,
  // then glides from tab to tab.
  const [hover, setHover] = useState<Box | null>(null);
  const [hoverOn, setHoverOn] = useState(false);
  const [hoverGlides, setHoverGlides] = useState(false);
  const inside = useRef(false);

  const measureActive = useCallback(() => {
    const root = ref.current;
    if (!root) return;
    const el = Array.from(root.children).find(
      (c): c is HTMLElement => c instanceof HTMLElement && c.matches(ACTIVE_SELECTOR),
    );
    const next = el ? box(el) : null;
    setActive((prev) => (same(prev, next) ? prev : next));
  }, []);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    measureActive();
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setActiveGlides(true)));
    // Re-measure when the selection moves, tabs are added, or the row
    // changes size (fonts loading, window resize, badges appearing).
    const mo = new MutationObserver(measureActive);
    mo.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-glide-active", "aria-selected", "class"],
    });
    const ro = new ResizeObserver(measureActive);
    ro.observe(root);
    Array.from(root.children).forEach((c) => ro.observe(c));
    return () => {
      cancelAnimationFrame(raf);
      mo.disconnect();
      ro.disconnect();
    };
  }, [measureActive]);

  // The tab (a direct child of the row) under the pointer, if any.
  const tabFrom = (target: EventTarget | null): HTMLElement | null => {
    const root = ref.current;
    let el = target instanceof HTMLElement ? target : null;
    while (el && root && el.parentElement !== root) el = el.parentElement;
    if (!el || el.dataset.glideLayer || el.dataset.glideSkip !== undefined) return null;
    if (el.matches(":disabled,[aria-disabled='true']")) return null;
    return el;
  };

  const pill =
    activeClassName ??
    (variant === "underline"
      ? "bg-magic-red"
      : "bg-magic-charcoal shadow-[0_6px_14px_-6px_rgba(0,0,0,0.5)]");
  const soft = hoverClassName ?? "bg-black/[0.055]";

  return (
    <div
      ref={ref}
      role={role}
      aria-label={ariaLabel}
      style={style}
      data-glide={variant}
      data-glide-ready={active ? "true" : undefined}
      className={`mt-glide relative ${className}`}
      onPointerOver={(e) => {
        if (e.pointerType === "touch") return;
        const t = tabFrom(e.target);
        if (!t) return;
        setHover(box(t));
        if (!inside.current) {
          inside.current = true;
          setHoverGlides(false);
          setHoverOn(true);
          requestAnimationFrame(() => requestAnimationFrame(() => setHoverGlides(true)));
        }
      }}
      onPointerLeave={() => {
        inside.current = false;
        setHoverOn(false);
      }}
    >
      {/* hover highlight */}
      <span
        aria-hidden
        data-glide-layer="hover"
        className={`pointer-events-none absolute left-0 top-0 ${soft} ${
          hoverGlides ? MOVE : "transition-opacity duration-200"
        }`}
        style={{
          opacity: hoverOn && hover ? 1 : 0,
          transform: hover ? `translate(${hover.x}px, ${hover.y}px)` : undefined,
          width: hover?.w ?? 0,
          height: hover?.h ?? 0,
          borderRadius: variant === "underline" ? 10 : hover?.r,
        }}
      />
      {/* selected pill / underline */}
      <span
        aria-hidden
        data-glide-layer="active"
        className={`pointer-events-none absolute left-0 top-0 ${pill} ${
          activeGlides ? MOVE : ""
        }`}
        style={
          active
            ? variant === "underline"
              ? {
                  transform: `translate(${active.x}px, ${active.y + active.h - 2}px)`,
                  width: active.w,
                  height: 2,
                  borderRadius: 9999,
                }
              : {
                  transform: `translate(${active.x}px, ${active.y}px)`,
                  width: active.w,
                  height: active.h,
                  borderRadius: active.r,
                }
            : { opacity: 0 }
        }
      />
      {children}
    </div>
  );
}
