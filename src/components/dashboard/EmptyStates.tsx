import { Plus, Upload } from "lucide-react";
import type { ReactNode } from "react";
import { CLEAR_FILTERS } from "../../lib/filters";
import { count } from "../../lib/format";
import { navigate } from "../../lib/router";
import { actions } from "../../lib/store";
import { useView } from "../../lib/view";
import { AccountForm } from "../forms/AccountForm";
import { useDialogs } from "../forms/dialogs";
import { Button } from "../ui";

const PATTERN = [1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 1, 1];

/** The last-twelve-trades strip, waiting to be filled in. */
function GhostTicks() {
  return (
    <svg viewBox="0 0 140 40" className="h-10 w-35" aria-hidden>
      <rect y="19.5" width="140" height="1" fill="var(--line-strong)" />
      {PATTERN.map((up, i) => (
        <rect
          key={i}
          x={i * 12 + 0.5}
          y={up ? 2.5 : 22.5}
          width="7"
          height="15"
          rx="1.5"
          fill="none"
          stroke="var(--line-strong)"
          strokeDasharray="2.5 2.5"
        />
      ))}
    </svg>
  );
}

function Empty({ title, text, children }: { title: string; text: ReactNode; children: ReactNode }) {
  return (
    <section className="card grid min-h-[24rem] place-items-center px-5 py-12">
      <div className="w-full max-w-sm">
        <GhostTicks />
        <h2 className="mt-5 text-[19px] font-semibold tracking-[-0.01em] text-balance">{title}</h2>
        <p className="mt-1.5 text-pretty text-fg-2">{text}</p>
        <div className="mt-5">{children}</div>
      </div>
    </section>
  );
}

/** Nothing recorded yet: either create an account or start from demo trades. */
export function FirstAccount() {
  const { workspace } = useView();
  const { openImport, openTrade } = useDialogs();
  return (
    <Empty
      title={workspace.trades.length ? "Create your first account" : "This journal is empty"}
      text={
        workspace.trades.length
          ? "Balances and drawdown are measured from its starting balance. You can add more accounts later."
          : "Add your first trade, import a CSV, or start from a year of demo trades to see how everything works."
      }
    >
      {workspace.trades.length ? (
        <AccountForm onDone={() => {}} />
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => openTrade()}>
            <Plus size={15} aria-hidden />
            Add trade
          </Button>
          <Button onClick={openImport}>
            <Upload size={15} aria-hidden />
            Import CSV
          </Button>
        </div>
      )}
      {!workspace.trades.length && (
        <p className="mt-5 text-[13px] text-fg-2">
          <button
            type="button"
            onClick={() => {
              actions.seedSample();
              navigate("/dashboard");
            }}
            className="font-medium text-accent-text hover:underline"
          >
            Use demo trades
          </button>{" "}
          to look around first.
        </p>
      )}
    </Empty>
  );
}

export function NoTrades() {
  const { openTrade, openImport } = useDialogs();
  const { closed, workspace } = useView();
  const running = workspace.trades.length - closed.length;
  return (
    <Empty
      title={running > 0 ? "Nothing has closed yet" : "No trades yet"}
      text={
        running > 0
          ? `${count(running, "position")} still open. This page fills in as soon as one closes.`
          : "Add your first trade or import a CSV. Every figure on this page is worked out from them."
      }
    >
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => openTrade()}>
          <Plus size={15} aria-hidden />
          Add trade
        </Button>
        <Button onClick={openImport}>
          <Upload size={15} aria-hidden />
          Import CSV
        </Button>
      </div>
    </Empty>
  );
}

export function NothingMatches() {
  const { closed, setParams } = useView();
  return (
    <Empty
      title="No trades match these filters"
      text={`${count(closed.length, "trade")} in this journal, all outside the current filters.`}
    >
      <Button variant="primary" onClick={() => setParams(CLEAR_FILTERS)}>
        Clear filters
      </Button>
    </Empty>
  );
}

/** Which empty state a page should show, if any. */
export function useEmptyState(): ReactNode | null {
  const { workspace, closed, trades } = useView();
  if (!workspace.accounts.length) return <FirstAccount />;
  if (!closed.length) return <NoTrades />;
  if (!trades.length) return <NothingMatches />;
  return null;
}
