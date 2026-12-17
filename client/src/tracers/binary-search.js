// Tracer for "Binary Search": look at the middle value, then keep only the half that can hold the target.
// Same shape as contains-duplicate.js (the template). No browser APIs.

const MAX_COUNT = 16; // all values stay readable side by side, in at most 5 rounds
const MIN = -99; // three characters at most, so that 16 cells fit
const MAX = 999;

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const LINES = {
  p1: { go: 2, rust: 2, python: 2, java: 3 }, //          p1 := 0
  p2: { go: 3, rust: 3, python: 3, java: 4 }, //          p2 := len(nums) - 1
  loop: { go: 4, rust: 4, python: 4, java: 5 }, //        for p1 <= p2
  mid: { go: 5, rust: 5, python: 5, java: 6 }, //         mid := p1 + (p2-p1)/2
  equal: { go: 6, rust: 6, python: 6, java: 7 }, //       if nums[mid] == target
  found: { go: 7, rust: 7, python: 7, java: 8 }, //       return mid
  smaller: { go: 9, rust: 9, python: 8, java: 10 }, //    if nums[mid] < target
  right: { go: 10, rust: 10, python: 9, java: 11 }, //    p1 = mid + 1
  left: { go: 12, rust: 12, python: 11, java: 13 }, //    p2 = mid - 1
  none: { go: 15, rust: 15, python: 12, java: 16 }, //    return -1
};

const EXAMPLE = "[-1, 0, 3, 5, 9, 12], 9";

function wholeNumber(t) {
  if (/^[+-]?\d+\.\d*$|^[+-]?\.\d+$/.test(t)) return { error: `Use whole numbers only: "${t}" is not one.` };
  if (!/^[+-]?\d+$/.test(t)) return { error: `"${t}" is not a whole number.` };
  const n = Number(t);
  if (n < MIN || n > MAX) return { error: `"${t}" is out of range: use ${MIN} to ${MAX}.` };
  return { n: n === 0 ? 0 : n }; // turns -0 into 0
}

/** Accepts "[1, 3, 5], 3", "[1 3 5] 3" and "nums = [1, 3, 5], target = 3". The list must be sorted. */
function parse(text) {
  const s = String(text ?? "").trim();
  if (!s) return { ok: false, error: `Type the sorted numbers in brackets, then the target, e.g. ${EXAMPLE}.` };
  const m = s.match(/^(?:nums\s*=\s*)?\[([^[\]]*)\]\s*[,;]?\s*(.*)$/i);
  if (!m) return { ok: false, error: `Put the numbers in brackets, then the target, like ${EXAMPLE}.` };

  const tokens = m[1].split(/[\s,]+/).filter((t) => t !== "");
  if (tokens.length < 1) return { ok: false, error: "Give at least one number inside the brackets." };
  if (tokens.length > MAX_COUNT) return { ok: false, error: `Too many numbers: the limit is ${MAX_COUNT}.` };
  const nums = [];
  for (const t of tokens) {
    const r = wholeNumber(t);
    if (r.error) return { ok: false, error: r.error };
    const before = nums[nums.length - 1];
    if (r.n === before) return { ok: false, error: `${r.n} is in the list twice: every value may be there only once.` };
    if (r.n < before) return { ok: false, error: `The list must be sorted from small to big, but ${r.n} comes after ${before}.` };
    nums.push(r.n);
  }

  const rest = m[2].replace(/^target\s*=\s*/i, "").trim();
  if (!rest) return { ok: false, error: `The target is missing: add it after the brackets, like ${EXAMPLE}.` };
  const r = wholeNumber(rest);
  if (r.error) return { ok: false, error: r.error };
  return { ok: true, args: { nums, target: r.n } };
}

const middle = (p1, p2) => p1 + Math.floor((p2 - p1) / 2);
const out = (from, to) => (from === to ? `Index ${from} is out.` : `Indices ${from} to ${to} are out.`);

/** How many rounds this run takes, so the drawing can keep room for their bars from the start. */
function countRounds(nums, target) {
  let p1 = 0;
  let p2 = nums.length - 1;
  let n = 0;
  while (p1 <= p2) {
    n += 1;
    const mid = middle(p1, p2);
    if (nums[mid] === target) break;
    if (nums[mid] < target) p1 = mid + 1;
    else p2 = mid - 1;
  }
  return n;
}

function run({ nums, target }) {
  const steps = [];
  const size = Math.max(1, countRounds(nums, target));
  const rounds = []; // the part that was still possible at the start of each round
  let p1 = null;
  let p2 = null;
  let mid = null;

  // Records one step. Every step carries the FULL current state, never a diff.
  const push = (lines, explain, { check, returned = null } = {}) => {
    const vars = {}; // target is named in the drawing, so that the chips fit on one line
    const ends = {};
    if (p1 !== null) vars.p1 = ends.p1 = p1;
    if (p2 !== null) vars.p2 = ends.p2 = p2;
    if (mid !== null) vars.mid = mid;
    const step = { lines: { ...lines }, explain, vars };
    if (check) step.check = check;
    step.structures = [{
      kind: "range", name: "nums", target, values: [...nums], ends,
      pointers: mid === null ? {} : { mid }, highlight: mid === null ? [] : [mid],
      rounds: rounds.map((r) => [...r]), size,
    }];
    step.returned = returned;
    steps.push(step);
  };
  const done = (result) => ({ label: `[${nums.join(", ")}], ${target}  →  ${result}`, steps });

  p1 = 0;
  push(LINES.p1, "p1 marks the start of the part we still search: index 0.");
  p2 = nums.length - 1;
  push(LINES.p2, `p2 marks its end: the last index, ${p2}.`);

  for (;;) {
    mid = null;
    const left = p2 - p1 + 1;
    if (left <= 0) {
      push(LINES.loop, "p1 has passed p2, so there is nothing left to search.", { check: { expr: `${p1} <= ${p2}`, value: false } });
      push(LINES.none, `${target} is not in nums: return -1.`, { returned: -1 });
      return done(-1);
    }
    rounds.push([p1, p2]);
    push(LINES.loop, left === 1 ? `One value is still possible, at index ${p1}.` : `${left} values are still possible, from index ${p1} to ${p2}.`, {
      check: { expr: `${p1} <= ${p2}`, value: true },
    });
    mid = middle(p1, p2);
    push(LINES.mid, left === 1 ? `It is also the middle: mid is ${mid}.`
      : `The middle of ${p1} and ${p2} is ${mid}${(p2 - p1) % 2 ? ` (${(p1 + p2) / 2}, rounded down)` : ""}.`);

    const v = nums[mid];
    const hit = v === target;
    push(LINES.equal, hit ? `The middle value is ${v}. That is the target.` : `The middle value is ${v}. That is not ${target}.`, {
      check: { expr: `${v} == ${target}`, value: hit },
    });
    if (hit) {
      push(LINES.found, `Found it: return its index, ${mid}.`, { returned: mid });
      return done(mid);
    }
    const smaller = v < target;
    push(LINES.smaller, smaller ? `${v} is smaller than ${target}, so ${target} can only be to the right of it.`
      : `${v} is bigger than ${target}, so ${target} can only be to the left of it.`, {
      check: { expr: `${v} < ${target}`, value: smaller },
    });
    if (smaller) {
      const from = p1;
      p1 = mid + 1;
      push(LINES.right, `Move p1 just past the middle, to ${p1}. ${out(from, mid)}`);
    } else {
      const to = p2;
      p2 = mid - 1;
      push(LINES.left, `Move p2 just before the middle, to ${p2}. ${out(mid, to)}`);
    }
  }
}

export const binarySearchTracer = {
  inputName: "nums, target",
  placeholder: EXAMPLE,
  hint: `Up to ${MAX_COUNT} sorted whole numbers (${MIN} to ${MAX}), each only once, then the target`,
  parse,
  run,
};
