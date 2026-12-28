import type { ReactNode } from "react";
import { navigate } from "../lib/router";

/**
 * The chrome shared by every signed-out screen: sign in, sign up, forgot
 * password and the reset form. Keeping it in one place means the four pages
 * cannot drift apart in spacing or in the way the logo behaves.
 */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr_auto] bg-bg text-fg">
      <header className="flex items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="flex items-center gap-2.5 rounded-lg py-1 pr-2 active:scale-[0.98]"
          aria-label="Aluuu's Journal, back to the site"
        >
          <Mark />
          <span className="text-[14px] font-semibold tracking-tight">Aluuu's Journal</span>
        </button>
        <button
          type="button"
          onClick={() => navigate("/")}
          className="rounded-lg px-2 py-1 text-[13px] text-fg-2 transition-colors hover:text-fg active:scale-[0.98]"
        >
          Back to site
        </button>
      </header>

      <main className="flex items-start justify-center px-5 pt-6 pb-10 md:items-center md:pt-0">
        <div className="auth-in w-full max-w-[25rem]">{children}</div>
      </main>

      <footer className="px-5 pb-5 text-[11px] text-fg-3 sm:px-8">Your Trading. Your Data. Your Edge.</footer>
    </div>
  );
}

/** The same three-bar mark the shell carries, drawn from the live accent colour. */
export function Mark() {
  return (
    <svg viewBox="0 0 22 22" className="size-[22px] shrink-0" aria-hidden>
      <g fill="var(--accent)">
        <rect x="2" y="12.6" width="4" height="7.4" rx="1.1" />
        <rect x="9" y="2" width="4" height="7.4" rx="1.1" />
        <rect x="16" y="2" width="4" height="7.4" rx="1.1" />
      </g>
      <rect y="10.5" width="22" height="1" fill="var(--fg-3)" />
    </svg>
  );
}
