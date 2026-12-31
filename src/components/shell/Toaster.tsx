import { X } from "lucide-react";
import { dismissToast, useToast } from "../../lib/toast";
import { cn } from "../../utils/cn";

/**
 * The one-at-a-time message from `lib/toast`. It sits above the sheet and the
 * tab bar, and it is a polite live region so a screen reader hears it without
 * being interrupted.
 */
export function Toaster() {
  const notice = useToast();
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="no-print pointer-events-none fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-[60] flex justify-center px-4 @min-[44rem]/app:bottom-6"
    >
      {notice && (
        <div
          key={notice.id}
          role="status"
          className={cn(
            "toast-in pointer-events-auto flex items-center gap-2.5 rounded-full border px-4 py-2 text-[13px] shadow-lg backdrop-blur-sm",
            notice.tone === "problem"
              ? "border-line-strong bg-raised text-fg"
              : "border-line-strong bg-raised text-fg",
          )}
        >
          <span
            aria-hidden
            className={cn("size-1.5 shrink-0 rounded-full", notice.tone === "problem" ? "bg-loss" : "bg-profit")}
          />
          <span className="max-w-[min(28rem,70vw)] text-pretty">{notice.text}</span>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss"
            className="-mr-1 rounded-full p-1 text-fg-3 hover:text-fg"
          >
            <X size={13} aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
