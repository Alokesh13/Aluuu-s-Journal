import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "../utils/cn";
import { Cta, Logo, scrollToId, startLogin, startSignup, Wordmark } from "./ui";

const LINKS = [
  { id: "features", label: "Features" },
  { id: "how", label: "How It Works" },
  { id: "why", label: "Why Aluuu's" },
  { id: "pricing", label: "Pricing" },
  { id: "faq", label: "FAQ" },
];

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string>("");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Keeps the current section marked in the bar while the page is read.
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const sections = LINKS.map((l) => document.getElementById(l.id)).filter(
      (el): el is HTMLElement => !!el,
    );
    if (!sections.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (hit) setActive(hit.target.id);
      },
      { rootMargin: "-45% 0px -45% 0px", threshold: [0, 0.15, 0.4] },
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const go = (id: string) => {
    setOpen(false);
    scrollToId(id);
  };

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-300",
        scrolled || open
          ? "border-b border-lp-line-2 bg-lp-bg/85 backdrop-blur-xl"
          : "border-b border-transparent bg-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-[84rem] items-center gap-3 px-5 lg:px-8">
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="flex shrink-0 items-center gap-2.5 rounded-lg py-1"
          aria-label="Aluuu's Journal, back to top"
        >
          <Logo />
          <Wordmark className="hidden min-[24rem]:block" />
        </button>

        <nav className="ml-4 hidden items-center gap-0.5 lg:flex" aria-label="Sections">
          {LINKS.map((link) => {
            const current = active === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => go(link.id)}
                aria-current={current ? "true" : undefined}
                className={cn(
                  "relative inline-flex h-8 items-center rounded-[7px] px-3 text-[13px] font-medium transition-colors",
                  current ? "text-lp-fg" : "text-lp-fg-2 hover:text-lp-fg",
                )}
              >
                {link.label}
                <span
                  aria-hidden
                  className={cn(
                    "absolute inset-x-2.5 -bottom-[1px] h-px bg-lp-purple transition-opacity duration-300",
                    current ? "opacity-100" : "opacity-0",
                  )}
                />
              </button>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={startLogin}
            className="hidden h-9 items-center rounded-[8px] px-3 text-[13px] font-medium text-lp-fg-2 transition-colors hover:bg-lp-white/[0.05] hover:text-lp-fg sm:inline-flex"
          >
            Log In
          </button>
          <Cta onClick={startSignup} className="h-9 px-4 text-[13px]">
            Get Started
          </Cta>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="lp-mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            className="grid size-9 place-items-center rounded-[8px] border border-lp-line text-lp-fg-2 transition-colors hover:bg-lp-white/[0.05] hover:text-lp-fg lg:hidden"
          >
            {open ? <X size={16} aria-hidden /> : <Menu size={16} aria-hidden />}
          </button>
        </div>
      </div>

      <div
        id="lp-mobile-nav"
        hidden={!open}
        className="border-t border-lp-line-2 bg-lp-bg px-5 pb-5 lg:hidden"
      >
        <nav className="grid py-2" aria-label="Sections">
          {LINKS.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => go(link.id)}
              className="flex items-center justify-between border-b border-lp-line-2 py-3.5 text-left text-[14px] font-medium text-lp-fg-2 last:border-b-0 hover:text-lp-fg"
            >
              {link.label}
              <span className="text-lp-fg-3" aria-hidden>
                →
              </span>
            </button>
          ))}
        </nav>
        <div className="mt-3 grid gap-2">
          <Cta
            onClick={() => {
              setOpen(false);
              scrollToId("features");
            }}
            variant="secondary"
            className="w-full"
          >
            Explore the Platform
          </Cta>
          <Cta
            onClick={() => {
              setOpen(false);
              startSignup();
            }}
            arrow
            className="w-full"
          >
            Start Trading Smarter
          </Cta>
          {/* Log In is hidden on narrow bars, so the menu carries it too. */}
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              startLogin();
            }}
            className="mt-1 rounded-lg py-2.5 text-center text-[13px] font-medium text-lp-fg-2 transition-colors hover:bg-lp-white/[0.05] hover:text-lp-fg"
          >
            Already have an account? Log In
          </button>
        </div>
      </div>
    </header>
  );
}
