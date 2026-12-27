import { useLayoutEffect } from "react";
import { Faq, FinalCta, Footer, Pricing } from "./Closing";
import { Hero } from "./Hero";
import { Nav } from "./Nav";
import { Capabilities, Features, HowItWorks, Problem, Showcase, WhyAluuu } from "./Sections";

/**
 * The public marketing site. It shares the app's router but not its chrome:
 * no sidebar, no dialogs, no saved preferences leaking into the palette.
 */
export function LandingPage() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    // The journal keeps its own theme; the marketing page is always this one.
    root.dataset.theme = "dark";
    root.dataset.bg = "ink";
    root.dataset.style = "soft";
    document.title = "Aluuu's Journal — Stop Guessing. Start Measuring.";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", "#09090b");
  }, []);

  return (
    <div className="lp min-h-dvh bg-lp-bg">
      {/* Keyboard users land on the bar first, so give them a way past it. A button, not an
          anchor: the hash belongs to the router and "#main" would read as a page. */}
      <button
        type="button"
        onClick={() => document.getElementById("main")?.focus()}
        className="fixed top-2 left-2 z-[60] -translate-y-16 rounded-lg bg-lp-purple px-3 py-2 text-[13px] font-medium text-lp-white transition-transform focus-visible:translate-y-0"
      >
        Skip to content
      </button>
      <Nav />
      <main id="main" tabIndex={-1} className="outline-none">
        <Hero />
        <Capabilities />
        <Problem />
        <Features />
        <Showcase />
        <HowItWorks />
        <WhyAluuu />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
