import { Eye, EyeOff } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Field } from "../components/ui";
import {
  AuthError,
  MIN_PASSWORD,
  emailProblem,
  nameProblem,
  passwordProblem,
  signIn,
  signUp,
  confirmSignUp,
} from "../lib/auth";
import { navigate, useRoute } from "../lib/router";
import { useAppTheme } from "../lib/theme";
import { useStore } from "../lib/store";
import { AuthFrame } from "./AuthFrame";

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
    lead: "One account per trader, kept in this browser. You get a recovery code at the end.",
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
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);
  const copy = COPY[mode];
  const next = safeNext(params.get("next"));
  // Set by the reset screen: the password was just changed, so say so.
  const justReset = params.get("reset") === "1";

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
      (mode === "signup" ? nameProblem(name) : null) ?? emailProblem(email) ?? passwordProblem(password);
    if (firstProblem) {
      setError(firstProblem);
      return;
    }

    setBusy(true);
    try {
      if (mode === "signup") {
        // The code is shown once, before the journal opens: it is the only way
        // back in if the password is forgotten.
        const result = await signUp({ name, email, password });
        setRecoveryCode(result.recoveryCode);
        return;
      }
      await signIn({ email, password });
      navigate(next, { replace: true });
    } catch (caught) {
      setError(caught instanceof AuthError ? caught.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthFrame>
      <div className="card p-5 sm:p-6">
        <h1 className="text-[20px] font-semibold tracking-tight text-balance">{copy.title}</h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-pretty text-fg-2">{copy.lead}</p>

        {justReset && mode === "login" && (
          <p
            role="status"
            className="mt-4 rounded-lg border border-line-strong bg-raised px-3 py-2.5 text-[12.5px] leading-relaxed text-pretty text-fg"
          >
            Password updated. Sign in with your new password.
          </p>
        )}

        {recoveryCode ? (
          <div className="mt-4 grid gap-3">
            <p className="text-[13px] leading-relaxed text-pretty text-fg-2">
              Account created. This is your recovery code — the one way back in if you forget the password. It is shown
              once and never emailed.
            </p>
            <div className="rounded-lg border border-line-strong bg-raised px-3 py-3">
              <p className="text-[11.5px] font-medium tracking-wide text-fg-3 uppercase">Recovery code</p>
              <p role="status" className="num mt-1.5 text-[19px] font-semibold tracking-[0.18em]">
                {recoveryCode}
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                variant="ghost"
                className="h-9 text-[12.5px]"
                onClick={() => {
                  void navigator.clipboard?.writeText(recoveryCode).then(
                    () => setCopied(true),
                    () => setCopied(false),
                  );
                }}
              >
                {copied ? "Copied" : "Copy code"}
              </Button>
              <Button
                variant="primary"
                className="h-9 text-[12.5px]"
                onClick={() => {
                  void confirmSignUp().then(
                    () => navigate(next, { replace: true }),
                    (caught) =>
                      setError(caught instanceof AuthError ? caught.message : "Could not open the journal."),
                  );
                }}
              >
                I have written it down
              </Button>
            </div>
            <p className="text-[11.5px] leading-relaxed text-pretty text-fg-3">
              Keep it somewhere other than this browser. Without it, a forgotten password cannot be recovered — there is no
              email to fall back on.
            </p>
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
                    className="absolute inset-y-0 right-0 grid w-9 place-items-center rounded-r-lg text-fg-3 transition-colors hover:text-fg active:scale-95"
                  >
                    {reveal ? <EyeOff size={15} aria-hidden /> : <Eye size={15} aria-hidden />}
                  </button>
                </div>
              )}
            </Field>

            {mode === "login" && (
              <div className="-mt-1.5 flex justify-end">
                <button
                  type="button"
                  onClick={() => navigate("/recover")}
                  className="rounded-md px-1 py-0.5 text-[12.5px] text-fg-2 transition-colors hover:text-fg active:scale-[0.98]"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-line-strong bg-raised px-3 py-2 text-[12.5px] text-pretty text-fg"
              >
                {error}
              </p>
            )}

            <Button type="submit" variant="primary" disabled={busy} className="mt-0.5 h-10 w-full text-[13.5px]">
              {busy ? "Working…" : copy.submit}
            </Button>
          </form>
        )}

        <p className="mt-4 border-t border-line pt-3 text-[12.5px] text-fg-2">
          {copy.alt}{" "}
          <button
            type="button"
            onClick={() => navigate(`${mode === "login" ? "/signup" : "/login"}`, { replace: true })}
            className="font-medium text-accent-text underline-offset-2 hover:underline active:opacity-80"
          >
            {copy.altAction}
          </button>
        </p>
      </div>

      <p className="mt-3 text-[11.5px] leading-relaxed text-pretty text-fg-3">
        This journal has no server: accounts, trades and screenshots stay in this browser, and the password protects the
        journal on this device only — it is hashed, never stored. Sign in on another computer and you start a separate
        journal; use Settings → Your data to move one across.
      </p>

      <p className="mt-2 text-[11.5px] text-fg-3">
        Appearance: {prefs.theme === "light" ? "Light" : prefs.theme === "warm" ? "Warm" : "Dark"} · change it later in
        Settings.
      </p>
    </AuthFrame>
  );
}
