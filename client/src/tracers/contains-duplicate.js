// Tracer for "Contains Duplicate". This file is the TEMPLATE for every future problem's tracer:
// 1. parse(text) turns what the user typed into the arguments, or a friendly error (never throws).
// 2. run(args) simulates the Go solution line by line and records one step per executed line,
//    in exactly the format of the hand-written traces in data/problems/<slug>.json.
// Pure JavaScript, no browser APIs (the validator imports it in Node).

const MAX_COUNT = 20;
const MAX_ABS = 1_000_000_000;

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const LINES = {
  create: { go: 2, rust: 4, python: 2, java: 6 }, //   seen := make(map[int]bool)
  loop: { go: 3, rust: 5, python: 3, java: 7 }, //     for _, v := range nums
  check: { go: 4, rust: 6, python: 4, java: 8 }, //    if seen[v]
  retTrue: { go: 5, rust: 7, python: 5, java: 9 }, //  return true
  add: { go: 7, rust: 9, python: 6, java: 11 }, //     seen[v] = true
  retFalse: { go: 9, rust: 11, python: 7, java: 13 }, // return false
};

function parse(text) {
  let s = String(text ?? "").trim();
  if (!s) return { ok: false, error: "Type some whole numbers, e.g. [1, 2, 3, 1]." };

  // Optional surrounding brackets; brackets anywhere else are an error.
  if (s.startsWith("[") && s.endsWith("]")) s = s.slice(1, -1).trim();
  if (/[[\]]/.test(s)) return { ok: false, error: "Brackets must wrap the whole list, like [1, 2, 3]." };

  // Numbers separated by commas and/or spaces. Empty brackets give an empty list.
  const tokens = s === "" ? [] : s.split(/[\s,]+/).filter((t) => t !== "");
  if (tokens.length > MAX_COUNT) return { ok: false, error: `Too many numbers: the limit is ${MAX_COUNT}.` };

  const nums = [];
  for (const t of tokens) {
    if (/^[+-]?\d+\.\d*$|^[+-]?\.\d+$/.test(t)) return { ok: false, error: `Use whole numbers only: "${t}" is not one.` };
    if (!/^[+-]?\d+$/.test(t)) return { ok: false, error: `"${t}" is not a whole number.` };
    const n = Number(t);
    if (Math.abs(n) > MAX_ABS) return { ok: false, error: `"${t}" is out of range: use -1000000000 to 1000000000.` };
    nums.push(n === 0 ? 0 : n); // turns -0 into 0
  }
  return { ok: true, args: { nums } };
}

function run({ nums }) {
  const steps = [];
  const seen = []; // insertion order is kept, like the set drawn on screen

  // Records one step. Every step carries the FULL current state, never a diff.
  // i: index of the loop variable v (or null outside the loop). hlSeen: value to highlight in seen.
  const push = (lines, explain, { i = null, hlSeen = null, check, returned = null } = {}) => {
    const step = { lines: { ...lines }, explain, vars: i === null ? {} : { v: nums[i] } };
    if (check) step.check = check;
    step.structures = [
      {
        kind: "array",
        name: "nums",
        values: [...nums],
        pointers: i === null ? {} : { v: i },
        highlight: i === null ? [] : [i],
      },
      { kind: "set", name: "seen", values: [...seen], highlight: hlSeen === null ? [] : [hlSeen] },
    ];
    step.returned = returned;
    steps.push(step);
  };

  // "seen is empty" / "seen only holds 1" / "seen only holds 1, 2"
  const holds = () => (seen.length === 0 ? "seen is empty" : `seen only holds ${seen.join(", ")}`);

  push(LINES.create, "Make an empty set called seen. It will remember every value we have looked at so far.");

  for (let i = 0; i < nums.length; i++) {
    const v = nums[i];
    push(LINES.loop, `The loop picks the next number: v is ${v} (index ${i}).`, { i });

    const found = seen.includes(v);
    push(
      LINES.check,
      found
        ? `Is ${v} already in seen? Yes: we saw it earlier, so it is a duplicate.`
        : `Is ${v} already in seen? No: ${holds()}.`,
      { i, hlSeen: found ? v : null, check: { expr: `seen[${v}]`, value: found } },
    );

    if (found) {
      push(LINES.retTrue, "Return true right away. There is no need to look at the rest of the array.", {
        i,
        hlSeen: v,
        returned: true,
      });
      return { label: `nums = [${nums.join(", ")}]  →  true`, steps };
    }

    seen.push(v);
    push(LINES.add, `Remember ${v} by adding it to seen.`, { i, hlSeen: v });
  }

  // Loop finished without a repeat.
  push(
    LINES.loop,
    nums.length === 0
      ? "There are no numbers, so the loop has nothing to do."
      : "No numbers are left, so the loop is finished.",
  );
  push(LINES.retFalse, "We never met a repeated value, so return false.", { returned: false });
  return { label: `nums = [${nums.join(", ")}]  →  false`, steps };
}

export const containsDuplicateTracer = {
  inputName: "nums",
  placeholder: "[1, 2, 3, 1]",
  hint: "Up to 20 integers, e.g. [5, 3, 5] or 5 3 5",
  parse,
  run,
};
