import { addDays, isWeekend, zonedKey, zonedTime } from "./dates";
import { DEFAULT_ZONE, FEELINGS } from "./types";
import type { Account, Bias, DayKey, Emotion, JournalEntry, Trade, Workspace } from "./types";

/**
 * About thirteen months of believable trading, always ending today. The same
 * seed gives the same results every time; only the dates move forward.
 */

interface Instrument {
  symbol: string;
  base: number;
  tick: number;
  pointValue: number;
  /** Stop distance range, in price. */
  stop: [number, number];
}

interface Book {
  account: Account;
  instruments: Instrument[];
  setups: string[];
  risk: number;
  /** Chance of trading on any given day. */
  activity: number;
  maxPerDay: number;
  /** Share of trades held for more than a day. */
  swing: number;
  fee: (quantity: number) => number;
}

const BOOKS: Book[] = [
  {
    account: {
      id: "futures",
      name: "Futures",
      currency: "USD",
      startingBalance: 50_000,
      defaultRiskPct: 0.75,
    },
    instruments: [
      { symbol: "NQ", base: 24_150, tick: 0.25, pointValue: 20, stop: [14, 27] },
      { symbol: "ES", base: 6_640, tick: 0.25, pointValue: 50, stop: [4, 8.5] },
      { symbol: "GC", base: 3_980, tick: 0.1, pointValue: 100, stop: [2.6, 4.8] },
      { symbol: "CL", base: 64.2, tick: 0.01, pointValue: 1000, stop: [0.19, 0.4] },
    ],
    setups: ["Opening range", "VWAP reclaim", "Trend pullback", "Failed break", "Range fade"],
    risk: 380,
    activity: 0.64,
    maxPerDay: 3,
    swing: 0,
    fee: (q) => q * 4.1,
  },
  {
    account: {
      id: "stocks",
      name: "US stocks",
      currency: "USD",
      startingBalance: 30_000,
      defaultRiskPct: 1,
    },
    instruments: [
      { symbol: "NVDA", base: 184, tick: 0.01, pointValue: 1, stop: [1.7, 3.6] },
      { symbol: "AAPL", base: 262, tick: 0.01, pointValue: 1, stop: [1.5, 3.2] },
      { symbol: "TSLA", base: 421, tick: 0.01, pointValue: 1, stop: [5, 10] },
      { symbol: "AMD", base: 212, tick: 0.01, pointValue: 1, stop: [2.2, 4.8] },
      { symbol: "META", base: 655, tick: 0.01, pointValue: 1, stop: [6, 12] },
    ],
    setups: ["Gap fill", "Trend pullback", "Failed break", "Opening range"],
    risk: 290,
    activity: 0.3,
    maxPerDay: 2,
    swing: 0.45,
    fee: (q) => 1 + q * 0.01,
  },
  {
    account: {
      id: "eurex",
      name: "Eurex",
      currency: "EUR",
      startingBalance: 25_000,
      defaultRiskPct: 1,
    },
    instruments: [
      { symbol: "FDXM", base: 24_050, tick: 1, pointValue: 5, stop: [32, 68] },
      { symbol: "FESX", base: 5_610, tick: 1, pointValue: 10, stop: [13, 26] },
      { symbol: "FGBL", base: 129.1, tick: 0.01, pointValue: 1000, stop: [0.14, 0.3] },
    ],
    setups: ["Opening range", "Range fade", "Trend pullback", "VWAP reclaim"],
    risk: 240,
    activity: 0.24,
    maxPerDay: 2,
    swing: 0,
    fee: (q) => q * 2.2,
  },
];

/** Some setups suit this trader better than others, which is what Reports is for. */
const SETUP_EDGE: Record<string, number> = {
  "Opening range": 0.03,
  "VWAP reclaim": 0.07,
  "Trend pullback": 0.02,
  "Failed break": 0,
  "Range fade": -0.12,
  "Gap fill": 0.01,
};

const TRADING_DAYS = 284;
const SEED = 5_067;

function rng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const pick = <T,>(list: readonly T[], u: number): T => list[Math.min(list.length - 1, Math.floor(u * list.length))];

function tradingDays(end: DayKey, n: number): DayKey[] {
  const out: DayKey[] = [];
  for (let d = end; out.length < n; d = addDays(d, -1)) if (!isWeekend(d)) out.push(d);
  return out.reverse();
}

const clock = (day: DayKey, minutes: number) =>
  `${day}T${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** A rough start, steady improvement, and one bad patch along the way. */
function phase(p: number) {
  if (p < 0.12) return { win: 0.38, plan: 0.6, slip: 0.26 };
  if (p > 0.57 && p < 0.64) return { win: 0.35, plan: 0.68, slip: 0.28 };
  return { win: 0.51 + 0.03 * p, plan: 0.88, slip: 0.08 };
}

const WIN_NOTES = [
  "Overnight range held and the first pullback after 10:00 was the trade I had drawn up. Took it in one clip and left the stop alone.",
  "Buyers defended yesterday's close twice. Waited for the second test before getting in, which kept the risk small.",
  "Slow open, so I sat out the first half hour. The reclaim came with volume and ran straight to the prior high.",
  "Trend day from the start. Could have held a runner, but I got out at the level I had marked beforehand.",
  "Sellers failed at the overnight low and the squeeze back into range paid quickly. One good idea was enough.",
  "Wanted to fade strength into resistance. Got the rejection, entered on the retest and covered at the midpoint.",
  "Choppy until the afternoon. Skipped two marginal entries and kept size for the one that lined up.",
  "Opened above value and never came back to fill. Bought the first shallow dip and let the target do the work.",
  "Range was clear by 10:30, so I traded the edges and ignored the middle. Quiet, repeatable day.",
  "Volume dried up into the level and the turn was clean. Entry was a little late but still inside the plan.",
];
const LOSS_NOTES = [
  "Expected a trend day and got a range. Stopped out before the idea was clearly wrong, then the level held after all.",
  "The breakout had no volume behind it. I saw that and took it anyway because I wanted a trade.",
  "Read the direction correctly, but the stop sat right under the obvious low and was swept before the move.",
  "Kept trading into the last hour, which nothing on the plan covered.",
  "Clean loss. The setup was there, the level failed, and I was out at the stop.",
  "A data release pushed price through my level. Should have been flat ten minutes earlier.",
  "Two-sided morning with no real direction. I kept looking for a trend that was not there.",
  "Right idea, wrong time. Price came back to my entry an hour after the stop was hit.",
  "Entered on the first touch instead of waiting for the reaction. The level gave way straight after.",
];
const FLAT_NOTES = [
  "No follow-through either way. Got out near the entry once it stalled.",
  "Quiet session, inside yesterday's range the whole way. Small result and no regrets.",
  "Nothing on the watchlist reached its level. Took one probe, saw no interest and closed it.",
];
const WIN_LESSONS = [
  "Waiting for the second test costs a few ticks and avoids most of the bad entries.",
  "One clip, one stop, no adjusting. Easier to hold and easier to review.",
  "Write the exit level down before entering. It was the reason I stayed in.",
  "Sitting out the open is a position too.",
  "Keep size the same after a good morning.",
  "The best entries this month all came after a wait. Keep the first half hour clear.",
  "Marking levels the night before saves the first ten minutes of the session.",
];
const LOSS_LESSONS = [
  "If the first pullback fails, stand aside for thirty minutes before trying again.",
  "No volume, no breakout trade. Put it on the checklist.",
  "Place the stop where the idea is wrong, then size from there.",
  "Stop at two losses. The third entry is never the same quality.",
  "Check the calendar for releases before the session, not during it.",
  "A level needs a reaction before it counts. Touching it is not enough.",
];

export function buildSample(now = new Date(), seed = SEED): Pick<Workspace, "accounts" | "trades" | "journal"> {
  const days = tradingDays(zonedKey(now, DEFAULT_ZONE), TRADING_DAYS);
  const cutoff = zonedTime(now, DEFAULT_ZONE);
  const trades: Trade[] = [];
  const journal: Record<DayKey, JournalEntry> = {};
  const used = new Map<readonly string[], number>();
  const nextFrom = (list: readonly string[]) => {
    const i = used.get(list) ?? 0;
    used.set(list, i + 1);
    return list[i % list.length];
  };

  days.forEach((day, i) => {
    const p = i / (days.length - 1);
    const ph = phase(p);
    // The sample opens on its dollar accounts, so the journal talks about those.
    let dayR = 0;
    let euroR = 0;
    let dollarTrades = 0;
    let dayTrades = 0;
    let slips = 0;

    BOOKS.forEach((book, b) => {
      const rand = rng(seed + i * 7_919 + b * 104_729);
      if (rand() > book.activity) return;
      const n = 1 + Math.floor(rand() ** 1.5 * book.maxPerDay);
      let minute = 9 * 60 + 33 + Math.floor(rand() * 70);
      let lostLast = false;

      for (let k = 0; k < n; k++) {
        const inst = pick(book.instruments, rand() ** 1.25);
        const setup = pick(book.setups, rand());
        const side = rand() < 0.57 ? "long" : "short";
        const planned = rand() < ph.plan;
        const winChance = ph.win + (SETUP_EDGE[setup] ?? 0) - (planned ? 0 : 0.15);

        let target: number;
        if (rand() < 0.07) target = rand() * 0.1 - 0.02;
        else if (rand() < winChance)
          target = 0.55 + 2.4 * rand() ** 1.55 + (rand() < 0.07 ? 1.5 : 0);
        else {
          const u = rand();
          if (u < 0.7) target = -(0.93 + rand() * 0.1);
          else if (u < 0.91) target = -(0.35 + rand() * 0.42);
          else target = -(1.12 + rand() * 0.5);
        }

        const drift =
          1 + 0.07 * Math.sin(i / 41 + b) + 0.03 * Math.sin(i / 9 + k + b * 2) + (rand() - 0.5) * 0.012;
        const snap = (v: number) => Math.round(v / inst.tick) * inst.tick;
        const round = (v: number) => Number(v.toFixed(inst.tick < 0.1 ? 2 : inst.tick < 1 ? 2 : 0));
        const distance = snap(inst.stop[0] + rand() * (inst.stop[1] - inst.stop[0]));
        const dir = side === "long" ? 1 : -1;
        const entry = round(snap(inst.base * (0.92 + 0.08 * p) * drift));
        const stop = round(entry - dir * distance);
        const exit = round(entry + dir * snap(distance * target));
        const quantity = Math.max(1, Math.round((book.risk * (0.9 + 0.25 * p)) / (distance * inst.pointValue)));

        const extra = rng(seed * 7 + i * 1_013 + b * 7_919 + k * 31);
        const mistakes: string[] = [];
        if (target < -1.1) mistakes.push("Moved the stop");
        else if (!planned && rand() < 0.8)
          mistakes.push(lostLast ? "Revenge trade" : rand() < 0.5 ? "Not in the plan" : "Chased the entry");
        else if (rand() < ph.slip)
          mistakes.push(target > 0 && target < 1 ? "Closed too early" : pick(["Entered early", "Held past plan", "Oversized"], rand()));

        const swing = rand() < book.swing;
        const hold = 4 + Math.floor(rand() ** 1.6 * 82);
        const closeMinute = Math.min(15 * 60 + 57, minute + hold);
        const openedAt = swing
          ? clock(days[Math.max(0, i - 1 - Math.floor(rand() * 5))], 10 * 60 + Math.floor(rand() * 320))
          : clock(day, minute);
        const closedAt = clock(day, closeMinute);
        minute = Math.min(15 * 60 + 40, closeMinute + 6 + Math.floor(rand() * 74));
        if (closedAt > cutoff) continue;

        trades.push({
          id: `s-${i}-${b}-${k}`,
          accountId: book.account.id,
          symbol: inst.symbol,
          side,
          setup,
          openedAt,
          closedAt,
          quantity,
          pointValue: inst.pointValue,
          entry,
          exit,
          stop,
          fees: Math.round(book.fee(quantity) * 100) / 100,
          followedPlan: planned,
          mistakes,
          // Drawn from their own stream, so the trade itself is unaffected.
          takeProfit: extra() < 0.7 && target > 0.3 ? round(entry + dir * snap(distance * (1.4 + extra() * 1.2))) : undefined,
          feelings: (() => {
            if (extra() > 0.62) return undefined;
            const first = pick(FEELINGS, extra());
            const second = extra() < 0.3 ? pick(FEELINGS, extra()) : "";
            return [...new Set([first, second].filter(Boolean))];
          })(),
        });
        if (book.account.currency === "USD") {
          dayR += target;
          dollarTrades++;
        } else euroR += target;
        dayTrades++;
        slips += mistakes.length + (planned ? 0 : 1);
        lostLast = target < -0.1;
      }
    });

    const rand = rng(seed * 3 + i * 6_151);
    const recent = i >= days.length - 6;
    if (!dayTrades || (!recent && rand() > 0.62)) return;
    if (!dollarTrades) dayR = euroR;
    const mood: Emotion =
      dayR > 0.3
        ? pick(["Calm", "Focused", "Confident", "Focused"] as const, rand())
        : dayR < -0.3
          ? pick(slips ? (["Impatient", "Frustrated", "Anxious"] as const) : (["Calm", "Focused", "Tired"] as const), rand())
          : pick(["Calm", "Tired", "Impatient"] as const, rand());
    journal[day] = {
      day,
      bias: pick(["Bullish", "Bullish", "Neutral", "Bearish"] as const, rand()) as Bias,
      emotion: mood,
      discipline: Math.max(3, Math.min(10, 9 - slips * 2 + Math.round(rand() * 1.4))),
      analysis: nextFrom(dayR > 0.3 ? WIN_NOTES : dayR < -0.3 ? LOSS_NOTES : FLAT_NOTES),
      lessons: nextFrom(dayR < -0.3 ? LOSS_LESSONS : WIN_LESSONS),
    };
  });

  // One position still running, so the log has an open trade to show.
  const opened = days[days.length - 3];
  trades.push({
    id: "s-open",
    accountId: "stocks",
    symbol: "AMD",
    side: "long",
    setup: "Trend pullback",
    openedAt: `${opened}T14:20`,
    closedAt: null,
    quantity: 90,
    pointValue: 1,
    entry: 214.35,
    exit: null,
    stop: 210.9,
    fees: 1.9,
    followedPlan: true,
    mistakes: [],
  });

  return { accounts: BOOKS.map((b) => b.account), trades, journal };
}

/** The sample opens on its two dollar accounts, so money totals can be added. */
export const SAMPLE_VIEW = "/dashboard?account=futures&account=stocks";
