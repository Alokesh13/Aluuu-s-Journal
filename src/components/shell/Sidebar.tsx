import {
  ArrowDownRight,
  ArrowUpRight,
  BookMarked,
  BookOpen,
  ChartColumn,
  Coffee,
  Download,
  Ellipsis,
  FlaskConical,
  FileDown,
  FileUp,
  LayoutDashboard,
  Library,
  Milestone,
  Moon,
  NotebookPen,
  Plus,
  ScrollText,
  Settings,
  Sun,
  Upload,
} from "lucide-react";
import { useState, type ComponentType, type ReactNode } from "react";
import { actions, useStore } from "../../lib/store";
import type { Theme } from "../../lib/types";
import { useView } from "../../lib/view";
import { cn } from "../../utils/cn";
import { useDialogs } from "../forms/dialogs";
import { buttonClass, Link, PopoverPanel, Segmented } from "../ui";

type Icon = ComponentType<{ size?: number | string; strokeWidth?: number; className?: string }>;
type Item = { path: string; label: string; icon: Icon };

const MAIN: Item[] = [
  { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { path: "/journal", label: "Daily journal", icon: NotebookPen },
  { path: "/log", label: "Trade log", icon: ScrollText },
  { path: "/reports", label: "Reports", icon: ChartColumn },
  { path: "/playbook", label: "Playbook", icon: BookMarked },
  { path: "/progress", label: "Progress tracker", icon: Milestone },
  { path: "/tools", label: "Tools", icon: FlaskConical },
];

const REVIEW: Item[] = [
  { path: "/review/winning-trades", label: "Winning trades", icon: ArrowUpRight },
  { path: "/review/winning-entries", label: "Winning entries", icon: FileUp },
  { path: "/review/losing-trades", label: "Losing trades", icon: ArrowDownRight },
  { path: "/review/losing-entries", label: "Losing entries", icon: FileDown },
];

const LIBRARY: Item[] = [
  { path: "/library/notebook", label: "Notebook", icon: BookOpen },
  { path: "/library/reading-list", label: "Reading list", icon: Library },
];

const UTILITY: Item[] = [
  { path: "/data/download", label: "Download data", icon: Download },
  { path: "/data/upload", label: "Upload data", icon: Upload },
  { path: "/settings", label: "Settings", icon: Settings },
];

/** Everything a narrow screen can reach through the More menu. */
export const ALL_ITEMS: Item[] = [...MAIN, ...REVIEW, ...LIBRARY, ...UTILITY];

export const THEME_OPTIONS: { value: Theme; label: ReactNode; name: string }[] = [
  { value: "dark", label: <Moon size={15} aria-hidden />, name: "Dark theme" },
  { value: "light", label: <Sun size={15} aria-hidden />, name: "Light theme" },
  { value: "warm", label: <Coffee size={15} aria-hidden />, name: "Warm theme" },
];

function ThemeSwitch() {
  const theme = useStore((s) => s.prefs.theme);
  return (
    <Segmented
      label="Theme"
      value={theme}
      options={THEME_OPTIONS}
      onChange={(next) => actions.setPrefs({ theme: next })}
      stretch
    />
  );
}

/** Two winners above the line and a loser below it: the Net P&L card's ticks. */
function Mark() {
  return (
    <svg viewBox="0 0 22 22" className="size-[22px] shrink-0" aria-hidden>
      <g fill="var(--accent)">
        <rect x="2" y="12.6" width="4" height="7.4" rx="1.1" />
        <rect x="9" y="2" width="4" height="7.4" rx="1.1" />
        <rect x="16" y="2" width="4" height="7.4" rx="1.1" />
      </g>
      <rect y="10.5" width="22" height="1" fill="var(--fg-3)" />
    </svg>
  );
}

function NavLink({ item }: { item: Item }) {
  const { path, href } = useView();
  const Icon = item.icon;
  const active = path === item.path || (item.path !== "/dashboard" && path.startsWith(`${item.path}/`));
  return (
    <Link
      to={href(item.path)}
      title={item.label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[14px] text-fg-2 transition-[color,background-color,scale] duration-150 hover:bg-raised hover:text-fg active:scale-[0.98]",
        active && "bg-raised font-medium text-fg",
      )}
    >
      <Icon size={17} strokeWidth={1.8} className={cn("shrink-0", active && "text-accent-text")} aria-hidden />
      <span className="sr-only @min-[66rem]/app:not-sr-only">{item.label}</span>
    </Link>
  );
}

function Group({ label, items }: { label: string; items: Item[] }) {
  return (
    <>
      <p className="px-2.5 pt-3.5 pb-1 text-[12px] text-fg-3 @max-[66rem]/app:sr-only">{label}</p>
      <div className="grid gap-0.5">
        {items.map((item) => (
          <NavLink key={item.path} item={item} />
        ))}
      </div>
    </>
  );
}

export function Sidebar() {
  const { openTrade } = useDialogs();
  const { workspace } = useView();
  const hasAccount = workspace.accounts.length > 0;
  return (
    <aside className="no-print sticky top-0 hidden h-dvh flex-col gap-3 overflow-y-auto overscroll-contain border-r border-line px-2.5 pt-3.5 pb-3 @min-[44rem]/app:flex @min-[66rem]/app:px-3">
      <Link
        to="/dashboard"
        aria-label="Aluuu's Journal dashboard"
        className="flex items-center gap-2.5 rounded-lg px-1.5 py-1"
      >
        <Mark />
        <span className="hidden min-w-0 @min-[66rem]/app:block">
          <span className="block truncate text-[15px] leading-tight font-[650] tracking-[-0.01em]">
            Aluuu&rsquo;s Journal
          </span>
          <span className="block text-[11px] text-fg-3">Trades, stats and notes</span>
        </span>
      </Link>

      <button
        type="button"
        onClick={() => openTrade()}
        disabled={!hasAccount}
        title={hasAccount ? undefined : "Create an account first"}
        className={buttonClass("primary", "w-full")}
      >
        <Plus size={16} strokeWidth={2.2} aria-hidden />
        <span className="sr-only @min-[66rem]/app:not-sr-only">Add trade</span>
      </button>

      <nav aria-label="Main" className="grid gap-0.5">
        {MAIN.map((item) => (
          <NavLink key={item.path} item={item} />
        ))}
        <Group label="Review" items={REVIEW} />
        <Group label="Library" items={LIBRARY} />
      </nav>

      <div className="mt-auto grid gap-0.5 pt-4">
        <div className="mb-1 border-t border-line pt-2">
          {UTILITY.map((item) => (
            <NavLink key={item.path} item={item} />
          ))}
        </div>
        <div className="hidden @min-[66rem]/app:block">
          <ThemeSwitch />
        </div>
      </div>
    </aside>
  );
}

/** Bottom navigation for narrow containers, where the sidebar has no room. */
export function TabBar() {
  const { path, href, workspace } = useView();
  const hasAccount = workspace.accounts.length > 0;
  const { openTrade } = useDialogs();
  const [open, setOpen] = useState(false);
  const items = [MAIN[0], MAIN[2], MAIN[3]];
  const more = ALL_ITEMS.filter((i) => !items.some((m) => m.path === i.path));
  const tab = (active: boolean) =>
    cn(
      "flex h-14 w-full flex-col items-center justify-center gap-1 text-[11px] font-medium text-fg-3 transition-[scale,color] duration-150 active:scale-95",
      active && "text-fg",
    );
  const link = (item: Item) => {
    const Icon = item.icon;
    const active = path === item.path || (item.path !== "/dashboard" && path.startsWith(`${item.path}/`));
    return (
      <Link to={href(item.path)} aria-current={active ? "page" : undefined} className={tab(active)}>
        <Icon size={19} strokeWidth={1.8} className={active ? "text-accent-text" : undefined} aria-hidden />
        {item.label}
      </Link>
    );
  };
  return (
    <nav
      aria-label="Main"
      className="no-print sticky bottom-0 z-30 border-t border-line-strong bg-bg pb-[env(safe-area-inset-bottom)] @min-[44rem]/app:hidden"
    >
      <ul className="grid grid-cols-5">
        <li>{link(MAIN[0])}</li>
        <li>{link(MAIN[2])}</li>
        <li>
          <button
            type="button"
            className={tab(false)}
            disabled={!hasAccount}
            onClick={() => openTrade()}
          >
            <span className="grid size-[19px] place-items-center rounded-md bg-accent text-on-accent">
              <Plus size={15} strokeWidth={2.4} aria-hidden />
            </span>
            Add trade
          </button>
        </li>
        <li>{link(MAIN[3])}</li>
        <li>
          <PopoverPanel
            label="More pages"
            open={open}
            onOpenChange={setOpen}
            className="max-h-[70vh] w-72 p-1.5"
            trigger={
              <button type="button" className={tab(more.some((i) => path === i.path))}>
                <Ellipsis size={19} aria-hidden />
                More
              </button>
            }
          >
            {more.map(({ path: to, label, icon: Icon }) => (
              <Link
                key={to}
                to={href(to)}
                onClick={() => setOpen(false)}
                className="flex h-11 items-center gap-3 rounded-lg px-2.5 text-[14px] hover:bg-raised"
              >
                <Icon size={17} strokeWidth={1.8} className="text-fg-3" aria-hidden />
                {label}
              </Link>
            ))}
            <div className="my-1.5 border-t border-line" />
            <div className="p-1.5">
              <ThemeSwitch />
            </div>
          </PopoverPanel>
        </li>
      </ul>
    </nav>
  );
}
