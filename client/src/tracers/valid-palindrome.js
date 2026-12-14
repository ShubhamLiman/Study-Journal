// Tracer for "Valid Palindrome": copy the letters and digits of s into clean (lowercased),
// then walk two pointers in from both ends of clean. Same shape as contains-duplicate.js
// (the template). Pure JavaScript, no browser APIs.

const MAX_CHARS = 20;

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const LINES = {
  create: { go: 2, rust: 2, python: 2, java: 3 }, //     var clean []byte
  loop: { go: 3, rust: 3, python: 3, java: 4 }, //       for i := 0; i < len(s); i++
  char: { go: 4, rust: 4, python: 4, java: 5 }, //       c := s[i]
  isUpper: { go: 5, rust: 5, python: 5, java: 6 }, //    if c >= 'A' && c <= 'Z'
  addLower: { go: 6, rust: 6, python: 6, java: 7 }, //   clean = append(clean, c+32)
  isOther: { go: 7, rust: 7, python: 7, java: 8 }, //    else if (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9')
  add: { go: 8, rust: 8, python: 8, java: 9 }, //        clean = append(clean, c)
  pointers: { go: 11, rust: 11, python: 9, java: 12 }, // p1, p2 := 0, len(clean)-1
  loopPtr: { go: 12, rust: 12, python: 10, java: 13 }, // for p1 < p2
  compare: { go: 13, rust: 13, python: 11, java: 14 }, // if clean[p1] != clean[p2]
  retFalse: { go: 14, rust: 14, python: 12, java: 15 }, // return false
  moveP1: { go: 16, rust: 16, python: 13, java: 17 }, //  p1++
  moveP2: { go: 17, rust: 17, python: 14, java: 18 }, //  p2--
  retTrue: { go: 19, rust: 19, python: 15, java: 20 }, // return true
};

function parse(text) {
  let s = String(text ?? "");
  const trimmed = s.trim();
  // Surrounding double quotes are optional: "No, on" and No, on are the same input.
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) s = trimmed.slice(1, -1);
  else s = trimmed;
  if (s.length === 0 && !/^""$/.test(trimmed)) {
    return { ok: false, error: 'Type a phrase, e.g. No, on. Use " " for a single space.' };
  }
  if (s.length > MAX_CHARS) return { ok: false, error: `Too long: the limit is ${MAX_CHARS} characters.` };
  for (const ch of s) {
    const code = ch.charCodeAt(0);
    if (ch.length !== 1 || code < 32 || code > 126) {
      return { ok: false, error: `Use ordinary keyboard characters only: "${ch}" is not one.` };
    }
  }
  return { ok: true, args: { s } };
}

const isUpper = (c) => c >= "A" && c <= "Z";
const isOther = (c) => (c >= "a" && c <= "z") || (c >= "0" && c <= "9");
const show = (c) => (c === " " ? '" " (a space)' : `"${c}"`);

function run({ s }) {
  const steps = [];
  let clean = null; // null until the line that creates it has run
  let p1 = null;
  let p2 = null;

  // Records one step. Every step carries the FULL current state, never a diff.
  // i: index in s (or null); c: current character; hlClean: indexes of clean to highlight.
  const push = (lines, explain, { i = null, c = null, hlClean = [], check, returned = null } = {}) => {
    const vars = {};
    if (i !== null) vars.i = i;
    if (c !== null) vars.c = c;
    if (p1 !== null) vars.p1 = p1;
    if (p2 !== null) vars.p2 = p2;
    const step = { lines: { ...lines }, explain, vars };
    if (check) step.check = check;
    step.structures = [
      { kind: "string", name: "s", value: s, pointers: i === null ? {} : { i }, highlight: i === null ? [] : [i] },
    ];
    if (clean !== null) {
      const pointers = {};
      if (p1 !== null && p1 >= 0 && p1 < clean.length) pointers.p1 = p1;
      if (p2 !== null && p2 >= 0 && p2 < clean.length) pointers.p2 = p2;
      step.structures.push({ kind: "string", name: "clean", value: clean, pointers, highlight: [...hlClean] });
    }
    step.returned = returned;
    steps.push(step);
  };

  const done = (result) => ({ label: `"${s}"  →  ${result}`, steps });

  clean = "";
  push(LINES.create, "Make an empty clean copy. It will keep only letters and digits, in lowercase.");

  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    push(LINES.loop, `The loop moves to index ${i} of s.`, { i });
    push(LINES.char, `c is ${show(c)}.`, { i, c });
    const upper = isUpper(c);
    push(
      LINES.isUpper,
      upper ? `Is ${show(c)} an uppercase letter? Yes.` : `Is ${show(c)} an uppercase letter? No.`,
      { i, c, check: { expr: "c >= 'A' && c <= 'Z'", value: upper } },
    );
    if (upper) {
      const lower = String.fromCharCode(c.charCodeAt(0) + 32);
      clean += lower;
      push(LINES.addLower, `Add its lowercase form, "${lower}" (code ${c.charCodeAt(0)} + 32 = ${lower.charCodeAt(0)}), to clean.`, {
        i,
        c,
        hlClean: [clean.length - 1],
      });
      continue;
    }
    const other = isOther(c);
    push(
      LINES.isOther,
      other
        ? `Is ${show(c)} a lowercase letter or a digit? Yes.`
        : `Is ${show(c)} a lowercase letter or a digit? No, so it is skipped.`,
      { i, c, check: { expr: "(c >= 'a' && c <= 'z') || (c >= '0' && c <= '9')", value: other } },
    );
    if (other) {
      clean += c;
      push(LINES.add, `Add "${c}" to clean as it is.`, { i, c, hlClean: [clean.length - 1] });
    }
  }
  push(
    LINES.loop,
    s.length === 0 ? "s is empty, so the loop has nothing to do." : "Every character of s has been looked at, so this loop is finished.",
  );

  p1 = 0;
  p2 = clean.length - 1;
  push(
    LINES.pointers,
    clean.length === 0
      ? "clean is empty: p1 starts at 0 and p2 at len(clean) - 1, which is -1."
      : `p1 starts at the first index (0) and p2 at the last (${p2}).`,
    { hlClean: clean.length === 0 ? [] : [...new Set([p1, p2])] },
  );

  for (;;) {
    const go = p1 < p2;
    push(
      LINES.loopPtr,
      go
        ? `Is p1 < p2 (${p1} < ${p2})? Yes: there is still a pair to compare.`
        : `Is p1 < p2 (${p1} < ${p2})? No: the pointers have met, so every pair matched.`,
      { check: { expr: "p1 < p2", value: go }, hlClean: go ? [p1, p2] : [] },
    );
    if (!go) break;
    const a = clean[p1];
    const b = clean[p2];
    const differ = a !== b;
    push(
      LINES.compare,
      differ ? `Do "${a}" and "${b}" differ? Yes.` : `Do "${a}" and "${b}" differ? No, they match.`,
      { check: { expr: "clean[p1] != clean[p2]", value: differ }, hlClean: [p1, p2] },
    );
    if (differ) {
      push(LINES.retFalse, "One pair that does not match is enough: return false.", { hlClean: [p1, p2], returned: false });
      return done(false);
    }
    p1++;
    push(LINES.moveP1, `Move p1 one step right, to ${p1}.`, { hlClean: p1 < clean.length ? [p1] : [] });
    p2--;
    push(LINES.moveP2, `Move p2 one step left, to ${p2}.`, { hlClean: p2 >= 0 ? [p2] : [] });
  }
  push(LINES.retTrue, "Every pair matched, so clean reads the same both ways: return true.", { returned: true });
  return done(true);
}

export const validPalindromeTracer = {
  inputName: "s",
  placeholder: '"No, on"',
  hint: `Up to ${MAX_CHARS} keyboard characters, e.g. Taco cat! (quotes optional)`,
  parse,
  run,
};
