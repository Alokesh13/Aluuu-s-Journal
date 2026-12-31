import { ChevronDown, Globe, ShieldCheck } from "lucide-react";
import { useState, type ReactNode } from "react";
import { navigate } from "../lib/router";
import { cn } from "../utils/cn";
import { cloudBacked } from "../lib/storage-mode";
import { Cta, Eyebrow, Logo, Reveal, scrollToId, Section, SectionHead, startSignup, Tick, Wordmark } from "./ui";

/* -------------------------------------------------------------------- pricing */

const PLANS = [
  {
    name: "Journal",
    price: "$0",
    cadence: "free, forever",
    text: "The complete journal for one trader who wants the numbers without the noise.",
    cta: "Open the journal",
    features: [
      "Unlimited accounts and trades",
      "Daily journal entries with mood and discipline",
      "Trade log with screenshots and mistake tags",
      "Calendar, balances and core statistics",
      "CSV import, CSV and JSON export",
    ],
    highlight: false,
  },
  {
    name: "Pro",
    price: "$19",
    cadence: "per month",
    text: "For the trader reviewing every week and treating it like a business.",
    cta: "Start with Pro",
    features: [
      "Everything in Journal",
      "Advanced analytics, reports and edge score",
      "Prop challenge tracking with phases and status",
      "Progress and month-over-month comparisons",
      "Multi-currency R-multiple analytics",
      "Priority support",
    ],
    highlight: true,
  },
  {
    name: "Elite",
    price: "$39",
    cadence: "per month",
    text: "For funded traders running several books at once.",
    cta: "Go Elite",
    features: [
      "Everything in Pro",
      "Playbook, checklist and reading list",
      "Custom review templates",
      "Early access to new reports",
      "Priority feature requests",
    ],
    highlight: false,
  },
];

export function Pricing() {
  return (
    <Section id="pricing" tone="surface" className="py-20 lg:py-28">
      <div className="mx-auto max-w-[84rem] px-5 lg:px-8">
        <SectionHead
          eyebrow="Pricing"
          title="Serious tools, straightforward pricing."
          text="Start free with the whole journal. Upgrade when you want the deeper reviews. One subscription covers every account you run."
        />

        <div className="mt-12 grid gap-4 lg:grid-cols-3">
          {PLANS.map((plan, i) => (
            <Reveal key={plan.name} delay={i * 70}>
              <div
                className={cn(
                  "relative flex h-full flex-col rounded-[16px] border p-6",
                  plan.highlight
                    ? "border-lp-purple/45 bg-[linear-gradient(180deg,#9149c61a,#17171de6)] shadow-[0_30px_90px_-50px_rgb(145_73_198/0.9)]"
                    : "border-lp-line bg-lp-card/60",
                )}
              >
                {plan.highlight && (
                  <span className="absolute -top-2.5 left-6 inline-flex h-5 items-center rounded-full border border-lp-purple/50 bg-lp-purple px-2.5 text-[10px] font-semibold tracking-[0.08em] text-lp-white uppercase">
                    Most popular
                  </span>
                )}
                <div className="flex items-baseline justify-between">
                  <h3 className="text-[14px] font-semibold tracking-[0.02em] text-lp-fg">{plan.name}</h3>
                </div>
                <div className="mt-4 flex items-end gap-1.5">
                  <span className="text-[34px] leading-none font-semibold tracking-[-0.03em] text-lp-fg">
                    {plan.price}
                  </span>
                  <span className="pb-1 text-[12px] text-lp-fg-3">{plan.cadence}</span>
                </div>
                <p className="mt-3 text-[13px] leading-relaxed text-pretty text-lp-fg-2">{plan.text}</p>
                <Cta
                  onClick={startSignup}
                  variant={plan.highlight ? "primary" : "secondary"}
                  className="mt-5 w-full"
                >
                  {plan.cta}
                </Cta>
                <ul className="mt-6 grid gap-2.5 border-t border-lp-line-2 pt-5">
                  {plan.features.map((f) => (
                    <Tick key={f}>{f}</Tick>
                  ))}
                </ul>
              </div>
            </Reveal>
          ))}
        </div>

        <p className="mt-6 text-center text-[11.5px] text-lp-fg-3">
          Early-access pricing. Cancel any time, and take your data with you on the way out.
        </p>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------------ faq */

const FAQS = [
  {
    q: "Is my trading data private?",
    a: "Yes. The journal runs in your browser and stores everything in local storage on this device — there is no feed and no public profile. You can download a JSON backup at any time, or erase the workspace from Settings.",
  },
  {
    q: "Do I need an account to get started?",
    a: "No sign-up wall. Open the journal, create your first trading account and start logging. An account here means a trading account you follow — real, prop firm or demo — not a login.",
  },
  {
    q: "Can I track prop firm challenges?",
    a: "Yes. Mark an account as a prop firm, pick the phase — Phase 1, Phase 2, live or funded, or a custom phase of your own — and give it the firm's name. When the challenge passes or fails, change its status: the account and all of its trades are kept, but it steps out of your active dashboard until you need it again.",
  },
  {
    q: "Which markets does it support?",
    a: "Futures, indices, forex, crypto and stocks. Each instrument carries its own point value, lot size and currency, so position sizing and R-multiples stay correct whether you trade NQ contracts or XAUUSD lots.",
  },
  {
    q: "Can I import the trades I already have?",
    a: "Export a CSV from your broker or previous journal, import it, and duplicate rows are filtered out. Everything can be exported again as CSV, and the whole workspace as a JSON backup you can restore later.",
  },
  {
    q: "Does it work on a phone?",
    a: "Yes. Logging a trade, reading the calendar and reviewing analytics all work on a small screen, and the layouts adapt rather than shrinking the desktop view.",
  },
];

function FaqItem({ q, a, index }: { q: string; a: string; index: number }) {
  const [open, setOpen] = useState(index === 0);
  return (
    <div className="border-b border-lp-line-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={`lp-faq-${index}`}
        className="flex w-full items-start gap-4 py-4 text-left"
      >
        <span className="flex-1 text-[14px] font-medium text-lp-fg">{q}</span>
        <ChevronDown
          size={16}
          aria-hidden
          className={cn("mt-0.5 shrink-0 text-lp-fg-3 transition-transform duration-200", open && "rotate-180")}
        />
      </button>
      <div
        id={`lp-faq-${index}`}
        className="grid transition-[grid-template-rows] duration-300 ease-out"
        style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
      >
        <div className="overflow-hidden">
          <p className="max-w-[62ch] pr-8 pb-5 text-[13.5px] leading-relaxed text-pretty text-lp-fg-2">{a}</p>
        </div>
      </div>
    </div>
  );
}

export function Faq() {
  return (
    <Section id="faq" className="py-20 lg:py-28">
      <div className="mx-auto grid max-w-[84rem] gap-12 px-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20 lg:px-8">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <SectionHead
            align="left"
            eyebrow="FAQ"
            title="Questions worth asking."
            text="Short answers to the things traders ask before they trust a journal with their record."
          />
          <div className="mt-8 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-lp-line bg-lp-surface/60 px-3 py-1.5 text-[11.5px] text-lp-fg-2">
              <ShieldCheck size={12} className="text-lp-purple-light" aria-hidden /> Local-first
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-lp-line bg-lp-surface/60 px-3 py-1.5 text-[11.5px] text-lp-fg-2">
              <Globe size={12} className="text-lp-purple-light" aria-hidden /> No sign-up
            </span>
          </div>
        </div>
        <div className="min-w-0">
          {FAQS.map((f, i) => (
            <FaqItem key={f.q} q={f.q} a={f.a} index={i} />
          ))}
        </div>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------- final cta */

export function FinalCta() {
  return (
    <Section tone="surface" className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="lp-grid absolute inset-0 opacity-60" />
        <div className="lp-glow absolute inset-x-0 -top-32 h-[420px]" />
      </div>
      <div className="mx-auto max-w-3xl px-5 py-20 text-center lg:py-28">
        <Eyebrow className="justify-center">The next hundred trades</Eyebrow>
        <h2 className="mt-4 text-[clamp(2rem,5vw,3.25rem)] leading-[1.02] font-semibold tracking-[-0.035em] text-balance text-lp-fg">
          Stop Guessing.
          <br />
          <span className="bg-[linear-gradient(178deg,#dcc2f2_0%,#b98be0_40%,#9149c6_95%)] bg-clip-text text-transparent">
            Start Measuring.
          </span>
        </h2>
        <p className="mx-auto mt-5 max-w-[44ch] text-[14.5px] leading-relaxed text-pretty text-lp-fg-2">
          Open the journal and turn your next trades into data you can act on. No sign-up, no card, nothing to
          install.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
          <Cta onClick={startSignup} arrow className="w-full sm:w-auto">
            Start Trading Smarter
          </Cta>
          <Cta onClick={() => scrollToId("faq")} variant="secondary" className="w-full sm:w-auto">
            Read the FAQ
          </Cta>
        </div>
        <p className="mt-6 text-[11.5px] text-lp-fg-3">
          Your Trading. Your Data. Your Edge.
        </p>
      </div>
    </Section>
  );
}

/* ---------------------------------------------------------------------- footer */

function FooterLink({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left text-[12.5px] text-lp-fg-2 transition-colors hover:text-lp-fg"
    >
      {children}
    </button>
  );
}

function FooterCol({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-[10.5px] font-semibold tracking-[0.16em] text-lp-fg-3 uppercase">{title}</p>
      <div className="mt-3 grid gap-2.5">{children}</div>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-lp-line-2 bg-lp-bg">
      <div className="mx-auto max-w-[84rem] px-5 py-14 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.35fr)_repeat(3,minmax(0,0.75fr))]">
          <div>
            <div className="flex items-center gap-2.5">
              <Logo size={26} />
              <Wordmark />
            </div>
            <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-pretty text-lp-fg-2">
              A premium trading journal and performance analytics workspace for traders who measure before they
              trade.
            </p>
            <p className="mt-4 max-w-xs text-[11.5px] leading-relaxed text-lp-fg-3">
              {cloudBacked
                ? "Your journal is saved to your account, so it follows you to any device you sign in on. Backups are one click away whenever you want one."
                : "Everything is stored in your browser. Download a backup from the journal whenever you like."}
            </p>
          </div>

          <FooterCol title="Product">
            <FooterLink onClick={() => scrollToId("features")}>Features</FooterLink>
            <FooterLink onClick={() => scrollToId("how")}>How it works</FooterLink>
            <FooterLink onClick={() => scrollToId("why")}>Why Aluuu&rsquo;s</FooterLink>
            <FooterLink onClick={() => scrollToId("pricing")}>Pricing</FooterLink>
            <FooterLink onClick={() => scrollToId("faq")}>FAQ</FooterLink>
          </FooterCol>

          <FooterCol title="The journal">
            <FooterLink onClick={() => navigate("/dashboard")}>Dashboard</FooterLink>
            <FooterLink onClick={() => navigate("/journal")}>Daily journal</FooterLink>
            <FooterLink onClick={() => navigate("/log")}>Trade log</FooterLink>
            <FooterLink onClick={() => navigate("/reports")}>Reports</FooterLink>
            <FooterLink onClick={() => navigate("/tools")}>Tools</FooterLink>
          </FooterCol>

          <FooterCol title="Your data">
            <FooterLink onClick={() => navigate("/data/download")}>Back up as JSON</FooterLink>
            <FooterLink onClick={() => navigate("/data/upload")}>Restore a backup</FooterLink>
            <FooterLink onClick={() => navigate("/settings")}>Settings</FooterLink>
            <FooterLink onClick={() => scrollToId("faq")}>Data &amp; privacy</FooterLink>
          </FooterCol>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-lp-line-2 pt-6 sm:flex-row sm:items-center">
          <p className="text-[11.5px] text-lp-fg-3">
            &copy; {new Date().getFullYear()} Aluuu&rsquo;s Journal. All rights reserved.
          </p>
          <p className="text-[11.5px] tracking-[0.14em] text-lp-fg-3 uppercase sm:ml-auto">
            Your Trading. Your Data. Your Edge.
          </p>
        </div>
      </div>
    </footer>
  );
}
