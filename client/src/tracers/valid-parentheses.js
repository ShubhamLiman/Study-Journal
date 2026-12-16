// Tracer for "Valid Parentheses": opening brackets go on a stack, and every closing bracket must fit
// the one on top. Same shape as contains-duplicate.js (the template). No browser APIs.

const MAX_CHARS = 16;

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const LINES = {
  pairs: { go: 2, rust: 4, python: 2, java: 7 }, //         pairs := map[byte]byte{...}
  stack: { go: 5, rust: 7, python: 3, java: 9 }, //         stack := []byte{}
  loopEnd: { go: 6, rust: 8, python: 4, java: 10 }, //      for i := 0; i < len(s); i++  (only when it ends)
  char: { go: 7, rust: 8, python: 4, java: 10 }, //         c := s[i]
  opening: { go: 8, rust: 9, python: 5, java: 11 }, //      need, closing := pairs[c]  (c is not in pairs)
  closing: { go: 8, rust: 9, python: 5, java: 15 }, //      need, closing := pairs[c]  (c is in pairs)
  push: { go: 10, rust: 11, python: 7, java: 12 }, //       stack = append(stack, c)
  check: { go: 14, rust: 14, python: 9, java: 16 }, //      if n == 0 || stack[n-1] != need
  retFalse: { go: 15, rust: 15, python: 10, java: 18 }, //  return false
  pop: { go: 17, rust: 17, python: 11, java: 20 }, //       stack = stack[:n-1]
  ret: { go: 19, rust: 19, python: 12, java: 22 }, //       return len(stack) == 0
};

const PAIRS = { ")": "(", "}": "{", "]": "[" };
const EXAMPLE = "([]){}";

/** Accepts ([]){}, "([]){}" and s = "([]){}". Only brackets; "" is the empty text. */
function parse(text) {
  let raw = String(text ?? "").trim().replace(/^s\s*=\s*/, "");
  if (!raw) return { ok: false, error: `Type some brackets, e.g. ${EXAMPLE}.` };
  const q = raw[0];
  if (raw.length >= 2 && (q === '"' || q === "'" || q === "`") && raw[raw.length - 1] === q) raw = raw.slice(1, -1);
  for (const ch of raw) {
    if (!"(){}[]".includes(ch)) {
      return { ok: false, error: ch === " " ? "Leave out the spaces: only brackets are allowed." : `Only the brackets ( ) { } [ ] are allowed: "${ch}" is not one of them.` };
    }
  }
  if (raw.length > MAX_CHARS) return { ok: false, error: `Too many brackets: the limit is ${MAX_CHARS}.` };
  return { ok: true, args: { s: raw } };
}

/** How high the stack gets in this run, so the drawing can keep that much room free from the start. */
function highest(s) {
  const open = [];
  let max = 1;
  for (const c of s) {
    if (!PAIRS[c]) max = Math.max(max, open.push(c));
    else if (open.pop() !== PAIRS[c]) break; // the run ends here
  }
  return max;
}

function run({ s }) {
  const steps = [];
  const size = highest(s);
  let pairs = false; // true once the line that creates it has run
  let stack = null;

  // Records one step. Every step carries the FULL current state, never a diff.
  // i: index of the bracket in s; need: the opening bracket that c needs; top: highlight the top of the stack.
  const push = (lines, explain, { i = null, need = null, top = false, check, returned = null } = {}) => {
    const vars = {};
    if (i !== null) { vars.i = i; vars.c = s[i]; }
    if (need !== null) vars.need = need;
    const step = { lines: { ...lines }, explain, vars };
    if (check) step.check = check;
    step.structures = [{ kind: "string", name: "s", value: s, pointers: i === null ? {} : { i }, highlight: i === null ? [] : [i] }];
    if (stack) step.structures.push({ kind: "stack", name: "stack", values: [...stack], highlight: top && stack.length ? [stack.length - 1] : [], size });
    if (pairs) step.structures.push({ kind: "map", name: "pairs", entries: Object.entries(PAIRS), highlight: need !== null ? [s[i]] : [] });
    step.returned = returned;
    steps.push(step);
  };
  const done = (result) => ({ label: `"${s}"  →  ${result}`, steps });

  pairs = true;
  push(LINES.pairs, "Write down which opening bracket belongs to each closing one.");
  stack = [];
  push(LINES.stack, "Start with an empty stack. It will hold the brackets that are still open.");

  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    push(LINES.char, `Look at character ${i}: "${c}".`, { i });
    const need = PAIRS[c] ?? null;
    if (need === null) {
      push(LINES.opening, `Is "${c}" one of the closing brackets in pairs? No, so it opens one.`, { i, check: { expr: `"${c}" closes`, value: false } });
      stack.push(c);
      push(LINES.push, `Put "${c}" on top of the stack. It must be closed before anything below it.`, { i, top: true });
      continue;
    }
    push(LINES.closing, `Is "${c}" one of the closing brackets in pairs? Yes, and it needs "${need}" on top.`, { i, need, check: { expr: `"${c}" closes`, value: true } });
    const top = stack[stack.length - 1];
    if (stack.length === 0) {
      push(LINES.check, "Is there an open bracket on the stack? No, it is empty.", { i, need, check: { expr: "stack is empty", value: true } });
      push(LINES.retFalse, `There is nothing for "${c}" to close, so return false.`, { i, need, returned: false });
      return done(false);
    }
    const wrong = top !== need;
    push(LINES.check, wrong ? `On top is "${top}", but "${c}" needs "${need}". They do not fit.` : `On top is "${top}", exactly what "${c}" needs.`, {
      i, need, top: true, check: { expr: `"${top}" != "${need}"`, value: wrong },
    });
    if (wrong) {
      push(LINES.retFalse, `"${top}" was opened last, so it has to be closed first. Return false.`, { i, need, top: true, returned: false });
      return done(false);
    }
    stack.pop();
    push(LINES.pop, `Take "${top}" off the stack. This pair is finished.`, { i, need });
  }

  push(LINES.loopEnd, s.length === 0 ? "The text is empty, so there is nothing to look at." : "Every bracket has been looked at.");
  const open = stack.length;
  push(LINES.ret, open === 0
    ? "The stack is empty, so nothing is left open: return true."
    : `The stack is not empty: ${open} ${open === 1 ? "bracket was" : "brackets were"} never closed. Return false.`, {
    check: { expr: "stack is empty", value: open === 0 },
    returned: open === 0,
  });
  return done(open === 0);
}

export const validParenthesesTracer = {
  inputName: "s",
  placeholder: EXAMPLE,
  hint: `Up to ${MAX_CHARS} brackets: ( ) { } [ ], e.g. {[()]}`,
  parse,
  run,
};
