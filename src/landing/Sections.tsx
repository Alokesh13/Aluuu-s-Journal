import {
  Brain,
  ChartSpline,
  Gauge,
  Layers,
  Lock,
  PanelsTopLeft,
  ShieldCheck,
  Target,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import type { WorkspacePanel } from "./mockups";
import {
  AnalyticsPanel,
  CalendarPanelCard,
  JournalPanel,
  ProgressPanel,
  RiskPanel,
  TradeLogPanel,
  WorkspaceMock,
} from "./mockups";
import { cn } from "../utils/cn";
import { Eyebrow, Reveal, Section, SectionHead, Tick } from "./ui";

/* ------------------------------------------------------------- capabilities */

const CAPABILITIES = [
  { icon: ChartSpline, label: "Advanced Trade Analytics" },
  { icon: Layers, label: "Multiple Accounts" },
  { icon: Target, label: "Performance Tracking" },
  { icon: ShieldCheck, label: "Risk Management" },
  { icon: Brain, label: "Trading Psychology" },
];

export function Capabilities() {
  return (
    <div className="border-y border-lp-line-2 bg-lp-surface/70">
      <div className="mx-auto grid max-w-[84rem] grid-cols-2 gap-x-6 gap-y-5 px-5 py-7 sm:grid-cols-3 lg:grid-cols-5 lg:px-8">
        {CAPABILITIES.map(({ icon: Icon, label }) => (
          <div key={label} className="flex min-w-0 items-center gap-2.5 max-sm:last:col-span-2">
            <Icon size={14} className="shrink-0 text-lp-purple-light" strokeWidth={1.8} aria-hidden />
            <span className="text-[11.5px] leading-snug font-medium tracking-[0.02em] text-pretty text-lp-fg-2">
              {label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------- problem */

const PROBLEMS = [
  {
    title: "Repeat the same mistakes",
    text: "The same early entry, the same moved stop, the same oversized position — a month apart.",
  },
  {
    title: "Trade on emotion",
    text: "Revenge trades and FOMO never appear in a P&L total. They appear in the pattern underneath it.",
  },
  {
    title: "Risk without a number",
    text: "Position size picked by feel turns one bad decision into a bad week, and then a bad month.",
  },
  {
    title: "Misread their own statistics",
    text: "A 70% win rate can still lose money. Without expectancy and profit factor, you can't tell.",
  },
  {
    title: "Chase profit instead of execution",
    text: "When the number is the only score, the process that produces it never improves.",
  },
  {
    title: "Have no structured way to measure improvement",
    text: "Without a baseline, \u201cI feel more disciplined\u201d is the entire quarterly report.",
  },
];

export function Problem() {
  return (
    <Section id="problem" className="py-20 lg:py-28">
      <div className="mx-auto grid max-w-[84rem] gap-12 px-5 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1fr)] lg:gap-20 lg:px-8">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Eyebrow>The honest part</Eyebrow>
          <h2 className="mt-4 text-[clamp(1.85rem,3.9vw,2.85rem)] leading-[1.06] font-semibold tracking-[-0.03em] text-balance text-lp-fg">
            Trading is easy to start.
            <br />
            <span className="text-lp-fg-2">Consistency is hard to master.</span>
          </h2>
          <p className="mt-5 max-w-md text-[14.5px] leading-relaxed text-pretty text-lp-fg-2">
            Most traders don't fail because they lack setups. They fail because they never build a feedback
            loop: no record of the decision, no measurement of the outcome, no reason for the next trade to be
            better than the last. A journal turns that loop into a system.
          </p>
          <div className="mt-8 border-l border-lp-purple/40 pl-4">
            <p className="text-[13.5px] leading-relaxed text-lp-fg">
              &ldquo;Every mistake you don't measure, you repeat.&rdquo;
            </p>
          </div>
        </div>

        <ol className="min-w-0">
          {PROBLEMS.map((p, i) => (
            <li key={p.title} className="group border-t border-lp-line-2 last:border-b last:border-lp-line-2">
              <Reveal delay={i * 40}>
                <div className="flex gap-5 py-5">
                  <span className="mt-0.5 w-6 shrink-0 text-[11px] font-semibold tracking-[0.08em] text-lp-purple-light">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14.5px] font-medium text-lp-fg">{p.title}</p>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-pretty text-lp-fg-2">{p.text}</p>
                  </div>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------- features */

function FeatureVisual({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="relative min-w-0">
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-6 -z-10 rounded-[28px] bg-[radial-gradient(50%_50%_at_50%_45%,#9149c629,transparent_72%)] blur-xl"
      />
      <div
        role="img"
        aria-label={label}
        className="overflow-hidden rounded-[16px] border border-lp-line bg-lp-bg p-2 shadow-[0_30px_80px_-46px_rgb(0_0_0/0.95),inset_0_1px_0_rgb(255_255_255/0.04)] sm:p-2.5"
      >
        {children}
      </div>
    </div>
  );
}

const FEATURES: {
  n: string;
  title: string;
  text: string;
  points: string[];
  visual: ReactNode;
}[] = [
  {
    n: "01",
    title: "Advanced analytics",
    text: "Understand your trading through the numbers that actually separate skill from luck: profit factor, expectancy, win rate, average win and loss, drawdown, recovery factor and a full equity curve.",
    points: [
      "Profit factor, expectancy and drawdown, calculated for you",
      "Equity curve and daily P&L, per account or across all of them",
      "R-multiples so a $10k and a $100k account can be compared",
    ],
    visual: <AnalyticsPanel />,
  },
  {
    n: "02",
    title: "A trading journal that is actually written",
    text: "Record the market bias, the emotion, the discipline score, the mistakes and the lesson — for every session, not just the good ones. This is where the pattern becomes visible.",
    points: [
      "Bias, emotions, mistakes and discipline for every trading day",
      "Free-form notes for what you saw and what you learned",
      "Chart screenshots kept beside the trade they belong to",
    ],
    visual: <JournalPanel />,
  },
  {
    n: "03",
    title: "A calendar that shows the month honestly",
    text: "Daily, weekly and monthly performance laid out the way you actually experience it. Green days, red days, and the flat days in between that quietly explain your inconsistency.",
    points: [
      "Every winning and losing day, at a glance",
      "Monthly totals without adding up screenshots by hand",
      "The best and worst day of each month, named",
    ],
    visual: <CalendarPanelCard />,
  },
  {
    n: "04",
    title: "Every trade, fully documented",
    text: "Log the execution details once and keep them forever: instrument, size, entry, stop, target, fees, setup and outcome. Then filter the log until the pattern you keep repeating has nowhere to hide.",
    points: [
      "Long and short, open and closed, with live risk per position",
      "Filter by account, setup, result, side, symbol and mistake",
      "Imports from CSV, exports to CSV and JSON whenever you want",
    ],
    visual: <TradeLogPanel />,
  },
  {
    n: "05",
    title: "Risk measured before the entry",
    text: "Place the stop, set the risk, and see the position size and the money on the line before you click buy. The calculator uses the same instrument data the journal already knows.",
    points: [
      "Position size from account balance, risk % and stop distance",
      "Point value, lot size and fees per instrument",
      "Reward-to-risk and potential profit shown up front",
    ],
    visual: <RiskPanel />,
  },
  {
    n: "06",
    title: "Progress you can point at",
    text: "Discipline, execution quality and consistency tracked month over month, next to the equity curve they produce. Improvement stops being a feeling and becomes a line on a chart.",
    points: [
      "Edge score built from process, not just profit",
      "Month-over-month net, discipline and plan-followed trends",
      "Reports that show what changed, not just what happened",
    ],
    visual: <ProgressPanel />,
  },
];

export function Features() {
  return (
    <Section id="features" tone="surface" className="overflow-hidden py-20 lg:py-28">
      <div className="mx-auto max-w-[84rem] px-5 lg:px-8">
        <SectionHead
          eyebrow="The platform"
          title="Everything you need to understand your trading."
          text="Six connected tools, one workspace. Each one answers a question a serious trader eventually has to ask."
        />

        <div className="mt-16 grid gap-16 lg:mt-20 lg:gap-24">
          {FEATURES.map((f, i) => (
            <Reveal key={f.n}>
              <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
                <div className={cn("min-w-0", i % 2 === 1 && "lg:order-2")}>
                  <div className="flex items-center gap-3">
                    <span className="text-[10.5px] font-semibold tracking-[0.2em] text-lp-purple-light">
                      FEATURE {f.n}
                    </span>
                    <span className="h-px w-12 bg-lp-line" aria-hidden />
                  </div>
                  <h3 className="mt-3 text-[clamp(1.35rem,2.4vw,1.75rem)] leading-tight font-semibold tracking-[-0.02em] text-balance text-lp-fg">
                    {f.title}
                  </h3>
                  <p className="mt-3.5 max-w-lg text-[14px] leading-relaxed text-pretty text-lp-fg-2">
                    {f.text}
                  </p>
                  <ul className="mt-5 grid max-w-lg gap-2.5">
                    {f.points.map((p) => (
                      <Tick key={p}>{p}</Tick>
                    ))}
                  </ul>
                </div>
                <div className={cn("min-w-0", i % 2 === 1 && "lg:order-1")}>
                  <FeatureVisual label={`Interface preview: ${f.title}`}>{f.visual}</FeatureVisual>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------- showcase */

const TABS: { id: WorkspacePanel; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "journal", label: "Trade Journal" },
  { id: "analytics", label: "Analytics" },
  { id: "trades", label: "Trade Log" },
  { id: "calendar", label: "Calendar" },
  { id: "risk", label: "Risk Tools" },
];

export function Showcase() {
  const [tab, setTab] = useState<WorkspacePanel>("dashboard");

  const move = (dir: 1 | -1, from: string) => {
    const current = TABS.findIndex((t) => t.id === from);
    const i = current === -1 ? TABS.findIndex((t) => t.id === tab) : current;
    const next = TABS[(i + dir + TABS.length) % TABS.length];
    setTab(next.id);
    document.getElementById(`lp-tab-${next.id}`)?.focus();
  };

  return (
    <Section id="workspace" className="overflow-hidden py-20 lg:py-28">
      <div aria-hidden className="lp-glow-soft pointer-events-none absolute inset-x-0 top-1/3 -z-10 h-[420px]" />
      <div className="mx-auto max-w-[84rem] px-5 lg:px-8">
        <SectionHead
          eyebrow="One workspace"
          title="Your entire trading journey. One powerful workspace."
          text="Dashboard, journal, analytics, log, calendar and risk tools — the same numbers everywhere, because they all come from the trades you saved."
        />

        <div className="mt-10 flex justify-center">
          <div
            role="tablist"
            aria-label="Workspace preview"
            className="lp-noscroll flex max-w-full gap-1 overflow-x-auto rounded-[11px] border border-lp-line bg-lp-surface/80 p-1"
            onKeyDown={(e) => {
              const from = (e.target as HTMLElement).id.replace("lp-tab-", "");
              if (e.key === "ArrowRight") {
                e.preventDefault();
                move(1, from);
              }
              if (e.key === "ArrowLeft") {
                e.preventDefault();
                move(-1, from);
              }
              if (e.key === "Home") {
                e.preventDefault();
                setTab(TABS[0].id);
                document.getElementById(`lp-tab-${TABS[0].id}`)?.focus();
              }
              if (e.key === "End") {
                e.preventDefault();
                const last = TABS[TABS.length - 1].id;
                setTab(last);
                document.getElementById(`lp-tab-${last}`)?.focus();
              }
            }}
          >
            {TABS.map((t) => {
              const active = t.id === tab;
              return (
                <button
                  key={t.id}
                  id={`lp-tab-${t.id}`}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  aria-controls="lp-tabpanel"
                  tabIndex={active ? 0 : -1}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "inline-flex h-8 shrink-0 items-center rounded-[8px] px-3 text-[12.5px] font-medium whitespace-nowrap transition-colors",
                    active
                      ? "bg-lp-purple/20 text-lp-fg shadow-[inset_0_0_0_1px_rgb(145_73_198/0.4)]"
                      : "text-lp-fg-2 hover:bg-lp-white/[0.05] hover:text-lp-fg",
                  )}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="relative mt-8">
          <div aria-hidden className="lp-glow-soft pointer-events-none absolute -inset-x-10 -top-10 -bottom-10 -z-10" />
          <div className="mx-auto max-w-[80rem] rounded-[18px] border border-lp-line bg-lp-card/55 p-1.5 shadow-[0_60px_160px_-70px_rgb(116_53_166/0.6)] backdrop-blur-sm sm:p-2">
            <div
              key={tab}
              id="lp-tabpanel"
              role="tabpanel"
              aria-labelledby={`lp-tab-${tab}`}
              tabIndex={0}
              className="animate-[fade-in_260ms_ease-out] rounded-[13px] outline-none"
            >
              <WorkspaceMock panel={tab} />
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[11.5px] text-lp-fg-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-1 rounded-full bg-lp-purple" aria-hidden /> Same numbers on every page
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-1 rounded-full bg-lp-purple" aria-hidden /> Nothing to install
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-1 rounded-full bg-lp-purple" aria-hidden /> Your data stays in your browser
          </span>
        </div>
      </div>
    </Section>
  );
}

/* ----------------------------------------------------------------------- how */

const STEPS = [
  {
    n: "01",
    title: "Log every trade",
    text: "Instrument, size, entry, exit, stop, fees and the setup — plus the reason you took it. Screenshots optional, discipline recorded.",
    detail: "Two minutes per trade",
  },
  {
    n: "02",
    title: "Review with numbers",
    text: "Win rate, expectancy, profit factor, drawdown and R-multiples are worked out from what you saved. No spreadsheets, no second guessing.",
    detail: "Calculated, never typed",
  },
  {
    n: "03",
    title: "Fix what repeats",
    text: "Tag the mistake, score the discipline, and watch the month-over-month trend. The pattern you keep repeating is the one that costs you.",
    detail: "Measured every month",
  },
];

export function HowItWorks() {
  return (
    <Section id="how" tone="surface" className="py-20 lg:py-28">
      <div className="mx-auto max-w-[84rem] px-5 lg:px-8">
        <SectionHead
          eyebrow="How it works"
          title="Three habits. A different trader."
          text="A journal is only useful if it closes the loop. Aluuu's Journal is built around three steps that happen in order, every week."
        />
        <div className="relative mt-14">
          <div
            aria-hidden
            className="absolute inset-x-0 top-[15px] hidden h-px bg-gradient-to-r from-lp-line via-lp-purple/40 to-lp-line lg:block"
          />
          <div className="grid gap-10 lg:grid-cols-3 lg:gap-8">
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 90}>
                <div className="relative">
                  <div className="mb-5 flex items-center gap-3">
                    <span className="grid size-8 place-items-center rounded-full border border-lp-purple/40 bg-lp-surface text-[10.5px] font-semibold text-lp-purple-light">
                      {s.n}
                    </span>
                    <span className="hidden h-px flex-1 bg-lp-line-2 lg:block" aria-hidden />
                  </div>
                  <h3 className="text-[16px] font-semibold text-lp-fg">{s.title}</h3>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-pretty text-lp-fg-2">{s.text}</p>
                  <p className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.04em] text-lp-fg-3 uppercase">
                    <span className="size-1 rounded-full bg-lp-purple" aria-hidden />
                    {s.detail}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </Section>
  );
}

/* ----------------------------------------------------------------------- why */

const REASONS = [
  {
    icon: Lock,
    title: "Private by design",
    text: "Your journal lives in this browser. There is no feed, no followers and no one else's data mixed into your statistics. Back it up whenever you want.",
  },
  {
    icon: Target,
    title: "Built for prop challenges",
    text: "Track real, demo and prop accounts side by side, with Phase 1, Phase 2 or funded marked on each one. Pass or fail a challenge and retire the account without deleting its history.",
  },
  {
    icon: Gauge,
    title: "Execution over outcome",
    text: "Plan followed, mistakes tagged, discipline scored. A good loss is still visible as good execution — which is the only way to repeat it.",
  },
  {
    icon: PanelsTopLeft,
    title: "One workspace, no glue",
    text: "Trades, journal, calendar, analytics, reports, progress and position-size tools share the same data. Nothing needs exporting to make sense.",
  },
];

export function WhyAluuu() {
  return (
    <Section id="why" className="py-20 lg:py-28">
      <div className="mx-auto max-w-[84rem] px-5 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
          <div>
            <SectionHead
              align="left"
              eyebrow="Why Aluuu's"
              title="Built like a tool, not a toy."
              text="No streaks, no leaderboards, no motivational noise. Just the numbers you need to take your own trading seriously, presented the way a professional would want them."
            />
            <div className="mt-8 grid gap-3 rounded-[14px] border border-lp-line bg-lp-surface/60 p-5">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-lp-fg-3 uppercase">
                What it will never do
              </p>
              <p className="text-[13.5px] leading-relaxed text-lp-fg-2">
                Sell your data, throw confetti at a green day, or tell you a setup is a sure thing. The journal
                reports; you decide.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {REASONS.map(({ icon: Icon, title, text }, i) => (
              <Reveal key={title} delay={i * 60}>
                <div className="lp-card lp-card-hover h-full p-5">
                  <span className="grid size-9 place-items-center rounded-[9px] border border-lp-purple/30 bg-lp-purple/12 text-lp-purple-light">
                    <Icon size={16} strokeWidth={1.8} aria-hidden />
                  </span>
                  <h3 className="mt-4 text-[14.5px] font-semibold text-lp-fg">{title}</h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-pretty text-lp-fg-2">{text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </Section>
  );
}
