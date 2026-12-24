import { useSyncExternalStore } from "react";
import type { DayKey } from "./types";

/**
 * The one crosshair shared by both charts and the calendar. It lives outside
 * React state so moving the pointer only re-renders what is highlighted.
 */
export interface Hover {
  from: DayKey;
  to: DayKey;
  source: "equity" | "bars" | "calendar";
}

let current: Hover | null = null;
const listeners = new Set<() => void>();

/**
 * While the page scrolls, content moves under a pointer that never moved, which
 * would otherwise light up dates and send the calendar chasing another month.
 * Pointer updates are ignored for a moment after any scroll; clearing is always
 * allowed, so the crosshair disappears instead of sticking to the wrong date.
 */
let ignoreUntil = 0;

if (typeof window !== "undefined") {
  window.addEventListener(
    "scroll",
    () => {
      ignoreUntil = performance.now() + 180;
      if (current) {
        current = null;
        listeners.forEach((l) => l());
      }
    },
    { capture: true, passive: true },
  );
}

export function setHover(next: Hover | null) {
  if (next && performance.now() < ignoreUntil) return;
  if (
    current === next ||
    (current &&
      next &&
      current.from === next.from &&
      current.to === next.to &&
      current.source === next.source)
  )
    return;
  current = next;
  listeners.forEach((l) => l());
}

export const getHover = () => current;

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const useHover = <T,>(select: (h: Hover | null) => T): T =>
  useSyncExternalStore(subscribe, () => select(current));
