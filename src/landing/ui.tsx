import { ArrowRight } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { navigate } from "../lib/router";
import { cn } from "../utils/cn";

/* ------------------------------------------------------------------ actions */

/** Every call to action lands in the journal itself. */
/** The site's own way in: visitors now land on a sign-in page before the journal. */
export const startLogin = () => navigate("/login");
export const startSignup = () => navigate("/signup");

export function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  el.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
}

/* -------------------------------------------------------------------- motion */

/** Fades a block in the first time it reaches the viewport. */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} data-shown={shown} style={{ transitionDelay: `${delay}ms` }} className={cn("lp-reveal", className)}>
      {children}
    </div>
  );
}

/* --------------------------------------------------------------------- brand */

export function Logo({ className, size = 28 }: { className?: string; size?: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className={className} aria-hidden>
      <defs>
        <linearGradient id={`lp-mark-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#a962da" />
          <stop offset="100%" stopColor="#7435a6" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8.5" fill={`url(#lp-mark-${uid})`} />
      <path
        d="M8 22 L12.8 14.6 L16.8 18 L23.6 8.8"
        fill="none"
        stroke="#f5f3f7"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="23.6" cy="8.8" r="2.1" fill="#f5f3f7" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("text-[12px] leading-none font-semibold tracking-[0.16em] text-lp-fg", className)}>
      ALUUU&rsquo;S JOURNAL
    </span>
  );
}

/* -------------------------------------------------------------------- pieces */

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-[10.5px] font-semibold tracking-[0.2em] text-lp-purple-light uppercase",
        className,
      )}
    >
      <span className="h-px w-5 bg-lp-purple/60" aria-hidden />
      {children}
    </span>
  );
}

export function Cta({
  children,
  onClick,
  variant = "primary",
  arrow = false,
  className,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "ghost";
  arrow?: boolean;
  className?: string;
}) {
  const styles = {
    primary:
      "border border-lp-purple/70 bg-lp-purple text-lp-white shadow-[0_10px_30px_-12px_rgb(145_73_198/0.9),inset_0_1px_0_rgb(255_255_255/0.2)] hover:bg-[#9d55d3] hover:shadow-[0_14px_36px_-12px_rgb(145_73_198/1),inset_0_1px_0_rgb(255_255_255/0.24)]",
    secondary:
      "border border-lp-line bg-lp-white/[0.03] text-lp-fg hover:border-lp-white/20 hover:bg-lp-white/[0.06]",
    ghost: "border border-transparent text-lp-fg-2 hover:bg-lp-white/[0.05] hover:text-lp-fg",
  }[variant];

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group inline-flex h-11 items-center justify-center gap-1.5 rounded-[10px] px-5 text-[13.5px] font-semibold whitespace-nowrap transition-all duration-200",
        styles,
        className,
      )}
    >
      {children}
      {arrow && (
        <ArrowRight
          size={15}
          className="transition-transform duration-200 group-hover:translate-x-0.5"
          aria-hidden
        />
      )}
    </button>
  );
}

export function Section({
  id,
  children,
  className,
  tone = "base",
}: {
  id?: string;
  children: ReactNode;
  className?: string;
  tone?: "base" | "surface";
}) {
  return (
    <section
      id={id}
      className={cn(
        "lp-section relative",
        tone === "surface" && "border-y border-lp-line-2 bg-lp-surface",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function SectionHead({
  eyebrow,
  title,
  text,
  align = "center",
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  text?: ReactNode;
  align?: "center" | "left";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "max-w-2xl",
        align === "center" ? "mx-auto text-center" : "text-left",
        className,
      )}
    >
      {eyebrow && <Eyebrow className={align === "center" ? "justify-center" : ""}>{eyebrow}</Eyebrow>}
      <h2 className="mt-3 text-[clamp(1.75rem,3.6vw,2.6rem)] leading-[1.06] font-semibold tracking-[-0.028em] text-balance text-lp-fg">
        {title}
      </h2>
      {text && (
        <p className={cn("mt-4 text-[14.5px] leading-relaxed text-pretty text-lp-fg-2", align === "center" && "mx-auto")}>
          {text}
        </p>
      )}
    </div>
  );
}

/** A short check bullet used in plan cards and feature lists. */
export function Tick({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-[13px] leading-snug text-lp-fg-2">
      <svg viewBox="0 0 16 16" className="mt-0.5 size-3.5 shrink-0" aria-hidden>
        <path
          d="M3.2 8.4 6.3 11.4 12.8 4.6"
          fill="none"
          stroke="#b98be0"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>{children}</span>
    </li>
  );
}
