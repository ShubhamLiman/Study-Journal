// Tracer for "House Robber II": the houses stand in a circle, so the plain House Robber runs twice, once without the
// last house and once without the first. No browser APIs.

import { parseNumbers } from "./numbers.js";

const MAX_COUNT = 20;
const MAX_MONEY = 1000;
const EXAMPLE = "[2, 7, 9, 3, 1]";

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const LINES = {
  one: { go: 2, rust: 3, python: 2, java: 6 }, //      if len(nums) == 1
  oneRet: { go: 3, rust: 4, python: 3, java: 7 }, //   return nums[0]
  noLast: { go: 5, rust: 6, python: 4, java: 9 }, //   noLast := robRow(nums[:len(nums)-1])
  noFirst: { go: 6, rust: 7, python: 5, java: 10 }, // noFirst := robRow(nums[1:])
  best: { go: 7, rust: 8, python: 6, java: 11 }, //    return max(noLast, noFirst)
  rowOne: { go: 11, rust: 12, python: 9, java: 15 }, //    if len(row) == 1
  rowOneRet: { go: 12, rust: 13, python: 10, java: 16 }, // return row[0]
  rob0: { go: 14, rust: 15, python: 11, java: 18 }, //     rob0 := row[0]
  rob1: { go: 15, rust: 16, python: 12, java: 19 }, //     rob1 := max(row[0], row[1])
  loop: { go: 16, rust: 17, python: 13, java: 20 }, //     for i := 2; i < len(row); i++
  curr: { go: 17, rust: 18, python: 14, java: 21 }, //     curr := max(rob0+row[i], rob1)
  move: { go: 18, rust: 19, python: 15, java: 23 }, //     rob0, rob1 = rob1, curr
  rowRet: { go: 20, rust: 21, python: 16, java: 25 }, //   return rob1
};

function run({ nums }) {
  const steps = [];
  const n = nums.length;
  const known = {}; // what rob already has: noLast, then noFirst

  // houses: the marked houses of the circle; view: inside robRow, its row and the results so far take the circle's place
  const push = (lines, explain, { houses = [], check, view, vars = {}, returned = null } = {}) => {
    const step = { lines: { ...lines }, explain, vars: { ...known, ...vars } };
    if (check) step.check = check;
    step.structures = view
      ? [
        { kind: "array", name: view.name, values: [...view.row], highlight: [...view.at] },
        { kind: "array", name: "most money up to here", values: [...view.best], pointers: { ...view.pointers }, highlight: [...view.hl] },
      ]
      : [{ kind: "array", name: "nums, in a circle", values: [...nums], highlight: [...houses] }];
    step.returned = returned;
    steps.push(step);
  };

  // The plain House Robber on the houses from "from" to "to" (not included). Gives the most money and the houses for it.
  const robRow = (from, to) => {
    const row = nums.slice(from, to);
    const name = row.length === 1 ? `row: house ${from}` : `row: houses ${from} to ${to - 1}`;
    const best = [];
    const picks = [];
    const show = (lines, explain, { i, curr, check, at = [], hl = [] } = {}) => {
      const last = best.length - 1;
      const pointers = last < 0 ? {} : last === 0 ? { rob0: 0 } : { rob0: last - 1, rob1: last };
      const vars = Object.fromEntries(Object.entries(pointers).map(([name, k]) => [name, best[k]]));
      if (i !== undefined) vars.i = i;
      if (curr !== undefined) vars.curr = curr;
      push(lines, explain, { check, vars, view: { name, row, best, pointers, at, hl } });
    };

    const single = row.length === 1;
    show(LINES.rowOne, single ? "Only one house is left in this row." : `This row has ${row.length} houses. It has two ends, so it is the plain House Robber.`, { check: { expr: `${row.length} == 1`, value: single } });
    if (single) {
      show(LINES.rowOneRet, `Rob it: ${row[0]}.`, { at: [0] });
      return { total: row[0], chosen: [from] };
    }
    best.push(row[0]);
    picks.push([0]);
    show(LINES.rob0, `With the first house of the row alone, the most is ${row[0]}.`, { at: [0], hl: [0] });
    const second = row[1] > row[0];
    best.push(second ? row[1] : row[0]);
    picks.push(second ? [1] : [0]);
    show(LINES.rob1, `The first two are neighbours, so take only one: ${row[0] === row[1] ? `both hold ${row[0]}` : `the bigger is ${best[1]}`}.`, { at: [0, 1], hl: [1] });
    for (let i = 2; i < row.length; i++) {
      show(LINES.loop, `Next: row[${i}], with ${row[i]} inside. That is house ${i + from}.`, { i, at: [i], check: { expr: `${i} < ${row.length}`, value: true } });
      const take = best[i - 2] + row[i];
      const leave = best[i - 1];
      const curr = Math.max(take, leave);
      show(LINES.curr, `Take it: ${best[i - 2]} + ${row[i]} = ${take}. Leave it: ${leave}. ${take === leave ? "Both are the same." : take > leave ? "Taking it is better." : "Leaving it is better."}`, { i, curr, at: [i], hl: [i - 2, i - 1] });
      best.push(curr);
      picks.push(take > leave ? [...picks[i - 2], i] : picks[i - 1]);
      show(LINES.move, `The most up to here is ${curr}. Move both names one house on.`, { i, curr, at: [i], hl: [i] });
    }
    show(LINES.loop, "There are no more houses in this row.", { check: { expr: `${row.length} < ${row.length}`, value: false } });
    const chosen = picks.at(-1);
    show(LINES.rowRet, `The best for this row is ${best.at(-1)}, from the marked house${chosen.length > 1 ? "s" : ""}.`, { at: chosen, hl: [row.length - 1] });
    return { total: best.at(-1), chosen: chosen.map((k) => k + from) };
  };

  push(LINES.one, n === 1 ? "There is only one house." : `There are ${n} houses, and house ${n - 1} is next to house 0.`, { check: { expr: `${n} == 1`, value: n === 1 }, houses: n === 1 ? [0] : [0, n - 1] });
  if (n === 1) {
    push(LINES.oneRet, `Rob it, and return ${nums[0]}.`, { houses: [0], returned: nums[0] });
    return { label: `[${nums[0]}]  →  ${nums[0]}`, steps };
  }
  const all = nums.map((_, k) => k);
  push(LINES.noLast, `First try: forget house ${n - 1}. Then house 0 has no neighbour on that side.`, { houses: all.slice(0, -1) });
  const a = robRow(0, n - 1);
  known.noLast = a.total;
  push(LINES.noFirst, `Second try: keep house ${n - 1}, and forget house 0.`, { houses: all.slice(1) });
  const b = robRow(1, n);
  known.noFirst = b.total;
  const win = a.total >= b.total ? a : b;
  push(LINES.best, `${a.total === b.total ? `Both tries give ${a.total}` : `The bigger of ${a.total} and ${b.total} is ${win.total}`}. The marked house${win.chosen.length > 1 ? "s give" : " gives"} it.`, { houses: win.chosen, returned: win.total });
  return { label: `[${nums.join(", ")}]  →  ${win.total}`, steps };
}

export const houseRobberIITracer = {
  inputName: "nums",
  placeholder: EXAMPLE,
  hint: `1 to ${MAX_COUNT} amounts from 0 to ${MAX_MONEY}, one for each house in the circle, e.g. ${EXAMPLE}`,
  parse: (text) => parseNumbers(text, { name: "nums", one: "house", min: 1, max: MAX_COUNT, top: MAX_MONEY, example: EXAMPLE }),
  run,
};
