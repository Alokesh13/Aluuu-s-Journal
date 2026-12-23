import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { useStore, workspaceOf } from "../../lib/store";
import type { Account, DayKey, Trade } from "../../lib/types";
import { Sheet } from "../ui";
import { AccountForm, NeedsAccount } from "./AccountForm";
import { ImportForm } from "./ImportForm";
import { TradeForm } from "./TradeForm";

type Request =
  | { kind: "trade"; trade?: Trade; day?: DayKey }
  | { kind: "account"; account?: Account }
  | { kind: "import" };

interface Dialogs {
  openTrade(init?: { trade?: Trade; day?: DayKey }): void;
  openAccount(account?: Account): void;
  openImport(): void;
}

const DialogContext = createContext<Dialogs | null>(null);

export function useDialogs(): Dialogs {
  const value = useContext(DialogContext);
  if (!value) throw new Error("useDialogs must be used inside DialogProvider");
  return value;
}

export function DialogProvider({ children }: { children: ReactNode }) {
  const hasAccount = useStore(workspaceOf).accounts.length > 0;
  const [open, setOpen] = useState(false);
  const [request, setRequest] = useState<Request | null>(null);
  // A new key per opening gives each form a clean start.
  const opening = useRef(0);

  const show = useCallback((next: Request) => {
    opening.current++;
    setRequest(next);
    setOpen(true);
  }, []);
  const close = useCallback(() => setOpen(false), []);

  const value = useMemo<Dialogs>(
    () => ({
      openTrade: (init = {}) => show({ kind: "trade", ...init }),
      openAccount: (account) => show({ kind: "account", account }),
      openImport: () => show({ kind: "import" }),
    }),
    [show],
  );

  const title =
    request?.kind === "trade" ? (
      request.trade ? "Edit trade" : "Add trade"
    ) : request?.kind === "account" ? (
      request.account ? "Edit account" : "Add account"
    ) : request?.kind === "import" ? (
      "Import trades from CSV"
    ) : (
      ""
    );

  return (
    <DialogContext.Provider value={value}>
      {children}
      <Sheet
        guard
        full={request?.kind === "trade" && hasAccount}
        open={open}
        onClose={close}
        title={title}
      >
        {request?.kind === "trade" && (
          <NeedsAccount>
            <TradeForm
              key={opening.current}
              trade={request.trade}
              day={request.day}
              onDone={close}
            />
          </NeedsAccount>
        )}
        {request?.kind === "account" && (
          <AccountForm key={opening.current} account={request.account} onDone={close} />
        )}
        {request?.kind === "import" && (
          <NeedsAccount>
            <ImportForm key={opening.current} onDone={close} />
          </NeedsAccount>
        )}
      </Sheet>
    </DialogContext.Provider>
  );
}
