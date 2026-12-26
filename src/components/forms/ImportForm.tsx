import { Download, FileUp } from "lucide-react";
import { useMemo, useState, type DragEvent } from "react";
import { accountOption } from "../../lib/account";
import { download, readTrades, TEMPLATE_CSV } from "../../lib/csv";
import { count } from "../../lib/format";
import { actions, workspaceOf, useStore } from "../../lib/store";
import { useView } from "../../lib/view";
import { cn } from "../../utils/cn";
import { Button, Field } from "../ui";

const LISTED = 6;

export function ImportForm({ onDone }: { onDone: () => void }) {
  const { selected } = useView();
  const { accounts, trades } = useStore(workspaceOf);
  const [accountId, setAccountId] = useState(selected[0]?.id ?? "");
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [over, setOver] = useState(false);
  const [imported, setImported] = useState<number | null>(null);

  const account = accounts.find((a) => a.id === accountId);
  const result = useMemo(
    () => (file && account && imported === null ? readTrades(file.text, account, trades) : null),
    [file, account, trades, imported],
  );

  const read = async (f: File | undefined) => {
    if (f) setFile({ name: f.name, text: await f.text() });
  };
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    void read(e.dataTransfer.files[0]);
  };

  if (imported !== null) {
    return (
      <div className="grid justify-items-start gap-3">
        <p className="text-[15px] font-semibold">{count(imported, "trade")} imported</p>
        <p className="text-fg-2">Your dashboard already includes them.</p>
        <Button variant="primary" onClick={onDone}>
          Done
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <Field label="Import into">
        {(p) => (
          <select {...p} className="field" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {accountOption(a)}
              </option>
            ))}
          </select>
        )}
      </Field>

      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
        className={cn(
          "grid cursor-pointer justify-items-center gap-2 rounded-card border border-dashed border-line-strong px-4 py-8 text-center transition-colors focus-within:border-accent hover:bg-raised",
          over && "border-accent bg-accent-soft",
        )}
      >
        <FileUp size={22} strokeWidth={1.6} className="text-fg-3" aria-hidden />
        <span className="font-medium">{file ? file.name : "Choose a CSV file or drop it here"}</span>
        <span className="text-[13px] text-fg-2">
          {file ? "Choose another file to replace it" : "One row per closed trade, dates as 2026-03-14 09:45"}
        </span>
        <input
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={(e) => {
            void read(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>

      <Button
        variant="ghost"
        className="justify-self-start px-2"
        onClick={() => download("fillbook-template.csv", TEMPLATE_CSV)}
      >
        <Download size={15} aria-hidden />
        Download a template
      </Button>

      {result && (
        <div className="grid gap-3 border-t border-line pt-4" aria-live="polite">
          {result.fatal ? (
            <p>{result.fatal}</p>
          ) : (
            <>
              <p>
                <span className="font-semibold">{count(result.trades.length, "trade")} ready to import.</span>{" "}
                {result.duplicates > 0 && (
                  <span className="text-fg-2">
                    {count(result.duplicates, "row")} already in this account, so {result.duplicates === 1 ? "it" : "they"}{" "}
                    will be skipped.
                  </span>
                )}
              </p>
              {result.problems.length > 0 && (
                <div className="rounded-lg bg-sunken px-3.5 py-3 text-[13px]">
                  <p className="font-medium">{count(result.problems.length, "row")} cannot be read</p>
                  <ul className="mt-1.5 grid gap-1 text-fg-2">
                    {result.problems.slice(0, LISTED).map((p) => (
                      <li key={p.row}>
                        Row {p.row}: {p.reason}
                      </li>
                    ))}
                    {result.problems.length > LISTED && <li>and {result.problems.length - LISTED} more</li>}
                  </ul>
                </div>
              )}
              <Button
                variant="primary"
                className="justify-self-start"
                disabled={!result.trades.length}
                onClick={() => {
                  setImported(result.trades.length);
                  actions.importTrades(result.trades);
                }}
              >
                Import {count(result.trades.length, "trade")}
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
