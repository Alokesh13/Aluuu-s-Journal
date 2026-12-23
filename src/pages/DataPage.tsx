import { Download, FileUp } from "lucide-react";
import { useRef, useState } from "react";
import { NeedsAccount } from "../components/forms/AccountForm";
import { ImportForm } from "../components/forms/ImportForm";
import { HeaderBar } from "../components/shell/HeaderBar";
import { Button, ConfirmButton, Panel } from "../components/ui";
import { download, writeTrades } from "../lib/csv";
import { count } from "../lib/format";
import { actions } from "../lib/store";
import { useView } from "../lib/view";

type Kind = "download" | "upload";

function journalCsv(entries: { day: string; bias: string; emotion: string; discipline: number; analysis: string; lessons: string }[]) {
  const head = "date,bias,emotion,discipline,analysis,lessons";
  const cell = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [head, ...entries.map((e) => [e.day, e.bias, e.emotion, e.discipline, e.analysis, e.lessons].map(cell).join(","))].join("\n");
}

function DownloadPage() {
  const { workspace, closed } = useView();
  const entries = Object.values(workspace.journal).sort((a, b) => (a.day < b.day ? -1 : 1));
  const backup = () =>
    JSON.stringify(
      { app: "Aluuu's Journal", version: 1, exportedAt: new Date().toISOString(), ...workspace },
      null,
      2,
    );
  return (
    <>
      <HeaderBar title="Download data" />
      <div className="grid max-w-3xl gap-3 px-4 pt-3 pb-6 @min-[60rem]/main:px-6">
        <Panel title="Take your journal with you">
          <div className="grid gap-4 px-4 pb-4">
            <p className="text-pretty text-fg-2">
              Everything lives in this browser. Download a copy before clearing it, moving to another device, or just
              to keep a backup you trust.
            </p>
            <ul className="grid gap-3">
              {[
                {
                  title: "Everything",
                  detail: `${count(workspace.accounts.length, "account")}, ${count(workspace.trades.length, "trade")}, ${count(entries.length, "journal entry", "journal entries")}, ${count(workspace.readingList.length, "item", "items")}. Restorable from Upload data.`,
                  label: "Back up as JSON",
                  name: "aluuus-journal-backup.json",
                  run: () => backup(),
                  type: "application/json",
                },
                {
                  title: "Closed and open trades",
                  detail: `${count(workspace.trades.length, "trade")} as CSV, with prices, mistakes and feelings.`,
                  label: "Download trades CSV",
                  name: "aluuus-trades.csv",
                  run: () => writeTrades(workspace.trades),
                  type: "text/csv",
                },
                {
                  title: "Journal entries",
                  detail: `${count(entries.length, "entry", "entries")} as CSV, with bias, emotion, discipline, analysis and lessons.`,
                  label: "Download journal CSV",
                  name: "aluuus-journal.csv",
                  run: () => journalCsv(entries),
                  type: "text/csv",
                },
              ].map((item) => (
                <li
                  key={item.title}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border border-line px-4 py-3"
                >
                  <span className="min-w-52 flex-1">
                    <span className="block font-medium">{item.title}</span>
                    <span className="block text-[13px] text-fg-2">{item.detail}</span>
                  </span>
                  <Button
                    onClick={() => {
                      const text = item.run();
                      download(item.name, text);
                    }}
                  >
                    <Download size={15} aria-hidden />
                    {item.label}
                  </Button>
                </li>
              ))}
            </ul>
            <p className="text-[13px] text-fg-3">
              {count(closed.length, "closed trade")} currently in view on the dashboard; these files cover everything in
              the journal, whatever the filters say.
            </p>
          </div>
        </Panel>
      </div>
    </>
  );
}

function UploadPage() {
  const { workspace } = useView();
  const [message, setMessage] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const restore = async (file: File | undefined) => {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || !Array.isArray(data.trades)) throw new Error("not a backup");
      actions.restore(data);
      setMessage(`Restored ${count(data.trades.length, "trade")}. Anything already here was replaced.`);
    } catch {
      setMessage("That file is not a backup from this journal.");
    }
  };

  return (
    <>
      <HeaderBar title="Upload data" />
      <div className="grid max-w-3xl gap-3 px-4 pt-3 pb-6 @min-[60rem]/main:px-6">
        <Panel title="Import trades">
          <div className="px-4 pb-4">
            <NeedsAccount>
              <ImportForm onDone={() => setMessage(null)} />
            </NeedsAccount>
          </div>
        </Panel>
        <Panel title="Restore a backup">
          <div className="grid gap-3 px-4 pb-4">
            <p className="text-pretty text-fg-2">
              A JSON backup from Download data brings back accounts, trades, journal entries and the reading list. It
              replaces what is in this browser now.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={input}
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={(e) => {
                  void restore(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <Button onClick={() => input.current?.click()}>
                <FileUp size={15} aria-hidden />
                Choose a backup file
              </Button>
              {workspace.trades.length > 0 && (
                <ConfirmButton
                  label="Start a fresh journal"
                  sure="Replace everything"
                  variant="ghost"
                  onConfirm={() => {
                    actions.clearWorkspace();
                    setMessage("This journal is empty now.");
                  }}
                />
              )}
            </div>
            <p role="status" className="text-[13px] text-fg-2">
              {message}
            </p>
          </div>
        </Panel>
      </div>
    </>
  );
}

export function DataPage({ kind }: { kind: Kind }) {
  return kind === "download" ? <DownloadPage /> : <UploadPage />;
}
