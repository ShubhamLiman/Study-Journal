// Tracers for "Two Sum", one per approach: brute force, a map in two passes and a map in one pass.
// All take the same input, so the page can play the same numbers with each approach.
// Pure JavaScript, no browser APIs (the validator imports it in Node).

const MAX_COUNT = 8; // all cells of nums stay visible, and brute force stays under 85 steps
const MAX_ABS = 1_000_000_000;

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const BRUTE = {
  start: { go: 1, rust: 1, python: 1, java: 2 }, //      func twoSum(nums []int, target int) []int
  loopI: { go: 2, rust: 2, python: 2, java: 3 }, //      for i := 0; i < len(nums); i++
  need: { go: 3, rust: 3, python: 3, java: 4 }, //       need := target - nums[i]
  loopJ: { go: 4, rust: 4, python: 4, java: 5 }, //      for j := i + 1; j < len(nums); j++
  check: { go: 5, rust: 5, python: 5, java: 6 }, //      if nums[j] == need
  found: { go: 6, rust: 6, python: 6, java: 7 }, //      return []int{i, j}
  none: { go: 10, rust: 10, python: 7, java: 11 }, //    return nil
};
const MAP = {
  start: { go: 1, rust: 3, python: 1, java: 5 }, //      func twoSum(nums []int, target int) []int
  create: { go: 2, rust: 4, python: 2, java: 6 }, //     index := make(map[int]int)
  loop1: { go: 3, rust: 5, python: 3, java: 7 }, //      for i, v := range nums
  store: { go: 4, rust: 6, python: 4, java: 8 }, //      index[v] = i
  loop2: { go: 6, rust: 8, python: 5, java: 10 }, //      for i, v := range nums
  need: { go: 7, rust: 9, python: 6, java: 11 }, //      need := target - v
  lookup: { go: 8, rust: 10, python: 7, java: 12 }, //   if j, ok := index[need]; ok
  self: { go: 9, rust: 11, python: 8, java: 13 }, //     if j != i
  found: { go: 10, rust: 12, python: 9, java: 14 }, //   return []int{i, j}
  none: { go: 14, rust: 16, python: 10, java: 18 }, //   return nil
};
const ONE = {
  start: { go: 1, rust: 3, python: 1, java: 5 }, //      func twoSum(nums []int, target int) []int
  create: { go: 2, rust: 4, python: 2, java: 6 }, //     index := make(map[int]int)
  loop: { go: 3, rust: 5, python: 3, java: 7 }, //       for i, v := range nums
  need: { go: 4, rust: 6, python: 4, java: 8 }, //       need := target - v
  lookup: { go: 5, rust: 7, python: 5, java: 9 }, //     if j, ok := index[need]; ok
  found: { go: 6, rust: 8, python: 6, java: 10 }, //     return []int{j, i}
  store: { go: 8, rust: 10, python: 7, java: 12 }, //    index[v] = i
  none: { go: 10, rust: 12, python: 8, java: 14 }, //    return nil
};

const EXAMPLE = "[3, 2, 4], 6";

function wholeNumber(t) {
  if (/^[+-]?\d+\.\d*$|^[+-]?\.\d+$/.test(t)) return { error: `Use whole numbers only: "${t}" is not one.` };
  if (!/^[+-]?\d+$/.test(t)) return { error: `"${t}" is not a whole number.` };
  const n = Number(t);
  if (Math.abs(n) > MAX_ABS) return { error: `"${t}" is out of range: use -1000000000 to 1000000000.` };
  return { n: n === 0 ? 0 : n }; // turns -0 into 0
}

/** Accepts "[3, 2, 4], 6", "[3 2 4] 6" and "nums = [3, 2, 4], target = 6". */
function parse(text) {
  const s = String(text ?? "").trim();
  if (!s) return { ok: false, error: `Type the numbers in brackets, then the target, e.g. ${EXAMPLE}.` };
  const m = s.match(/^(?:nums\s*=\s*)?\[([^[\]]*)\]\s*[,;]?\s*(.*)$/i);
  if (!m) return { ok: false, error: `Put the numbers in brackets, then the target, like ${EXAMPLE}.` };

  const tokens = m[1].split(/[\s,]+/).filter((t) => t !== "");
  if (tokens.length < 2) return { ok: false, error: "Give at least two numbers inside the brackets." };
  if (tokens.length > MAX_COUNT) return { ok: false, error: `Too many numbers: the limit is ${MAX_COUNT}.` };
  const nums = [];
  for (const t of tokens) {
    const r = wholeNumber(t);
    if (r.error) return { ok: false, error: r.error };
    nums.push(r.n);
  }

  const rest = m[2].replace(/^target\s*=\s*/i, "").trim();
  if (!rest) return { ok: false, error: `The target is missing: add it after the brackets, like ${EXAMPLE}.` };
  const r = wholeNumber(rest);
  if (r.error) return { ok: false, error: r.error };
  return { ok: true, args: { nums, target: r.n } };
}

const label = (nums, target, result) => `[${nums.join(", ")}], ${target}  →  [${result.join(", ")}]`;
// "9 - 2", "2 - (-3)"
const minus = (a, b) => `${a} - ${b < 0 ? `(${b})` : b}`;

const numsArray = (nums, pointers) => ({
  kind: "array",
  name: "nums",
  values: [...nums],
  pointers: { ...pointers },
  highlight: [...new Set(Object.values(pointers))].sort((a, b) => a - b),
});

function runBrute({ nums, target }) {
  const steps = [];
  // Every step carries the full state: the variables that exist now, and where i and j point.
  const push = (lines, explain, { i, need, j, check, returned = null } = {}) => {
    const vars = { target };
    const pointers = {};
    if (i !== undefined) { vars.i = i; pointers.i = i; }
    if (need !== undefined) vars.need = need;
    if (j !== undefined) { vars.j = j; pointers.j = j; }
    const step = { lines: { ...lines }, explain, vars };
    if (check) step.check = check;
    step.structures = [numsArray(nums, pointers)];
    step.returned = returned;
    steps.push(step);
  };

  push(BRUTE.start, `Find two numbers in nums that add up to ${target}, and return their indices.`);
  for (let i = 0; i < nums.length; i++) {
    push(BRUTE.loopI, `Take the number at index ${i}: it is ${nums[i]}.`, { i });
    const need = target - nums[i];
    push(BRUTE.need, `Its partner must be ${minus(target, nums[i])} = ${need}.`, { i, need });
    for (let j = i + 1; j < nums.length; j++) {
      push(BRUTE.loopJ, j === i + 1 ? `Search to the right of it, starting at index ${j}.` : `Move on to index ${j}.`, { i, need, j });
      const hit = nums[j] === need;
      push(BRUTE.check, hit ? `We need ${need}, and this is ${nums[j]}: found it.` : `We need ${need}, but this is ${nums[j]}. No match.`, {
        i, need, j, check: { expr: `nums[${j}] == ${need}`, value: hit },
      });
      if (hit) {
        push(BRUTE.found, `${nums[i]} + ${nums[j]} = ${target}, so return the indices ${i} and ${j}.`, { i, need, j, returned: [i, j] });
        return { label: label(nums, target, [i, j]), steps };
      }
    }
    push(BRUTE.loopJ, i === nums.length - 1
      ? "There is nothing to the right of the last number."
      : `No numbers are left to the right, so ${nums[i]} has no partner.`, { i, need });
  }
  push(BRUTE.loopI, "Every pair has been tried.");
  push(BRUTE.none, "The puzzle promises an answer, but this input has none. Return an empty result.", { returned: [] });
  return { label: label(nums, target, []), steps };
}

// Collects the steps of an approach with a map. Every step carries the full state; the map is drawn
// from the step that creates it. hlKey: the key of the map to highlight.
function mapRecorder(nums, target) {
  const steps = [];
  const index = new Map(); // value -> index
  let created = false;
  const push = (lines, explain, { i, need, j, hlKey, check, returned = null } = {}) => {
    const vars = { target };
    const pointers = {};
    if (i !== undefined) { vars.i = i; vars.v = nums[i]; pointers.i = i; }
    if (need !== undefined) vars.need = need;
    if (j !== undefined) { vars.j = j; pointers.j = j; }
    const step = { lines: { ...lines }, explain, vars };
    if (check) step.check = check;
    step.structures = [numsArray(nums, pointers)];
    if (created) step.structures.push({ kind: "map", name: "index", entries: [...index], highlight: hlKey === undefined ? [] : [hlKey] });
    step.returned = returned;
    steps.push(step);
  };
  return { steps, index, push, create: () => { created = true; } };
}

function runMap({ nums, target }) {
  const { steps, index, push, create } = mapRecorder(nums, target);
  push(MAP.start, `Find two numbers in nums that add up to ${target}, and return their indices.`);
  create();
  push(MAP.create, "Make an empty map called index. It will remember where each number is.");
  for (let i = 0; i < nums.length; i++) {
    const v = nums[i];
    push(MAP.loop1, `First pass: the number at index ${i} is ${v}.`, { i });
    const before = index.get(v);
    index.set(v, i);
    push(MAP.store, before === undefined
      ? `Write down that ${v} is at index ${i}.`
      : `${v} is already in the map, at index ${before}. The new index ${i} replaces it.`, { i, hlKey: v });
  }
  push(MAP.loop1, "The first pass is done. The map now knows where every number is.");

  for (let i = 0; i < nums.length; i++) {
    const v = nums[i];
    push(MAP.loop2, `Second pass: take ${v}, at index ${i}.`, { i });
    const need = target - v;
    push(MAP.need, `Its partner must be ${minus(target, v)} = ${need}.`, { i, need });
    const j = index.get(need);
    const hit = j !== undefined;
    push(MAP.lookup, hit ? `Is ${need} in the map? Yes, at index ${j}. No searching needed.` : `Is ${need} in the map? No, so ${v} has no partner.`, {
      i, need, j, hlKey: hit ? need : undefined, check: { expr: `index has ${need}`, value: hit },
    });
    if (!hit) continue;
    const other = j !== i;
    push(MAP.self, other
      ? `Index ${j} is not index ${i}, so these are two different elements.`
      : `Index ${j} is ${v} itself. One element may not be used twice, so go on.`, {
      i, need, j, hlKey: need, check: { expr: `${j} != ${i}`, value: other },
    });
    if (!other) continue;
    push(MAP.found, `${v} + ${need} = ${target}, so return the indices ${i} and ${j}.`, { i, need, j, hlKey: need, returned: [i, j] });
    return { label: label(nums, target, [i, j]), steps };
  }
  push(MAP.loop2, "No numbers are left, so the second pass is done.");
  push(MAP.none, "The puzzle promises an answer, but this input has none. Return an empty result.", { returned: [] });
  return { label: label(nums, target, []), steps };
}

function runOnePass({ nums, target }) {
  const { steps, index, push, create } = mapRecorder(nums, target);
  push(ONE.start, `Find two numbers in nums that add up to ${target}, and return their indices.`);
  create();
  push(ONE.create, "Make an empty map called index. It will remember the numbers we have passed.");
  for (let i = 0; i < nums.length; i++) {
    const v = nums[i];
    push(ONE.loop, `Take ${v}, at index ${i}.`, { i });
    const need = target - v;
    push(ONE.need, `Its partner must be ${minus(target, v)} = ${need}.`, { i, need });
    const j = index.get(need);
    const hit = j !== undefined;
    push(ONE.lookup, hit
      ? `Is ${need} in the map? Yes, we passed it at index ${j}.`
      : need === v
        ? `Is ${need} in the map? No: this ${v} itself is not in there yet.`
        : i === 0
          ? `Is ${need} in the map? No, the map is still empty.`
          : `Is ${need} in the map? No, we have not passed a ${need} so far.`, {
      i, need, j, hlKey: hit ? need : undefined, check: { expr: `index has ${need}`, value: hit },
    });
    if (hit) {
      push(ONE.found, `${need} + ${v} = ${target}, so return the indices ${j} and ${i}.`, { i, need, j, hlKey: need, returned: [j, i] });
      return { label: label(nums, target, [j, i]), steps };
    }
    const before = index.get(v);
    index.set(v, i);
    push(ONE.store, before === undefined
      ? `${i === 0 ? "Only now, after the lookup, write" : "Write"} down that ${v} is at index ${i}.`
      : `${v} is already in the map, at index ${before}. The new index ${i} replaces it.`, { i, need, hlKey: v });
  }
  push(ONE.loop, "No numbers are left, so every number has been looked at once.");
  push(ONE.none, "The puzzle promises an answer, but this input has none. Return an empty result.", { returned: [] });
  return { label: label(nums, target, []), steps };
}

const input = {
  inputName: "nums, target",
  placeholder: EXAMPLE,
  hint: `2 to ${MAX_COUNT} whole numbers in brackets, then the target, e.g. ${EXAMPLE}`,
  parse,
};

export const twoSumBruteTracer = { ...input, run: runBrute };
export const twoSumMapTracer = { ...input, run: runMap };
export const twoSumOnePassTracer = { ...input, run: runOnePass };
