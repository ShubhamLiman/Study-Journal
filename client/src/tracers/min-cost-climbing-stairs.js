// Tracer for "Min Cost Climbing Stairs": the cheapest way to reach each place, from the bottom up. The code keeps
// only the last two answers, reach2 and reach1; the drawing shows all of them. No browser APIs.

import { parseNumbers } from "./numbers.js";

const MAX_COUNT = 20;
const MAX_COST = 999;
const EXAMPLE = "[10, 15, 20]";

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const LINES = {
  start: { go: 2, rust: 2, python: 2, java: 4 }, // reach2, reach1 := 0, 0
  loop: { go: 3, rust: 3, python: 3, java: 5 }, //  for i := 2; i <= len(cost); i++
  curr: { go: 4, rust: 4, python: 4, java: 6 }, //  curr := min(reach1+cost[i-1], reach2+cost[i-2])
  move: { go: 5, rust: 6, python: 6, java: 9 }, //  reach2, reach1 = reach1, curr
  ret: { go: 7, rust: 8, python: 7, java: 11 }, //  return reach1
};

function run({ cost }) {
  const steps = [];
  const n = cost.length;
  const reach = []; // the cheapest total to stand on each place; only for the drawing
  const from = []; // the step that was paid for just before it
  let at = null; // the place that reach1 belongs to
  const place = (k) => (k === n ? "the top" : `step ${k}`);

  // paid: steps to highlight in cost
  const push = (lines, explain, { i, curr, check, paid = [], hl = [], returned = null } = {}) => {
    const vars = { reach2: reach[at - 1], reach1: reach[at] };
    if (i !== undefined) vars.i = i;
    if (curr !== undefined) vars.curr = curr;
    const step = { lines: { ...lines }, explain, vars };
    if (check) step.check = check;
    step.structures = [
      { kind: "array", name: "cost", values: [...cost], highlight: [...paid] },
      { kind: "array", name: "cheapest total to get here", values: [...reach], pointers: { reach2: at - 1, reach1: at }, highlight: [...hl] },
    ];
    step.returned = returned;
    steps.push(step);
  };

  reach.push(0, 0);
  from.push(null, null);
  at = 1;
  push(LINES.start, "You may start on step 0 or on step 1, so it costs nothing to get to either.", { hl: [0, 1] });

  for (let i = 2; i <= n; i++) {
    push(LINES.loop, i === n ? `Next: the top. It is place ${n}, just past the last step.` : `Next: step ${i}.`, { i, check: { expr: `${i} <= ${n}`, value: true } });
    const one = reach[i - 1] + cost[i - 1];
    const two = reach[i - 2] + cost[i - 2];
    const curr = Math.min(one, two);
    const better = one <= two ? i - 1 : i - 2;
    const end = one === two ? `Both cost ${curr}.` : `${curr} is cheaper.`;
    push(LINES.curr, `From step ${i - 1}: ${reach[i - 1]} + ${cost[i - 1]} = ${one}. From step ${i - 2}: ${reach[i - 2]} + ${cost[i - 2]} = ${two}. ${end}`, { i, curr, paid: [i - 2, i - 1] });
    reach.push(curr);
    from.push(better);
    at = i;
    push(LINES.move, `Getting to ${place(i)} costs ${curr}. Move both names one place on.`, { i, curr, hl: [i] });
  }

  push(LINES.loop, `${n + 1} is past the top, so the loop ends.`, { check: { expr: `${n + 1} <= ${n}`, value: false } });
  const paid = [];
  for (let k = from[n]; k !== null; k = from[k]) paid.unshift(k);
  const sum = paid.length > 1 ? `${paid.map((k) => cost[k]).join(" + ")} = ${reach[n]}` : `${reach[n]}`;
  push(LINES.ret, `Return the cost of the top: ${sum}. You pay for ${paid.length > 1 ? `the ${paid.length} marked steps` : `step ${paid[0]} only`}.`, { returned: reach[n], paid, hl: [n] });
  return { label: `[${cost.join(", ")}]  →  ${reach[n]}`, steps };
}

export const minCostClimbingStairsTracer = {
  inputName: "cost",
  placeholder: EXAMPLE,
  hint: `2 to ${MAX_COUNT} costs from 0 to ${MAX_COST}, one for each step, e.g. ${EXAMPLE}`,
  parse: (text) => parseNumbers(text, { name: "cost", one: "step", min: 2, max: MAX_COUNT, top: MAX_COST, example: EXAMPLE }),
  run,
};
