import { useSyncExternalStore } from "react";

/**
 * One short message at a time, said at the bottom of the screen and then gone.
 *
 * Saving a trade used to be silent: the dialog closed and nothing confirmed it,
 * which reads as "did that work?" — especially when the row it changed is a few
 * hundred pixels higher up the page. A toast answers that without a banner the
 * reader has to dismiss.
 */

export interface Toast {
  id: number;
  text: string;
  tone: "done" | "problem";
}

const LIFETIME = 3200;

let current: Toast | null = null;
let timer = 0;
let nextId = 1;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());

export const subscribeToast = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const getToast = () => current;

function set(next: Toast | null) {
  current = next;
  emit();
}

/** Says something happened. A problem tone keeps it on screen a little longer. */
export function toast(text: string, tone: Toast["tone"] = "done") {
  if (typeof window === "undefined") return;
  window.clearTimeout(timer);
  set({ id: nextId++, text, tone });
  timer = window.setTimeout(() => set(null), tone === "problem" ? LIFETIME + 1600 : LIFETIME);
}

/** Called by the host when the reader dismisses it early. */
export function dismissToast() {
  window.clearTimeout(timer);
  set(null);
}

export function useToast(): Toast | null {
  return useSyncExternalStore(subscribeToast, getToast, getToast);
}
