import { useMemo, useSyncExternalStore } from "react";

/**
 * A small hash router. The hash keeps every view addressable even when the app
 * is served as a single static file, where a real path would 404 on refresh.
 */

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function read(): string {
  const hash = window.location.hash.replace(/^#/, "");
  return hash.startsWith("/") ? hash : "/";
}

let current = read();

/**
 * Where the reader had scrolled to on each page. Coming back from a trade to the
 * log should land on the row that was clicked, not at the top of the list.
 */
const scrolled = new Map<string, number>();
const pageOf = (to: string) => to.split("?")[0];

function remember(page: string) {
  try {
    scrolled.set(page, window.scrollY);
  } catch {
    // No viewport to speak of (a test, a print job).
  }
}

function restore(page: string) {
  let top = 0;
  try {
    top = scrolled.get(page) ?? 0;
  } catch {
    return;
  }
  const jump = () => {
    try {
      window.scrollTo({ top, left: 0, behavior: "instant" as ScrollBehavior });
    } catch {
      // Blocked; the page is simply at the top.
    }
  };
  jump();
  // The arriving screen is still laying out at this point, so settle again once
  // it has: a restored offset on a short page would otherwise be clamped away.
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(jump);
  else window.setTimeout(jump, 0);
}

function sync() {
  const next = read();
  if (next === current) return;
  remember(pageOf(current));
  current = next;
  emit();
  restore(pageOf(next));
}
window.addEventListener("hashchange", sync);
window.addEventListener("popstate", sync);

const pathOf = (to: string) => to.split("?")[0];

export function navigate(to: string, opts: { replace?: boolean; overlay?: boolean } = {}) {
  if (to === current) return;
  const samePage = pathOf(to) === pathOf(current);
  if (!samePage) remember(pathOf(current));
  try {
    // Replacing keeps the entry's own state, so an open panel can still be stepped back from.
    if (opts.replace) window.history.replaceState(window.history.state, "", `#${to}`);
    else window.history.pushState({ overlay: !!opts.overlay }, "", `#${to}`);
  } catch {
    // Some embedded previews block the history API. The view still updates.
  }
  current = to;
  // "instant" overrides the stylesheet's smooth scrolling: a new page should
  // already be at its top, not scroll there while the reader waits.
  emit();
  if (!samePage) restore(pathOf(to));
}

/**
 * Closes something that was opened with `overlay: true`. Stepping back keeps the
 * history clean, so Back never reopens what was just dismissed.
 */
export function closeOverlay(fallback: string) {
  const state = window.history.state as { overlay?: boolean } | null;
  if (!state?.overlay) {
    navigate(fallback, { replace: true });
    return;
  }
  const before = current;
  window.history.back();
  window.setTimeout(() => {
    if (current === before) navigate(fallback, { replace: true });
  }, 120);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export interface Route {
  path: string;
  params: URLSearchParams;
}

export function useRoute(): Route {
  const raw = useSyncExternalStore(subscribe, () => current);
  return useMemo(() => {
    const [path, search = ""] = raw.split("?");
    return { path, params: new URLSearchParams(search) };
  }, [raw]);
}

export const currentPath = () => current;

export type ParamChanges = Record<string, string | string[] | null>;

export function withChanges(params: URLSearchParams, changes: ParamChanges): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const [key, value] of Object.entries(changes)) {
    next.delete(key);
    if (Array.isArray(value)) value.forEach((v) => next.append(key, v));
    else if (value !== null) next.set(key, value);
  }
  return next;
}

export const toUrl = (path: string, params?: URLSearchParams): string => {
  const search = params?.toString();
  return search ? `${path}?${search}` : path;
};
