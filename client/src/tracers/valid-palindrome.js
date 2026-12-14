// Tracer for "Valid Palindrome": copy the letters and digits of s into clean (in lowercase),
// then walk two pointers in from both ends of clean. Same shape as valid-anagram.js
// (the template). Pure JavaScript, no browser APIs.

const MAX_CHARS = 30;

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const LINES = {
  create: { go: 2, rust: 2, python: 2, java: 3 }, //     var clean []byte
  char: { go: 4, rust: 3, python: 3, java: 4 }, //       c := s[i]   (the `for` line in the other languages)
  loopEnd: { go: 3, rust: 3, python: 3, java: 4 }, //    for i := 0; i < len(s); i++  (only when it ends)
  isUpper: { go: 5, rust: 4, python: 4, java: 5 }, //    if c >= 'A' && c <= 'Z'
  lower: { go: 6, rust: 5, python: 5, java: 6 }, //      c += 'a' - 'A'
  keep: { go: 8, rust: 7, python: 6, java: 8 }, //       if (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9')
  add: { go: 10, rust: 8, python: 7, java: 10 }, //       clean = append(clean, c)
  p1: { go: 13, rust: 11, python: 8, java: 13 }, //      p1 := 0
  p2: { go: 14, rust: 12, python: 9, java: 14 }, //      p2 := len(clean) - 1
  loop: { go: 15, rust: 13, python: 10, java: 15 }, //   for p1 < p2
  compare: { go: 16, rust: 14, python: 11, java: 16 }, // if clean[p1] != clean[p2]
  retFalse: { go: 17, rust: 15, python: 12, java: 17 }, // return false
  moveP1: { go: 19, rust: 17, python: 13, java: 19 }, // p1++
  moveP2: { go: 20, rust: 18, python: 14, java: 20 }, // p2--
  retTrue: { go: 22, rust: 20, python: 15, java: 22 }, // return true
};

const EXAMPLE = 'Type a text, e.g. "No, on!".';

// How a stray character is named in an error message.
const nameOf = (ch) => {
  if (ch === "\t") return "a tab";
  if (ch === "\n" || ch === "\r") return "a line break";
  return `"${ch}"`;
};

function parse(text) {
  let raw = String(text ?? "").trim();
  if (!raw) return { ok: false, error: EXAMPLE };
  raw = raw.replace(/^s\s*=\s*/, "");
  if (!raw) return { ok: false, error: EXAMPLE };

  // One pair of matching quotes around the whole input is removed; quotes inside stay.
  // Inside quotes nothing is trimmed, so " " is a text made of one space. A bare text is trimmed.
  const q = raw[0];
  const s = raw.length >= 2 && (q === '"' || q === "'") && raw[raw.length - 1] === q ? raw.slice(1, -1) : raw;

  for (const ch of s) {
    const code = ch.codePointAt(0);
    if (code < 32 || code > 126) {
      return { ok: false, error: `Use only plain keyboard characters: ${nameOf(ch)} is not one of them.` };
    }
  }
  if (s.length > MAX_CHARS) return { ok: false, error: `The text is too long: the limit is ${MAX_CHARS} characters.` };
  return { ok: true, args: { s } };
}

const isUpper = (c) => c >= "A" && c <= "Z";
const isKept = (c) => (c >= "a" && c <= "z") || (c >= "0" && c <= "9");
const show = (c) => (c === " " ? "a space" : `"${c}"`);

function run({ s }) {
  const steps = [];
  let clean = null; // null until the line that creates it has run
  let p1 = null;
  let p2 = null;

  // Records one step. Every step carries the FULL current state, never a diff.
  // i: index in s while cleaning; c: the current character; hl: indexes of clean to highlight.
  const push = (lines, explain, { i = null, c = null, hl = [], check, returned = null } = {}) => {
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
      // a pointer is drawn only while it is inside clean
      if (p1 !== null && p1 >= 0 && p1 < clean.length) pointers.p1 = p1;
      if (p2 !== null && p2 >= 0 && p2 < clean.length) pointers.p2 = p2;
      step.structures.push({ kind: "string", name: "clean", value: clean, pointers, highlight: [...hl] });
    }
    step.returned = returned;
    steps.push(step);
  };

  const done = (result) => ({ label: `"${s}"  →  ${result}`, steps });

  clean = "";
  push(LINES.create, "Start with an empty list called clean. It will hold only letters and digits.");

  for (let i = 0; i < s.length; i++) {
    let c = s[i];
    push(LINES.char, `Look at character ${i}: ${show(c)}.`, { i, c });
    const upper = isUpper(c);
    push(LINES.isUpper, `Is it a capital letter? ${upper ? "Yes" : "No"}.`, {
      i,
      c,
      check: { expr: "c >= 'A' && c <= 'Z'", value: upper },
    });
    if (upper) {
      const was = c;
      c = String.fromCharCode(c.charCodeAt(0) + 32);
      push(LINES.lower, `Make it lowercase: "${was}" is ${was.charCodeAt(0)}, and ${was.charCodeAt(0)} + 32 = ${c.charCodeAt(0)} is "${c}".`, { i, c });
    }
    const kept = isKept(c);
    push(
      LINES.keep,
      kept
        ? `Is ${show(c)} a letter or a digit? Yes, so keep it.`
        : `Is ${show(c)} a letter or a digit? No, so skip it.`,
      { i, c, check: { expr: "letter or digit", value: kept } },
    );
    if (kept) {
      clean += c;
      push(LINES.add, `Add "${c}" to clean.`, { i, c, hl: [clean.length - 1] });
    }
  }
  push(
    LINES.loopEnd,
    s.length === 0 ? "The text is empty, so there is nothing to clean." : "Every character is checked.",
  );

  p1 = 0;
  push(LINES.p1, "p1 starts at the left end of clean, index 0.");
  p2 = clean.length - 1;
  push(
    LINES.p2,
    clean.length === 0
      ? "clean is empty, so p2 is -1, before the start."
      : `p2 starts at the right end of clean, index ${p2}.`,
  );

  for (;;) {
    const go = p1 < p2;
    const expr = `${p1} < ${p2}`;
    if (!go) {
      push(
        LINES.loop,
        clean.length < 2
          ? "Is p1 still left of p2? No: there is no pair to compare."
          : "Is p1 still left of p2? No: the pointers have met, so every pair matched.",
        { check: { expr, value: false } },
      );
      break;
    }
    push(LINES.loop, "Is p1 still left of p2? Yes, so there is a pair to compare.", { check: { expr, value: true } });
    const a = clean[p1];
    const b = clean[p2];
    const differ = a !== b;
    push(LINES.compare, `Do "${a}" and "${b}" differ? ${differ ? "Yes." : "No, they match."}`, {
      hl: [p1, p2],
      check: { expr: `clean[${p1}] != clean[${p2}]`, value: differ },
    });
    if (differ) {
      push(LINES.retFalse, "One pair that differs is enough: return false.", { hl: [p1, p2], returned: false });
      return done(false);
    }
    p1++;
    push(LINES.moveP1, "p1 moves one to the right.");
    p2--;
    push(LINES.moveP2, "p2 moves one to the left.");
  }
  push(LINES.retTrue, "It reads the same both ways, so return true.", { returned: true });
  return done(true);
}

export const validPalindromeTracer = {
  inputName: "s",
  placeholder: '"A man, a plan, a canal: Panama"',
  hint: `Up to ${MAX_CHARS} keyboard characters; capitals and punctuation are fine, e.g. No, on!`,
  parse,
  run,
};
