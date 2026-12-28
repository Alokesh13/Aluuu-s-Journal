import * as Dialog from "@radix-ui/react-dialog";
import * as Popover from "@radix-ui/react-popover";
import { ArrowDownRight, ArrowUpRight, CircleAlert, Info, X } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import type { Letter } from "../../lib/calc";
import { navigate } from "../../lib/router";
import type { Outcome, Side } from "../../lib/types";
import { cn } from "../../utils/cn";

/* ------------------------------------------------------------ links, buttons */

export function Link({
  to,
  onClick,
  ...props
}: { to: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  return (
    <a
      {...props}
      href={`#${to}`}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
          return;
        e.preventDefault();
        navigate(to);
      }}
    />
  );
}

const BUTTON = {
  primary: "border-transparent bg-accent text-on-accent hover:bg-accent-strong",
  outline: "border-line-strong bg-card text-fg hover:bg-raised",
  ghost: "border-transparent text-fg-2 hover:bg-raised hover:text-fg",
};

export const buttonClass = (variant: keyof typeof BUTTON = "outline", className?: string) =>
  cn(
    "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow,scale] duration-150 active:scale-[0.97] disabled:opacity-45 pointer-coarse:h-10",
    BUTTON[variant],
    className,
  );

export function Button({
  variant = "outline",
  className,
  ...props
}: { variant?: keyof typeof BUTTON } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className={buttonClass(variant, className)} />;
}

export function IconButton({
  label,
  className,
  ...props
}: { label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={cn(
        "inline-grid size-8 shrink-0 place-items-center rounded-lg text-fg-2 transition-[color,background-color,scale] duration-150 hover:bg-raised hover:text-fg active:scale-90 disabled:opacity-40 pointer-coarse:size-10",
        className,
      )}
    />
  );
}

/** Asks once more in place, instead of opening a dialog on top. */
export function ConfirmButton({
  label,
  sure,
  variant,
  onConfirm,
}: {
  label: string;
  sure: string;
  variant?: keyof typeof BUTTON;
  onConfirm: () => void;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <Button variant={variant} onClick={() => setAsking(true)}>
        {label}
      </Button>
    );
  return (
    <div className="flex gap-2">
      <Button
        autoFocus
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        {sure}
      </Button>
      <Button variant="ghost" onClick={() => setAsking(false)}>
        Cancel
      </Button>
    </div>
  );
}

/* --------------------------------------------------------------- segmented */

export interface Option<T extends string> {
  value: T;
  label: ReactNode;
  /** Spoken name when the visible label is an icon or symbol. */
  name?: string;
  disabled?: boolean;
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
  stretch,
}: {
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  className?: string;
  stretch?: boolean;
}) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const usable = options.filter((o) => !o.disabled);
    const i = usable.findIndex((o) => o.value === value);
    const next = usable[(i + step + usable.length) % usable.length];
    onChange(next.value);
    e.currentTarget.querySelector<HTMLElement>(`[data-value="${next.value}"]`)?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn(
        "inline-flex shrink-0 rounded-lg border border-line-strong bg-sunken p-[2px]",
        stretch && "flex w-full",
        className,
      )}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={o.name}
            title={o.name}
            data-value={o.value}
            disabled={o.disabled}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex h-[1.8125rem] min-w-8 items-center justify-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium whitespace-nowrap text-fg-2 transition-[color,background-color,box-shadow,scale] duration-150 hover:text-fg active:scale-[0.95] disabled:opacity-40 disabled:hover:text-fg-2 pointer-coarse:h-9",
              stretch && "flex-1",
              active && "bg-raised text-fg shadow-[inset_0_0_0_1px_var(--line)]",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ----------------------------------------------------------------- popovers */

export function PopoverPanel({
  trigger,
  children,
  className,
  align = "end",
  label,
  open,
  onOpenChange,
}: {
  trigger: ReactNode;
  children: ReactNode;
  className?: string;
  align?: "start" | "center" | "end";
  label: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label={label}
          align={align}
          sideOffset={6}
          collisionPadding={12}
          className={cn(
            "pop no-print z-50 max-h-(--radix-popover-content-available-height) max-w-[calc(100vw-24px)] overflow-y-auto",
            className,
          )}
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** A small (i). Hovering shows it, clicking or pressing Enter keeps it open. */
export function InfoTip({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const pinned = useRef(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const later = (next: boolean, ms: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(next), ms);
  };
  const enter = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse") later(true, open ? 0 : 160);
  };
  const leave = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && !pinned.current) later(false, 140);
  };

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        window.clearTimeout(timer.current);
        if (!next) pinned.current = false;
        setOpen(next);
      }}
    >
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={label}
          onPointerEnter={enter}
          onPointerLeave={leave}
          onClick={(e) => {
            // Handled here so a click after hovering pins the tip instead of closing it.
            e.preventDefault();
            window.clearTimeout(timer.current);
            const next = !(open && pinned.current);
            pinned.current = next;
            setOpen(next);
          }}
          className="no-print relative inline-grid size-4 shrink-0 place-items-center rounded-full text-fg-3 transition-colors after:absolute after:-inset-2 hover:text-fg pointer-coarse:after:-inset-3"
        >
          <Info size={13} strokeWidth={1.9} aria-hidden />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label={label}
          sideOffset={8}
          collisionPadding={12}
          align="start"
          alignOffset={-12}
          onPointerEnter={enter}
          onPointerLeave={leave}
          onOpenAutoFocus={(e) => {
            if (!pinned.current) e.preventDefault();
          }}
          onCloseAutoFocus={(e) => {
            if (!pinned.current) e.preventDefault();
          }}
          className={cn(
            "pop no-print z-50 max-h-(--radix-popover-content-available-height) w-72 max-w-[calc(100vw-24px)] overflow-y-auto p-3.5 text-[13px] text-fg-2",
            className,
          )}
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/* -------------------------------------------------------------------- sheet */

/** A panel that slides in from the right. */
export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  actions,
  footer,
  guard,
  full,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** For forms: a stray click outside does not throw away what was typed. */
  guard?: boolean;
  /** A full-screen editor instead of a panel sliding in from the right. */
  full?: boolean;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="scrim no-print fixed inset-0 z-40 bg-(--scrim)" />
        <Dialog.Content
          aria-describedby={undefined}
          onInteractOutside={(e) => guard && e.preventDefault()}
          onOpenAutoFocus={() => {
            opener.current = document.activeElement as HTMLElement | null;
          }}
          onCloseAutoFocus={(e) => {
            // Back to whatever opened it, for example the same day in the calendar.
            e.preventDefault();
            opener.current?.focus({ preventScroll: true });
          }}
          className={cn(
            "sheet no-print fixed z-40 flex flex-col outline-none",
            full
              ? "left-1/2 top-1/2 w-[min(76rem,calc(100vw-1.5rem))] max-h-[92vh] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-xl border border-line-strong bg-card shadow-(--shadow)"
              : "inset-y-0 right-0 w-full max-w-[29rem] border-l border-line-strong bg-card shadow-(--shadow)",
          )}
        >
          <header
            className={cn(
              "flex items-start gap-2 border-b border-line py-3.5 pr-3 pl-5",
            )}
          >
            <div className="min-w-0 flex-1 pt-0.5">
              <Dialog.Title className="text-[17px] leading-tight font-semibold text-balance">
                {title}
              </Dialog.Title>
              {subtitle && <p className="mt-1 text-[13px] text-fg-2">{subtitle}</p>}
            </div>
            {actions}
            <Dialog.Close asChild>
              <IconButton label="Close">
                <X size={17} aria-hidden />
              </IconButton>
            </Dialog.Close>
          </header>
          <div
            className={cn(
              "@container/sheet min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4",
            )}
          >
            {children}
          </div>
          {footer && (
            <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3.5">
              {footer}
            </footer>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/* -------------------------------------------------------------------- panel */

export function Panel({
  title,
  info,
  actions,
  children,
  className,
}: {
  title: ReactNode;
  info?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("card flex min-w-0 flex-col", className)}>
      <header className="flex min-h-[3.125rem] items-center justify-between gap-3 pt-2 pr-3 pb-1 pl-4">
        <div className="flex min-w-0 items-center gap-1.5">
          <h2 id={id} className="truncate text-[14px] font-semibold">
            {title}
          </h2>
          {info}
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}

/* -------------------------------------------------------------------- forms */

export function Field({
  label,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: (props: {
    id: string;
    "aria-invalid": boolean | undefined;
    "aria-describedby": string | undefined;
  }) => ReactNode;
}) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="mb-1 block text-[13px] font-medium text-fg-2">
        {label}
      </label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": note ? `${id}-note` : undefined,
      })}
      {note && (
        <p
          id={`${id}-note`}
          className={cn("mt-1 flex items-start gap-1 text-[12px]", error ? "text-fg" : "text-fg-3")}
        >
          {error && <CircleAlert size={13} className="mt-[2px] shrink-0 text-accent-text" aria-hidden />}
          <span>{note}</span>
        </p>
      )}
    </div>
  );
}

/** A switch, for a setting that is on or off rather than one of several. */
export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="inline-flex h-9 items-center gap-2.5 rounded-lg px-1 text-[14px] hover:text-fg"
    >
      <span
        className={cn(
          "relative inline-block h-5 w-9 shrink-0 rounded-full transition-colors",
          checked ? "bg-accent" : "bg-track",
        )}
        aria-hidden
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 size-4 rounded-full bg-[#ffffff] shadow transition-transform",
            checked && "translate-x-4",
          )}
        />
      </span>
      <span className="text-fg-2">{label}</span>
    </button>
  );
}

/** A pill that can be switched on and off. */
export function TogglePill({
  on,
  children,
  onClick,
  className,
}: {
  on: boolean;
  children: ReactNode;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[13px] transition-colors pointer-coarse:h-9",
        on
          ? "border-accent bg-accent-soft text-fg"
          : "border-line-strong text-fg-2 hover:bg-raised hover:text-fg",
        className,
      )}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------- small pieces */

/** Direction is an arrow and a word, never a colour. */
export function SideLabel({ side, className }: { side: Side; className?: string }) {
  const Arrow = side === "long" ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("inline-flex items-baseline gap-1 text-fg-2", className)}>
      <Arrow size={14} strokeWidth={2} className="self-center" aria-hidden />
      <span>{side === "long" ? "Long" : "Short"}</span>
    </span>
  );
}

export function GradeBadge({ letter, className }: { letter: Letter; className?: string }) {
  return (
    <span className={cn("grade", className)} data-grade={letter}>
      {letter}
    </span>
  );
}

const TAGS = {
  neutral: "border-line-strong text-fg-2",
  accent: "border-accent bg-accent-soft text-fg",
  muted: "border-transparent bg-raised text-fg-3",
  quiet: "border-line text-fg-3",
};

/** A small label: an account's type, its challenge phase, or how it ended. */
export function Tag({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: keyof typeof TAGS;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-5 max-w-full shrink-0 items-center gap-1 truncate rounded-full border px-2 text-[11px] leading-none font-medium whitespace-nowrap",
        TAGS[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export const toneOf = (v: number) => (v > 0 ? "text-profit" : v < 0 ? "text-loss" : "text-fg-2");

/** A breakeven result is neither, so it stays neutral. */
export const toneFor = (o: Outcome) => (o === "win" ? "text-profit" : o === "loss" ? "text-loss" : "text-fg-2");

/** The text face has no infinity sign in its subset, so it is drawn to match. */
export function InfinityGlyph() {
  return (
    <svg viewBox="0 0 36 20" className="inline-block h-[0.6em] w-auto align-baseline" aria-hidden>
      <path
        d="M18 10C14.6 4.8 11.7 2.6 8.8 2.6a7.4 7.4 0 0 0 0 14.8c2.9 0 5.8-2.2 9.2-7.4 3.4-5.2 6.3-7.4 9.2-7.4a7.4 7.4 0 0 1 0 14.8c-2.9 0-5.8-2.2-9.2-7.4Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.4"
      />
    </svg>
  );
}
