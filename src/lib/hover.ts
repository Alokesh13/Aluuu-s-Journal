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

export const getHover = () => current;

export function setHover(next: Hover | null) {
  if (
    current === next ||
    (current && next && current.from === next.from && current.to === next.to && current.source === next.source)
  )
    return;
  current = next;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const useHover = <T,>(select: (h: Hover | null) => T): T =>
  useSyncExternalStore(subscribe, () => select(current));
