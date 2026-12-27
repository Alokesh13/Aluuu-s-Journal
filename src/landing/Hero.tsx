import { WorkspaceMock } from "./mockups";
import { Cta, openJournal, Reveal, scrollToId } from "./ui";

function Dot() {
  return <span className="size-1 rounded-full bg-lp-purple/70" aria-hidden />;
}

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="lp-grid absolute inset-0" />
        <div className="lp-glow absolute inset-x-0 -top-52 h-[620px]" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-lp-bg" />
      </div>

      <div className="mx-auto max-w-[84rem] px-5 pt-28 pb-14 lg:px-8 lg:pt-36">
        <div className="mx-auto max-w-3xl text-center">
          <div className="lp-rise inline-flex items-center gap-2 rounded-full border border-lp-line bg-lp-white/[0.04] py-1.5 pr-3.5 pl-2.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] backdrop-blur">
            <span className="relative grid size-4 place-items-center">
              <span className="lp-pulse absolute size-4 rounded-full bg-lp-purple/25" aria-hidden />
              <span className="size-1.5 rounded-full bg-lp-purple-light" aria-hidden />
            </span>
            <span className="text-[9px] leading-tight font-semibold tracking-[0.14em] text-lp-fg-2 uppercase sm:text-[10px] sm:tracking-[0.17em]">
              The next generation of trading journals
            </span>
          </div>

          <h1 className="lp-rise lp-rise-1 mt-6 text-[clamp(2.6rem,7.4vw,4.75rem)] leading-[0.97] font-semibold tracking-[-0.042em] text-balance text-lp-fg">
            Stop Guessing.
            <br />
            <span className="bg-[linear-gradient(178deg,#dcc2f2_0%,#b98be0_38%,#9149c6_92%)] bg-clip-text text-transparent">
              Start Measuring.
            </span>
          </h1>

          <p className="lp-rise lp-rise-2 mt-6 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 text-[11.5px] font-semibold tracking-[0.2em] uppercase">
            <span className="text-lp-fg">Your Trading.</span>
            <Dot />
            <span className="text-lp-fg-2">Your Data.</span>
            <Dot />
            <span className="text-lp-fg-2">Your Edge.</span>
          </p>

          <p className="lp-rise lp-rise-2 mx-auto mt-5 max-w-[46ch] text-[14.5px] leading-relaxed text-pretty text-lp-fg-2 sm:text-[15px]">
            Turn every trade into valuable insight. Track your performance, discover your strengths,
            eliminate recurring mistakes, and develop the consistency of a disciplined trader.
          </p>

          <div className="lp-rise lp-rise-3 mt-8 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
            <Cta onClick={openJournal} arrow className="w-full sm:w-auto">
              Start Trading Smarter
            </Cta>
            <Cta onClick={() => scrollToId("features")} variant="secondary" className="w-full sm:w-auto">
              Explore the Platform
            </Cta>
          </div>

          <p className="lp-rise lp-rise-3 mt-6 text-[12px] text-lp-fg-3">
            Built for traders who take their performance seriously.
          </p>
        </div>

        <div className="relative mx-auto mt-16 max-w-[78rem] lg:mt-20">
          <div aria-hidden className="lp-glow-soft pointer-events-none absolute -inset-x-16 -top-20 -bottom-8 -z-10" />
          <div className="lp-rise lp-rise-2">
            <div className="lp-float">
              <div className="rounded-[18px] border border-lp-line/80 bg-lp-card/55 p-1.5 shadow-[0_60px_150px_-50px_rgb(116_53_166/0.65),0_0_0_1px_rgb(255_255_255/0.02)] backdrop-blur-sm sm:p-2">
                <WorkspaceMock panel="dashboard" />
              </div>
            </div>
          </div>
          <Reveal delay={120}>
            <p className="mt-6 text-center text-[11.5px] text-lp-fg-3">
              Illustrative interface preview — your own figures come from the trades you log.
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
