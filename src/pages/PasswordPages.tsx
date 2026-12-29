import { Eye, EyeOff } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Button, Field } from "../components/ui";
import { AuthError, MIN_PASSWORD, emailProblem, recoverPassword } from "../lib/auth";
import { navigate } from "../lib/router";
import { useAppTheme } from "../lib/theme";
import { AuthFrame } from "./AuthFrame";

/**
 * The way back in when a password is forgotten.
 *
 * There is no email to send a link to any more: accounts live in this browser,
 * so the proof is the one-time recovery code handed over at sign-up. It is
 * checked against its own hash, the password is replaced, and a fresh code is
 * issued — a code that has been used once is dead.
 */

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

export function RecoverPage() {
  useAppTheme();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Recover your journal · Aluuu's Journal";
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (emailProblem(email)) {
      setError("Enter the email you signed up with.");
      return;
    }
    setBusy(true);
    try {
      const result = await recoverPassword({ email, code, next, confirm });
      setIssued(result.recoveryCode);
    } catch (caught) {
      setError(caught instanceof AuthError ? caught.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthFrame>
      <div className="card p-5 sm:p-6">
        <h1 className="text-[20px] font-semibold tracking-tight text-balance">
          {issued ? "Password replaced" : "Recover your journal"}
        </h1>

        {issued ? (
          <>
            <p className="mt-1.5 text-[13px] leading-relaxed text-pretty text-fg-2">
              Sign in with the new password. Your old recovery code has been used up — here is the one that replaces it.
            </p>
            <div className="mt-4 rounded-lg border border-line-strong bg-raised px-3 py-3">
              <p className="text-[11.5px] font-medium tracking-wide text-fg-3 uppercase">New recovery code</p>
              <p role="status" className="num mt-1.5 text-[19px] font-semibold tracking-[0.18em]">
                {issued}
              </p>
            </div>
            <p className="mt-2 text-[11.5px] leading-relaxed text-pretty text-fg-3">
              Write it down somewhere safe. It is the only way back into this journal if the password is forgotten again,
              and it is not stored anywhere it can be looked up.
            </p>
            <Button
              variant="primary"
              className="mt-4 h-10 w-full text-[13.5px]"
              onClick={() => navigate("/login?reset=1", { replace: true })}
            >
              Back to sign in
            </Button>
          </>
        ) : (
          <>
            <p className="mt-1.5 text-[13px] leading-relaxed text-pretty text-fg-2">
              Enter the recovery code you were given when you created the account, then choose a new password. Everything
              happens in this browser — nothing is emailed.
            </p>
            <form noValidate onSubmit={onSubmit} className="mt-5 grid gap-3.5">
              <Field label="Email">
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

              <Field label="Recovery code" hint="Ten characters, like ABCDE-FGHJK.">
                {(p) => (
                  <input
                    {...p}
                    className="field num uppercase tracking-[0.12em] placeholder:normal-case placeholder:tracking-normal"
                    value={code}
                    autoComplete="one-time-code"
                    spellCheck={false}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="ABCDE-FGHJK"
                  />
                )}
              </Field>

              <PasswordBox
                label="New password"
                value={next}
                onChange={setNext}
                autoComplete="new-password"
                hint={`At least ${MIN_PASSWORD} characters.`}
              />
              <PasswordBox label="Repeat new password" value={confirm} onChange={setConfirm} autoComplete="new-password" />

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-line-strong bg-raised px-3 py-2 text-[12.5px] text-pretty text-fg"
                >
                  {error}
                </p>
              )}

              <Button type="submit" variant="primary" disabled={busy} className="h-10 w-full text-[13.5px]">
                {busy ? "Working…" : "Set a new password"}
              </Button>
            </form>

            <p className="mt-4 border-t border-line pt-3 text-[11.5px] leading-relaxed text-pretty text-fg-3">
              Lost the code too? Nothing in this browser can let you back into that account. If you are still signed in on
              a device, download a backup from Settings → Your data before anything else.
            </p>

            <p className="mt-3 text-[12.5px] text-fg-2">
              Remembered it?{" "}
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="font-medium text-accent-text hover:underline"
              >
                Sign in
              </button>
            </p>
          </>
        )}
      </div>
    </AuthFrame>
  );
}
