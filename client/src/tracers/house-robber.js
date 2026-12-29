// Tracer for "House Robber": at every house, take it or leave it. The code keeps only the last two answers, rob0 and
// rob1; the drawing shows all of them. No browser APIs.

import { parseNumbers } from "./numbers.js";

const MAX_COUNT = 20;
const MAX_MONEY = 400;
const EXAMPLE = "[2, 7, 9, 3, 1]";

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const LINES = {
  one: { go: 2, rust: 2, python: 2, java: 3 }, //     if len(nums) == 1
  oneRet: { go: 3, rust: 3, python: 3, java: 4 }, //  return nums[0]
  rob0: { go: 5, rust: 5, python: 4, java: 6 }, //    rob0 := nums[0]
  rob1: { go: 6, rust: 6, python: 5, java: 7 }, //    rob1 := max(nums[0], nums[1])
  loop: { go: 7, rust: 7, python: 6, java: 8 }, //    for i := 2; i < len(nums); i++
  curr: { go: 8, rust: 8, python: 7, java: 9 }, //    curr := max(rob0+nums[i], rob1)
  move: { go: 9, rust: 9, python: 8, java: 11 }, //   rob0, rob1 = rob1, curr
  ret: { go: 11, rust: 11, python: 9, java: 13 }, //  return rob1
};

function run({ nums }) {
  const steps = [];
  const n = nums.length;
  const best = []; // the most money from the houses up to each one; only for the drawing
  const picks = []; // the houses that give it

  const push = (lines, explain, { i, curr, check, houses = [], hl = [], point = true, returned = null } = {}) => {
    const at = best.length - 1;
    const pointers = !point || at < 0 ? {} : at === 0 ? { rob0: 0 } : { rob0: at - 1, rob1: at };
    const vars = Object.fromEntries(Object.entries(pointers).map(([name, k]) => [name, best[k]]));
    if (i !== undefined) vars.i = i;
    if (curr !== undefined) vars.curr = curr;
    const step = { lines: { ...lines }, explain, vars };
    if (check) step.check = check;
    step.structures = [
      { kind: "array", name: "nums", values: [...nums], highlight: [...houses] },
      { kind: "array", name: "most money up to here", values: [...best], pointers, highlight: [...hl] },
    ];
    step.returned = returned;
    steps.push(step);
  };

  push(LINES.one, n === 1 ? "There is only one house." : `There are ${n} houses.`, { check: { expr: `${n} == 1`, value: n === 1 } });
  if (n === 1) {
    push(LINES.oneRet, `Rob it, and return ${nums[0]}.`, { houses: [0], returned: nums[0] });
    return { label: `[${nums[0]}]  →  ${nums[0]}`, steps };
  }

  best.push(nums[0]);
  picks.push([0]);
  push(LINES.rob0, `With house 0 alone, the most is ${nums[0]}.`, { houses: [0], hl: [0] });
  const second = nums[1] > nums[0];
  best.push(second ? nums[1] : nums[0]);
  picks.push(second ? [1] : [0]);
  push(LINES.rob1, `Houses 0 and 1 are neighbours, so take only one: ${nums[0] === nums[1] ? `both hold ${nums[0]}` : `the bigger is ${best[1]}`}.`, { houses: [0, 1], hl: [1] });

  for (let i = 2; i < n; i++) {
    push(LINES.loop, `Next: house ${i}, with ${nums[i]} inside.`, { i, houses: [i], check: { expr: `${i} < ${n}`, value: true } });
    const take = best[i - 2] + nums[i];
    const leave = best[i - 1];
    const curr = Math.max(take, leave);
    push(LINES.curr, `Take it: ${best[i - 2]} + ${nums[i]} = ${take}. Leave it: ${leave}. ${take === leave ? "Both are the same." : take > leave ? "Taking it is better." : "Leaving it is better."}`, { i, curr, houses: [i], hl: [i - 2, i - 1] });
    best.push(curr);
    picks.push(take > leave ? [...picks[i - 2], i] : picks[i - 1]);
    push(LINES.move, `The most from houses 0 to ${i} is ${curr}. Move both names one house on.`, { i, curr, houses: [i], hl: [i] });
  }

  push(LINES.loop, "There are no more houses, so the loop ends.", { check: { expr: `${Math.max(2, n)} < ${n}`, value: false } });
  const chosen = picks[n - 1];
  const total = best[n - 1];
  const sum = chosen.length > 1 ? `${chosen.map((k) => nums[k]).join(" + ")} = ${total}` : `${total}`;
  push(LINES.ret, `Return ${sum}. That is ${chosen.length > 1 ? `the ${chosen.length} marked houses` : `house ${chosen[0]} alone`}.`, { returned: total, houses: chosen, hl: [n - 1] });
  return { label: `[${nums.join(", ")}]  →  ${total}`, steps };
}

export const houseRobberTracer = {
  inputName: "nums",
  placeholder: EXAMPLE,
  hint: `1 to ${MAX_COUNT} amounts from 0 to ${MAX_MONEY}, one for each house, e.g. ${EXAMPLE}`,
  parse: (text) => parseNumbers(text, { name: "nums", one: "house", min: 1, max: MAX_COUNT, top: MAX_MONEY, example: EXAMPLE }),
  run,
};
