import { useEffect, type ReactNode } from "react";
import { DialogProvider } from "./components/forms/dialogs";
import { LandingPage } from "./landing/LandingPage";
import { AuthPage } from "./pages/AuthPage";
import { ForgotPasswordPage, ResetPasswordPage } from "./pages/PasswordPages";
import { useAuthState } from "./lib/auth";
import { useAppTheme } from "./lib/theme";
import { Sidebar, TabBar } from "./components/shell/Sidebar";
import { Toaster } from "./components/shell/Toaster";
import { navigate } from "./lib/router";
import { useView, ViewProvider } from "./lib/view";
import { DashboardPage } from "./pages/DashboardPage";
import { DataPage } from "./pages/DataPage";
import { JournalPage } from "./pages/JournalPage";
import { LibraryPage } from "./pages/LibraryPage";
import { LogPage } from "./pages/LogPage";
import { PlaybookPage } from "./pages/PlaybookPage";
import { ProgressPage } from "./pages/ProgressPage";
import { ReportsPage } from "./pages/ReportsPage";
import { ReviewPage } from "./pages/ReviewPage";
import { SettingsPage } from "./pages/SettingsPage";
import { ToolsPage } from "./pages/ToolsPage";
import { TradePage } from "./pages/TradePage";

interface Entry {
  title: string;
  render: () => ReactNode;
}

const PAGES: Record<string, Entry> = {
  "/dashboard": { title: "Dashboard", render: () => <DashboardPage /> },
  "/journal": { title: "Daily journal", render: () => <JournalPage /> },
  "/log": { title: "Trade log", render: () => <LogPage /> },
  "/reports": { title: "Reports", render: () => <ReportsPage /> },
  "/playbook": { title: "Playbook", render: () => <PlaybookPage /> },
  "/progress": { title: "Progress tracker", render: () => <ProgressPage /> },
  "/settings": { title: "Settings", render: () => <SettingsPage /> },
  "/tools": { title: "Tools", render: () => <ToolsPage /> },
};

const REVIEW_KINDS = ["winning-trades", "winning-entries", "losing-trades", "losing-entries"] as const;
const REVIEW_TITLES: Record<string, string> = {
  "winning-trades": "Winning trades",
  "winning-entries": "Winning entries",
  "losing-trades": "Losing trades",
  "losing-entries": "Losing entries",
};
const LIBRARY_KINDS = ["notebook", "reading-list"] as const;
const DATA_KINDS = ["download", "upload"] as const;

function resolve(path: string): Entry | null {
  if (PAGES[path]) return PAGES[path];
  const [, family, kind] = path.split("/");
  if (family === "review" && (REVIEW_KINDS as readonly string[]).includes(kind))
    return { title: REVIEW_TITLES[kind], render: () => <ReviewPage key={kind} kind={kind as (typeof REVIEW_KINDS)[number]} /> };
  if (family === "library" && (LIBRARY_KINDS as readonly string[]).includes(kind))
    return {
      title: kind === "notebook" ? "Notebook" : "Reading list",
      render: () => <LibraryPage key={kind} kind={kind as (typeof LIBRARY_KINDS)[number]} />,
    };
  if (family === "data" && (DATA_KINDS as readonly string[]).includes(kind))
    return {
      title: kind === "download" ? "Download data" : "Upload data",
      render: () => <DataPage key={kind} kind={kind as (typeof DATA_KINDS)[number]} />,
    };
  return null;
}

function Shell() {
  const { path } = useView();
  const tradeId = path.match(/^\/trade\/([^/]+)$/)?.[1];
  const entry = tradeId ? null : resolve(path);

  useAppTheme();

  useEffect(() => {
    document.title = `${entry?.title ?? "Trade"} · Aluuu's Journal`;
  }, [entry]);

  // An unknown address goes to the dashboard rather than to a dead end.
  const lost = !entry && !tradeId;
  useEffect(() => {
    if (lost) navigate("/dashboard", { replace: true });
  }, [lost]);

  return (
    <div className="@container/app">
      <button
        type="button"
        onClick={() => document.getElementById("main")?.focus()}
        className="no-print fixed top-2 left-2 z-50 -translate-y-16 rounded-lg bg-accent px-3 py-2 text-[13px] font-medium text-on-accent focus-visible:translate-y-0"
      >
        Skip to content
      </button>
      <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)] @min-[44rem]/app:grid-cols-[3.75rem_minmax(0,1fr)] @min-[66rem]/app:grid-cols-[14rem_minmax(0,1fr)] print:block">
        <Sidebar />
        <main id="main" tabIndex={-1} className="@container/main min-w-0 outline-none">
          {/* Keyed so each screen fades in on arrival instead of swapping abruptly. */}
          <div key={path} className="page-in">
            {tradeId ? <TradePage key={tradeId} id={tradeId} /> : entry?.render()}
          </div>
        </main>
      </div>
      <TabBar />
      <Toaster />
    </div>
  );
}

/** The marketing site is public. Everything else needs an account. */
const PUBLIC_PATHS = new Set(["/", "/home"]);
const AUTH_PATHS = new Set(["/login", "/signup", "/forgot"]);
/** Reachable signed out, and it decides for itself whether a link has arrived. */
const RESET_PATH = "/reset-password";

/** Shown for the moment it takes to check a stored cloud session. */
function Booting() {
  return (
    <div className="grid min-h-dvh place-items-center bg-bg text-fg-2">
      <p role="status" className="flex items-center gap-2 text-[13px]">
        <span className="size-1.5 animate-pulse rounded-full bg-accent" aria-hidden />
        Checking your session…
      </p>
    </div>
  );
}

function Root() {
  const { path } = useView();
  const { user, ready } = useAuthState();

  useEffect(() => {
    if (!ready) return;
    // Signed in? The sign-in pages have nothing left to say.
    if (user && AUTH_PATHS.has(path)) {
      navigate("/dashboard", { replace: true });
      return;
    }
    // Signed out? Remember where they wanted to go, then ask them to sign in.
    if (!user && !PUBLIC_PATHS.has(path) && !AUTH_PATHS.has(path) && path !== RESET_PATH) {
      navigate(`/login?next=${encodeURIComponent(path)}`, { replace: true });
    }
  }, [path, user, ready]);

  if (path === RESET_PATH) return <ResetPasswordPage />;
  if (AUTH_PATHS.has(path)) {
    if (path === "/forgot") return <ForgotPasswordPage />;
    if (user) return null;
    return <AuthPage mode={path === "/signup" ? "signup" : "login"} />;
  }
  if (PUBLIC_PATHS.has(path)) return <LandingPage />;
  // Until the stored session is checked, show nothing rather than flashing a
  // journal that is about to be replaced by the sign-in screen.
  if (!ready) return <Booting />;
  if (!user) return null;
  return <Shell />;
}

export default function App() {
  return (
    <ViewProvider>
      <DialogProvider>
        <Root />
      </DialogProvider>
    </ViewProvider>
  );
}
