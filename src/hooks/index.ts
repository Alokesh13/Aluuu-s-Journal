import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { zonedKey } from "../lib/dates";
import type { DayKey } from "../lib/types";

const REDUCED = "(prefers-reduced-motion: reduce)";

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (l) => {
      const mq = window.matchMedia(REDUCED);
      mq.addEventListener("change", l);
      return () => mq.removeEventListener("change", l);
    },
    () => window.matchMedia(REDUCED).matches,
  );
}

/** Today's date in the trader's zone, kept correct across midnight. */
export function useToday(timeZone: string): DayKey {
  const [today, setToday] = useState(() => zonedKey(new Date(), timeZone));
  useEffect(() => {
    setToday(zonedKey(new Date(), timeZone));
    const timer = window.setInterval(() => setToday(zonedKey(new Date(), timeZone)), 30_000);
    return () => window.clearInterval(timer);
  }, [timeZone]);
  return today;
}

/** Tracks an element's size, measured before first paint. */
export function useSize<T extends Element>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      setSize((s) =>
        Math.abs(s.width - width) < 0.5 && Math.abs(s.height - height) < 0.5
          ? s
          : { width: Math.round(width), height: Math.round(height) },
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

const COUNT_MS = 520;
const easeOut = (t: number) => 1 - (1 - t) ** 4;

/**
 * Counts from the number on screen to the new one. It lands at once when motion
 * is reduced, when either end is infinite, or when `unitKey` changes: counting
 * from dollars to R would pass through meaningless values.
 */
export function useCountUp(target: number, unitKey: string): number {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(target);
  const live = useRef(target);
  const lastKey = useRef(unitKey);

  useLayoutEffect(() => {
    const land = () => {
      live.current = target;
      setShown(target);
    };
    const from = live.current;
    const sameUnit = lastKey.current === unitKey;
    lastKey.current = unitKey;
    if (reduced || !sameUnit || !Number.isFinite(from) || !Number.isFinite(target)) return land();
    if (from === target) return;

    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / COUNT_MS);
      if (t === 1) return land();
      live.current = from + (target - from) * easeOut(t);
      setShown(live.current);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, unitKey, reduced]);

  return shown;
}
