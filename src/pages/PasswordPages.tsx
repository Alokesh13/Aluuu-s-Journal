import { Eye, EyeOff } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Button, Field } from "../components/ui";
import {
  AuthError,
  MIN_PASSWORD,
  authMode,
  emailProblem,
  requestPasswordReset,
  completePasswordReset,
  useAuth,
  useAuthState,
  useRecovery,
} from "../lib/auth";
import { navigate } from "../lib/router";
import { useAppTheme } from "../lib/theme";
import { AuthFrame } from "./AuthFrame";

/** Shared by both screens: a password box with a reveal toggle. */
function PasswordBox({
  label,
  value,
  onChange,
  autoComplete,
  hint,
  error,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  hint?: string;
  error?: string;
  autoFocus?: boolean;
}) {
  const [reveal, setReveal] = useState(false);
  return (
    <Field label={label} hint={hint} error={error}>
      {(p) => (
        <div className="relative">
          <input
            {...p}
            className="field pr-10"
            type={reveal ? "text" : "password"}
            value={value}
            autoComplete={autoComplete}
            autoFocus={autoFocus}
            onChange={(e) => onChange(e.target.value)}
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
  );
}

const quietLink =
  "rounded-md px-1 py-0.5 text-[12.5px] text-fg-2 transition-colors hover:text-fg active:scale-[0.98]";

/* ---------------------------------------------------------------- forgot */

export function ForgotPasswordPage() {
  useAppTheme();
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Reset your password · Aluuu's Journal";
  }, []);

  const offline = authMode === "local";
  const emailError = touched ? emailProblem(email) : null;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    setError(null);
    const problem = emailProblem(email);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    try {
      await requestPasswordReset(email);
      setSentTo(email.trim());
    } catch (caught) {
      setError(caught instanceof AuthError ? caught.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthFrame>
      <div className="card p-5 sm:p-6">
        <h1 className="text-[20px] font-semibold tracking-tight text-balance">Reset your password</h1>

        {sentTo ? (
          <>
            <p className="mt-1.5 text-[13px] leading-relaxed text-pretty text-fg-2">
              If <span className="font-medium text-fg">{sentTo}</span> has an account here, a reset link is on its way.
            </p>
            <div className="mt-5 grid gap-3">
              <p
                role="status"
                className="rounded-lg border border-line-strong bg-raised px-3 py-2.5 text-[12.5px] leading-relaxed text-pretty text-fg"
              >
                Open the link on any device — it takes you straight to a form for choosing a new password. The link works
                once and expires after an hour.
              </p>
              <Button variant="primary" className="h-10 w-full text-[13.5px]" onClick={() => navigate("/login")}>
                Back to sign in
              </Button>
              <button type="button" onClick={() => setSentTo(null)} className={quietLink}>
                Use a different email address
              </button>
            </div>
            <p className="mt-4 border-t border-line pt-3 text-[11.5px] leading-relaxed text-pretty text-fg-3">
              No email after a few minutes? Check spam first. If it still has not arrived, the mail service is probably
              rate limited — sign in on a device that is still signed in and change the password from Settings → Account.
            </p>
          </>
        ) : offline ? (
          <>
            <p className="mt-1.5 text-[13px] leading-relaxed text-pretty text-fg-2">
              This journal keeps its accounts in this browser, so there is no email address to send a link to.
            </p>
            <div className="mt-5 grid gap-3">
              <p
                role="status"
                className="rounded-lg border border-line-strong bg-raised px-3 py-2.5 text-[12.5px] leading-relaxed text-pretty text-fg"
              >
                If you are still signed in, open Settings → Account → Change password. That path checks your current
                password before setting a new one. A password that is lost on a signed-out device cannot be recovered
                here, because nothing leaves this browser.
              </p>
              <Button variant="primary" className="h-10 w-full text-[13.5px]" onClick={() => navigate("/login")}>
                Back to sign in
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-1.5 text-[13px] leading-relaxed text-pretty text-fg-2">
              Enter the email you signed up with and we will send a link for choosing a new password.
            </p>
            <form noValidate onSubmit={onSubmit} className="mt-5 grid gap-3.5">
              <Field label="Email" error={emailError ?? undefined}>
                {(p) => (
                  <input
                    {...p}
                    className="field"
                    type="email"
                    inputMode="email"
                    value={email}
                    autoComplete="email"
                    autoFocus
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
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

              <Button type="submit" variant="primary" disabled={busy} className="h-10 w-full text-[13.5px]">
                {busy ? "Sending…" : "Send reset link"}
              </Button>
            </form>
            <p className="mt-4 border-t border-line pt-3 text-[12.5px] text-fg-2">
              Remembered it?{" "}
              <button type="button" onClick={() => navigate("/login")} className="font-medium text-accent-text hover:underline">
                Sign in
              </button>
            </p>
          </>
        )}
      </div>
    </AuthFrame>
  );
}

/* ----------------------------------------------------------------- reset */

export function ResetPasswordPage() {
  useAppTheme();
  const recovery = useRecovery();
  const user = useAuth();
  const { ready } = useAuthState();

  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Choose a new password · Aluuu's Journal";
  }, []);

  // Only a link (or a reset already under way in this tab) may set a password;
  // a plain signed-in session changes it in Settings, where the old one is checked.
  const canSet = recovery === "active";
  const expired = recovery === "expired";
  const tooShort = touched && next.length > 0 && next.length < MIN_PASSWORD;
  const mismatch = touched && confirm.length > 0 && next !== confirm;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    setError(null);
    if (!next) {
      setError("Choose a new password.");
      return;
    }
    if (next.length < MIN_PASSWORD) {
      setError(`Use at least ${MIN_PASSWORD} characters for the new password.`);
      return;
    }
    if (next !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await completePasswordReset(next, confirm);
      navigate("/login?reset=1", { replace: true });
    } catch (caught) {
      setError(caught instanceof AuthError ? caught.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  // A reset link is read during boot; say so rather than claiming there is none.
  if (!ready) {
    return (
      <AuthFrame>
        <div className="card p-5 sm:p-6">
          <p role="status" className="flex items-center gap-2 text-[13px] text-fg-2">
            <span className="size-1.5 animate-pulse rounded-full bg-accent" aria-hidden />
            Checking your reset link…
          </p>
        </div>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame>
      <div className="card p-5 sm:p-6">
        <h1 className="text-[20px] font-semibold tracking-tight text-balance">Choose a new password</h1>

        {canSet ? (
          <>
            <p className="mt-1.5 text-[13px] leading-relaxed text-pretty text-fg-2">
              Pick something you have not used here before. Your journal stays exactly as it is.
            </p>
            <form noValidate onSubmit={onSubmit} className="mt-5 grid gap-3.5">
              <PasswordBox
                label="New password"
                value={next}
                onChange={setNext}
                autoComplete="new-password"
                autoFocus
                hint={`At least ${MIN_PASSWORD} characters.`}
                error={tooShort ? `Use at least ${MIN_PASSWORD} characters.` : undefined}
              />
              <PasswordBox
                label="Repeat new password"
                value={confirm}
                onChange={setConfirm}
                autoComplete="new-password"
                error={mismatch ? "The two passwords do not match." : undefined}
              />

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-line-strong bg-raised px-3 py-2 text-[12.5px] text-pretty text-fg"
                >
                  {error}
                </p>
              )}

              <Button type="submit" variant="primary" disabled={busy} className="h-10 w-full text-[13.5px]">
                {busy ? "Saving…" : "Set new password"}
              </Button>
            </form>
            <p className="mt-4 border-t border-line pt-3 text-[11.5px] leading-relaxed text-pretty text-fg-3">
              Devices that are already signed in keep their session; they will ask for the new password the next time
              they sign in.
            </p>
          </>
        ) : expired ? (
          <>
            <p className="mt-1.5 text-[13px] leading-relaxed text-pretty text-fg-2">
              That link has expired, or it was already used. Reset links work once and last an hour.
            </p>
            <div className="mt-5 grid gap-3">
              <Button variant="primary" className="h-10 w-full text-[13.5px]" onClick={() => navigate("/forgot")}>
                Send a new link
              </Button>
              <Button className="h-10 w-full text-[13.5px]" onClick={() => navigate("/login")}>
                Back to sign in
              </Button>
            </div>
          </>
        ) : user ? (
          <>
            <p className="mt-1.5 text-[13px] leading-relaxed text-pretty text-fg-2">
              You are signed in, so there is nothing to recover. Change the password from Settings → Account, where your
              current password is checked first.
            </p>
            <div className="mt-5 grid gap-3">
              <Button variant="primary" className="h-10 w-full text-[13.5px]" onClick={() => navigate("/settings")}>
                Open Settings
              </Button>
              <Button className="h-10 w-full text-[13.5px]" onClick={() => navigate("/dashboard")}>
                Back to the journal
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-1.5 text-[13px] leading-relaxed text-pretty text-fg-2">
              This page is where a reset link lands. Open the link from your email to choose a new password.
            </p>
            <div className="mt-5 grid gap-3">
              <Button variant="primary" className="h-10 w-full text-[13.5px]" onClick={() => navigate("/forgot")}>
                Send a reset link
              </Button>
              <Button className="h-10 w-full text-[13.5px]" onClick={() => navigate("/login")}>
                Back to sign in
              </Button>
            </div>
          </>
        )}
      </div>
    </AuthFrame>
  );
}
