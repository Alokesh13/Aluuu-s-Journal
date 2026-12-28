import { Eye, EyeOff } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Field } from "../components/ui";
import {
  AuthError,
  MIN_PASSWORD,
  authMode,
  emailProblem,
  nameProblem,
  passwordProblem,
  signIn,
  signUp,
} from "../lib/auth";
import { navigate, useRoute } from "../lib/router";
import { useAppTheme } from "../lib/theme";
import { useStore } from "../lib/store";

type Mode = "login" | "signup";

const COPY = {
  login: {
    title: "Sign in to your journal",
    lead: "Your accounts, trades and notes are waiting exactly where you left them.",
    submit: "Sign in",
    alt: "New here?",
    altAction: "Create an account",
  },
  signup: {
    title: "Create your journal",
    lead: "One account per trader, each with its own journal on this device.",
    submit: "Create account",
    alt: "Already have an account?",
    altAction: "Sign in",
  },
} as const;

/** Only in-app paths are honoured, so a crafted ?next= cannot bounce elsewhere. */
function safeNext(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/dashboard";
  return next;
}

export function AuthPage({ mode }: { mode: Mode }) {
  useAppTheme();
  const { params } = useRoute();
  const prefs = useStore((s) => s.prefs);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [reveal, setReveal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const formRef = useRef<HTMLFormElement>(null);
  const copy = COPY[mode];
  const next = safeNext(params.get("next"));

  useEffect(() => {
    document.title = `${mode === "login" ? "Sign in" : "Create account"} · Aluuu's Journal`;
  }, [mode]);

  // Field-level complaints only appear after a submit, so nothing shouts at a
  // first-time visitor while they are still typing.
  const emailError = touched ? emailProblem(email) : null;
  const passwordError = touched ? passwordProblem(password) : null;
  const nameError = touched && mode === "signup" ? nameProblem(name) : null;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    setError(null);

    const firstProblem =
      (mode === "signup" ? nameProblem(name) : null) ??
      emailProblem(email) ??
      passwordProblem(password);
    if (firstProblem) {
      setError(firstProblem);
      return;
    }

    setBusy(true);
    try {
      if (mode === "signup") {
        const result = await signUp({ name, email, password });
        if (result.needsConfirmation) {
          // The project asks new accounts to confirm their email first.
          setSentTo(email.trim());
          return;
        }
      } else {
        await signIn({ email, password });
      }
      navigate(next, { replace: true });
    } catch (caught) {
      setError(caught instanceof AuthError ? caught.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr_auto] bg-bg text-fg">
      <header className="flex items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="flex items-center gap-2.5 rounded-lg py-1 pr-2"
          aria-label="Aluuu's Journal, back to the site"
        >
          <Mark />
          <span className="text-[14px] font-semibold tracking-tight">Aluuu's Journal</span>
        </button>
        <button
          type="button"
          onClick={() => navigate("/")}
          className="rounded-lg px-2 py-1 text-[13px] text-fg-2 transition-colors hover:text-fg"
        >
          Back to site
        </button>
      </header>

      <main className="flex items-start justify-center px-5 pt-6 pb-10 md:items-center md:pt-0">
        <div className="w-full max-w-[25rem]">
          <div className="card p-5 sm:p-6">
            <h1 className="text-[20px] font-semibold tracking-tight text-balance">{copy.title}</h1>
            <p className="mt-1.5 text-[13px] leading-relaxed text-pretty text-fg-2">{copy.lead}</p>

            {sentTo ? (
              <div className="mt-5 grid gap-3">
                <p role="status" className="rounded-lg border border-line-strong bg-raised px-3 py-2.5 text-[12.5px] leading-relaxed text-pretty text-fg">
                  Account created. Supabase sent a confirmation link to{" "}
                  <span className="font-medium">{sentTo}</span> — open it, then sign in here.
                </p>
                <Button
                  variant="primary"
                  className="h-10 w-full text-[13.5px]"
                  onClick={() => {
                    setSentTo(null);
                    navigate("/login", { replace: true });
                  }}
                >
                  Go to sign in
                </Button>
              </div>
            ) : (
            <form ref={formRef} noValidate onSubmit={onSubmit} className="mt-5 grid gap-3.5">
              {mode === "signup" && (
                <Field label="Your name" error={nameError ?? undefined}>
                  {(p) => (
                    <input
                      {...p}
                      className="field"
                      value={name}
                      autoComplete="name"
                      autoFocus
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alokesh"
                    />
                  )}
                </Field>
              )}

              <Field label="Email" error={emailError ?? undefined}>
                {(p) => (
                  <input
                    {...p}
                    className="field"
                    type="email"
                    inputMode="email"
                    value={email}
                    autoComplete="email"
                    autoFocus={mode === "login"}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                )}
              </Field>

              <Field
                label="Password"
                hint={mode === "signup" ? `At least ${MIN_PASSWORD} characters.` : undefined}
                error={passwordError ?? undefined}
              >
                {(p) => (
                  <div className="relative">
                    <input
                      {...p}
                      className="field pr-10"
                      type={reveal ? "text" : "password"}
                      value={password}
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setReveal((v) => !v)}
                      aria-label={reveal ? "Hide password" : "Show password"}
                      aria-pressed={reveal}
                      className="absolute inset-y-0 right-0 grid w-9 place-items-center rounded-r-lg text-fg-3 transition-colors hover:text-fg"
                    >
                      {reveal ? <EyeOff size={15} aria-hidden /> : <Eye size={15} aria-hidden />}
                    </button>
                  </div>
                )}
              </Field>

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-line-strong bg-raised px-3 py-2 text-[12.5px] text-pretty text-fg"
                >
                  {error}
                </p>
              )}

              <Button
                type="submit"
                variant="primary"
                disabled={busy}
                className="mt-0.5 h-10 w-full text-[13.5px]"
              >
                {busy ? "Working…" : copy.submit}
              </Button>
            </form>
            )}

            <p className="mt-4 border-t border-line pt-3 text-[12.5px] text-fg-2">
              {copy.alt}{" "}
              <button
                type="button"
                onClick={() => navigate(`${mode === "login" ? "/signup" : "/login"}`, { replace: true })}
                className="font-medium text-accent-text underline-offset-2 hover:underline"
              >
                {copy.altAction}
              </button>
            </p>
          </div>

          <p className="mt-3 text-[11.5px] leading-relaxed text-pretty text-fg-3">
            {authMode === "cloud"
              ? "Your journal is stored with your account, so signing in on your phone, laptop or any other browser brings your accounts, trades, notes and settings with you. Passwords are handled by Supabase and never touch this app's own storage."
              : "This journal has no server. Accounts, trades and screenshots stay in this browser, and the password protects the journal on this device only — it is hashed, never stored. Signing in on another computer starts an empty journal; use Settings → Download data to move one across."}
          </p>

          <p className="mt-2 text-[11.5px] text-fg-3">
            Appearance: {prefs.theme === "light" ? "Light" : prefs.theme === "warm" ? "Warm" : "Dark"} · change
            it later in Settings.
          </p>
        </div>
      </main>

      <footer className="px-5 pb-5 text-[11px] text-fg-3 sm:px-8">
        Your Trading. Your Data. Your Edge.
      </footer>
    </div>
  );
}

/** The same three-bar mark the shell carries, drawn from the live accent colour. */
function Mark() {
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
