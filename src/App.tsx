import { useEffect, useLayoutEffect } from "react";
import { DialogProvider } from "./components/forms/dialogs";
import { Sidebar, TabBar } from "./components/shell/Sidebar";
import { navigate } from "./lib/router";
import { SAMPLE_VIEW } from "./lib/sample";
import { useView, ViewProvider } from "./lib/view";
import { DashboardPage } from "./pages/DashboardPage";
import { JournalPage } from "./pages/JournalPage";
import { LogPage } from "./pages/LogPage";
import { NotebookPage } from "./pages/NotebookPage";
import { PlaybookPage } from "./pages/PlaybookPage";
import { ProgressPage } from "./pages/ProgressPage";
import { ReadingListPage } from "./pages/ReadingListPage";
import { ReportsPage } from "./pages/ReportsPage";
import { ReviewPage } from "./pages/ReviewPage";
import { SettingsPage } from "./pages/SettingsPage";
import { ToolsPage } from "./pages/ToolsPage";
import { TradePage } from "./pages/TradePage";

const PAGES: Record<string, { title: string; Page: () => React.ReactNode }> = {
  "/dashboard": { title: "Dashboard", Page: DashboardPage },
  "/journal": { title: "Daily journal", Page: JournalPage },
  "/log": { title: "Trade log", Page: LogPage },
  "/reports": { title: "Reports", Page: ReportsPage },
  "/playbook": { title: "Playbook", Page: PlaybookPage },
  "/progress": { title: "Progress tracker", Page: ProgressPage },
  "/review/winning-trades": { title: "Winning trades", Page: () => <ReviewPage mode="winning-trades" /> },
  "/review/winning-entries": { title: "Winning entries", Page: () => <ReviewPage mode="winning-entries" /> },
  "/review/losing-trades": { title: "Losing trades", Page: () => <ReviewPage mode="losing-trades" /> },
  "/review/losing-entries": { title: "Losing entries", Page: () => <ReviewPage mode="losing-entries" /> },
  "/notebook": { title: "Notebook", Page: NotebookPage },
  "/reading-list": { title: "Reading list", Page: ReadingListPage },
  "/tools": { title: "Tools", Page: ToolsPage },
  "/settings": { title: "Settings", Page: SettingsPage },
};

function Shell() {
  const { path, prefs, workspaceId, workspace } = useView();
  const tradeId = path.match(/^\/trade\/([^/]+)$/)?.[1];
  const page = PAGES[path];

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = prefs.theme;
    root.dataset.density = prefs.density;
    root.dataset.radius = prefs.radius;
    // No chosen accent follows the theme: bronze on paper, violet elsewhere.
    root.dataset.accent = prefs.accent ?? (prefs.theme === "light" ? "bronze" : "violet");
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", getComputedStyle(root).getPropertyValue("--bg").trim());
  }, [prefs.theme, prefs.density, prefs.radius, prefs.accent]);

  useEffect(() => {
    document.title = `${page?.title ?? "Trade"} · Aluuu's Journal`;
  }, [page]);

  // An unknown address goes to the dashboard rather than to a dead end.
  const lost = !page && !tradeId;
  useEffect(() => {
    if (lost)
      navigate(workspaceId === "sample" && workspace.loaded ? SAMPLE_VIEW : "/dashboard", { replace: true });
  }, [lost, workspaceId, workspace.loaded]);

  return (
    <div className="app-shell @container/app min-h-dvh w-full bg-bg">
      <button
        type="button"
        onClick={() => document.getElementById("main")?.focus()}
        className="no-print fixed top-2 left-2 z-50 -translate-y-16 rounded-lg bg-accent px-3 py-2 text-[13px] font-medium text-on-accent focus-visible:translate-y-0"
      >
        Skip to content
      </button>
      <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)] @min-[44rem]/app:grid-cols-[15.5rem_minmax(0,1fr)] print:block">
        <Sidebar />
        <main id="main" tabIndex={-1} className="@container/main min-w-0 border-l border-line outline-none @max-[43.99rem]/app:border-l-0">
          {tradeId ? <TradePage key={tradeId} id={tradeId} /> : page && <page.Page />}
        </main>
      </div>
      <TabBar />
    </div>
  );
}

export default function App() {
  return (
    <ViewProvider>
      <DialogProvider>
        <Shell />
      </DialogProvider>
    </ViewProvider>
  );
}
