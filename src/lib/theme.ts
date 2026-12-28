import { useLayoutEffect } from "react";
import { setCustomInstruments } from "./instruments";
import { useStore } from "./store";

/**
 * Applies the saved appearance to the document: theme, background tone, card
 * style and corner radius, plus the browser chrome colour.
 *
 * Used by every screen that is *not* the marketing page — the shell and the
 * sign-in pages. The landing page deliberately overrides all of this, because
 * the public site is always dark whatever the journal was left in.
 */
export function useAppTheme() {
  const theme = useStore((s) => s.prefs.theme);
  const bgTone = useStore((s) => s.prefs.bgTone);
  const cardStyle = useStore((s) => s.prefs.cardStyle);
  const radius = useStore((s) => s.prefs.radius);
  const instruments = useStore((s) => s.prefs.instruments);

  // Keep lookups (P&L maths, the pip badge, imports) aware of custom instruments.
  useLayoutEffect(() => {
    setCustomInstruments(instruments);
  }, [instruments]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.bg = bgTone;
    root.dataset.style = cardStyle;
    root.style.setProperty("--radius-card", `${radius}px`);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", getComputedStyle(root).getPropertyValue("--bg").trim());
  }, [theme, bgTone, cardStyle, radius]);
}
