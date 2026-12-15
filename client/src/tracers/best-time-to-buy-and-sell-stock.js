// Tracer for "Best Time to Buy and Sell Stock": sell walks through the days, buy stays on the
// cheapest day so far. Same shape as contains-duplicate.js (the template). No browser APIs.

const MAX_COUNT = 20;
const MAX_PRICE = 10_000;

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const LINES = {
  profit: { go: 2, rust: 2, python: 2, java: 3 }, //    profit := 0
  buy: { go: 3, rust: 3, python: 3, java: 4 }, //       buy := 0
  sell: { go: 4, rust: 4, python: 4, java: 5 }, //      sell := 1
  loop: { go: 5, rust: 5, python: 5, java: 6 }, //      for sell < len(prices)
  check: { go: 6, rust: 6, python: 6, java: 7 }, //     if prices[buy] < prices[sell]
  best: { go: 7, rust: 7, python: 7, java: 8 }, //      profit = max(profit, prices[sell]-prices[buy])
  move: { go: 10, rust: 11, python: 10, java: 11 }, //  buy = sell
  next: { go: 12, rust: 13, python: 11, java: 13 }, //  sell++
  ret: { go: 14, rust: 15, python: 12, java: 15 }, //   return profit
};

const EXAMPLE = "[7, 1, 5, 3, 6, 4]";

/** Accepts "[7, 1, 5]", "7 1 5" and "prices = [7, 1, 5]". */
function parse(text) {
  let s = String(text ?? "").trim().replace(/^prices\s*=\s*/i, "");
  if (!s) return { ok: false, error: `Type the price of each day, e.g. ${EXAMPLE}.` };

  // Optional surrounding brackets; brackets anywhere else are an error.
  if (s.startsWith("[") && s.endsWith("]")) s = s.slice(1, -1).trim();
  if (/[[\]]/.test(s)) return { ok: false, error: `Brackets must wrap the whole list, like ${EXAMPLE}.` };

  const tokens = s.split(/[\s,]+/).filter((t) => t !== "");
  if (tokens.length === 0) return { ok: false, error: "Give at least one price." };
  if (tokens.length > MAX_COUNT) return { ok: false, error: `Too many prices: the limit is ${MAX_COUNT} days.` };

  const prices = [];
  for (const t of tokens) {
    if (/^[+-]?\d+\.\d*$|^[+-]?\.\d+$/.test(t)) return { ok: false, error: `Use whole numbers only: "${t}" is not one.` };
    if (!/^[+-]?\d+$/.test(t)) return { ok: false, error: `"${t}" is not a whole number.` };
    const n = Number(t);
    if (n < 0 || n > MAX_PRICE) return { ok: false, error: `"${t}" is out of range: a price is from 0 to ${MAX_PRICE}.` };
    prices.push(n === 0 ? 0 : n); // turns -0 into 0
  }
  return { ok: true, args: { prices } };
}

function run({ prices }) {
  const steps = [];
  const n = prices.length;
  let profit = null; // null until the line that creates it has run
  let buy = null;
  let sell = null;
  let best = null; // [buy day, sell day] of the best trade, only for the last drawing; the code keeps just the profit

  // Records one step. Every step carries the FULL current state, never a diff.
  // hl: days to highlight; compare: the two days whose prices are compared in the drawing.
  const push = (lines, explain, { hl = [], compare, check, returned = null } = {}) => {
    const vars = {};
    const pointers = {};
    if (profit !== null) vars.profit = profit;
    if (buy !== null) vars.buy = pointers.buy = buy;
    if (sell !== null) vars.sell = sell;
    if (sell !== null && sell < n) pointers.sell = sell; // past the last day there is nothing to point at
    const step = { lines: { ...lines }, explain, vars };
    if (check) step.check = check;
    const bars = {
      kind: "bars",
      name: "prices",
      values: [...prices],
      labels: { value: "price", index: "day" },
      pointers,
      highlight: [...hl],
    };
    if (compare) bars.compare = [...compare];
    step.structures = [bars];
    step.returned = returned;
    steps.push(step);
  };

  profit = 0;
  push(LINES.profit, "The best profit so far is 0, because nothing is bought yet.");
  buy = 0;
  push(LINES.buy, `Start by buying on day 0, at a price of ${prices[0]}.`, { hl: [0] });
  sell = 1;
  push(LINES.sell, n === 1
    ? "The first day to sell would be day 1, but there is only day 0."
    : "The first day to sell is day 1, the day after buying.", { hl: n === 1 ? [] : [1] });

  while (sell < n) {
    const low = prices[buy];
    const now = prices[sell];
    push(LINES.loop, `Is there a day ${sell}? Yes, and its price is ${now}.`, { hl: [sell], check: { expr: `${sell} < ${n}`, value: true } });

    const gain = low < now;
    push(LINES.check, `Is ${low} less than ${now}? ${gain ? "Yes, so selling here makes a profit." : "No, so selling here makes no profit."}`, {
      hl: [buy, sell],
      compare: [buy, sell],
      check: { expr: `${low} < ${now}`, value: gain },
    });

    if (gain) {
      const made = now - low;
      const before = profit;
      if (made > before) {
        profit = made;
        best = [buy, sell];
      }
      push(LINES.best, `${now} - ${low} = ${made}. ${made > before ? `That beats ${before}, so ${made} is the new best.` : `The best is still ${before}.`}`, {
        hl: [buy, sell],
        compare: [buy, sell],
      });
    } else {
      buy = sell;
      push(LINES.move, now < low
        ? `${now} is the lowest price so far, so from now on buy on day ${buy}.`
        : `The price is the same, so buying on day ${buy} is just as good. Move buy there.`, { hl: [buy] });
    }

    sell++;
    push(LINES.next, sell < n ? `Move sell to day ${sell}.` : `Move sell to day ${sell}. That is past the last day.`, { hl: sell < n ? [sell] : [] });
  }

  push(LINES.loop, `Is there a day ${sell}? No, so there are no more days to sell on.`, { check: { expr: `${sell} < ${n}`, value: false } });
  push(LINES.ret, best
    ? `Return the best profit: ${profit}. It came from buying at ${prices[best[0]]} and selling at ${prices[best[1]]}.`
    : "No trade makes a profit, so return 0.", {
    returned: profit,
    ...(best && { hl: best, compare: best }),
  });
  return { label: `[${prices.join(", ")}]  →  ${profit}`, steps };
}

export const bestTimeToBuyAndSellStockTracer = {
  inputName: "prices",
  placeholder: EXAMPLE,
  hint: `Up to ${MAX_COUNT} prices from 0 to ${MAX_PRICE}, one for each day, e.g. [3, 8, 1, 5]`,
  parse,
  run,
};
