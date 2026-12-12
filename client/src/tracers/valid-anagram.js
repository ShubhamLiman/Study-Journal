// Tracer for "Valid Anagram": count the letters of both words in two maps, then compare the maps.
// Same shape as contains-duplicate.js (the template). Pure JavaScript, no browser APIs.

const MAX_LETTERS = 12;

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const LINES = {
  checkLen: { go: 2, rust: 4, python: 2, java: 6 }, //    if len(s) != len(t)
  retLen: { go: 3, rust: 5, python: 3, java: 7 }, //      return false
  createS: { go: 5, rust: 7, python: 4, java: 9 }, //     countS := make(map[byte]int)
  createT: { go: 6, rust: 8, python: 5, java: 10 }, //    countT := make(map[byte]int)
  loop: { go: 7, rust: 9, python: 6, java: 11 }, //       for i := 0; i < len(s); i++
  addS: { go: 8, rust: 10, python: 7, java: 12 }, //      countS[s[i]]++
  addT: { go: 9, rust: 11, python: 8, java: 13 }, //      countT[t[i]]++
  loopKeys: { go: 11, rust: 13, python: 9, java: 15 }, // for c := range countS
  compare: { go: 12, rust: 14, python: 10, java: 16 }, // if countS[c] != countT[c]
  retDiff: { go: 13, rust: 15, python: 11, java: 17 }, // return false
  retTrue: { go: 16, rust: 18, python: 12, java: 20 }, // return true
};

function parse(text) {
  const raw = String(text ?? "").trim();
  if (!raw) return { ok: false, error: 'Type two words, e.g. "rat", "car".' };

  // Accepts:  rat, car   rat car   "rat", "car"   s = "rat", t = "car"
  const body = raw.replace(/\b[st]\s*=\s*/g, "");
  let words;
  if (/["']/.test(body)) {
    const quoted = [...body.matchAll(/"([^"']*)"|'([^"']*)'/g)];
    const rest = body.replace(/"[^"']*"|'[^"']*'/g, "");
    if (/[^\s,]/.test(rest)) return { ok: false, error: 'Put quotes around both words, like "rat", "car".' };
    words = quoted.map((m) => m[1] ?? m[2]);
  } else {
    words = body.split(/[\s,]+/).filter((w) => w !== "");
  }

  if (words.length !== 2) {
    return { ok: false, error: `Type exactly two words: I found ${words.length}. Use "" for an empty word.` };
  }
  for (const w of words) {
    if (!/^[a-z]*$/.test(w)) return { ok: false, error: `Use only the lowercase letters a to z: "${w}" has something else.` };
    if (w.length > MAX_LETTERS) return { ok: false, error: `"${w}" is too long: the limit is ${MAX_LETTERS} letters.` };
  }
  return { ok: true, args: { s: words[0], t: words[1] } };
}

const letters = (n) => `${n} ${n === 1 ? "letter" : "letters"}`;

function run({ s, t }) {
  const steps = [];
  // Maps keep the order in which letters were first added, like the maps drawn on screen.
  let countS = null; // null until the line that creates it has run
  let countT = null;

  // Records one step. Every step carries the FULL current state, never a diff.
  // i: position in both words; c: letter being compared; hlS / hlT: which word's letter is in use.
  const push = (lines, explain, { i = null, c = null, hlS = false, hlT = false, keyS = null, keyT = null, check, returned = null } = {}) => {
    const vars = {};
    if (i !== null) vars.i = i;
    if (c !== null) vars.c = c;
    const step = { lines: { ...lines }, explain, vars };
    if (check) step.check = check;
    const word = (name, value, hl) => ({
      kind: "string",
      name,
      value,
      pointers: i === null ? {} : { i },
      highlight: i !== null && hl ? [i] : [],
    });
    const map = (name, m, key) => ({
      kind: "map",
      name,
      entries: [...m],
      highlight: key !== null && m.has(key) ? [key] : [],
    });
    step.structures = [word("s", s, hlS), word("t", t, hlT)];
    if (countS) step.structures.push(map("countS", countS, keyS));
    if (countT) step.structures.push(map("countT", countT, keyT));
    step.returned = returned;
    steps.push(step);
  };

  // Short label, so the trace tabs stay on one row: quotes only for an empty word.
  const done = (result) => ({ label: `${s || '""'}, ${t || '""'}  →  ${result}`, steps });

  const differ = s.length !== t.length;
  push(
    LINES.checkLen,
    differ
      ? `Do the lengths differ? Yes: s has ${letters(s.length)} and t has ${t.length}.`
      : `Do the lengths differ? No: both words have ${letters(s.length)}.`,
    { check: { expr: "len(s) != len(t)", value: differ } },
  );
  if (differ) {
    push(LINES.retLen, "Words of different lengths can never be anagrams, so return false.", { returned: false });
    return done(false);
  }

  countS = new Map();
  push(LINES.createS, "Make an empty map called countS. It will count the letters of s.");
  countT = new Map();
  push(LINES.createT, "Make a second map, countT, to count the letters of t.");

  for (let i = 0; i < s.length; i++) {
    const a = s[i];
    const b = t[i];
    push(LINES.loop, `Look at position ${i} in both words: s has "${a}" and t has "${b}".`, { i, hlS: true, hlT: true });
    countS.set(a, (countS.get(a) ?? 0) + 1);
    push(LINES.addS, `Count the "${a}" from s: countS now has ${countS.get(a)} for "${a}".`, { i, hlS: true, keyS: a });
    countT.set(b, (countT.get(b) ?? 0) + 1);
    push(LINES.addT, `Count the "${b}" from t: countT now has ${countT.get(b)} for "${b}".`, { i, hlT: true, keyT: b });
  }
  push(
    LINES.loop,
    s.length === 0 ? "Both words are empty, so there is nothing to count." : "Every letter is counted, so this loop is finished.",
  );

  for (const [c, n] of countS) {
    push(LINES.loopKeys, `Take the next letter in countS: c is "${c}".`, { c, keyS: c });
    const m = countT.get(c) ?? 0;
    const diff = n !== m;
    push(
      LINES.compare,
      diff
        ? `Do the counts of "${c}" differ? Yes: ${n} in s but ${m} in t.`
        : `Do the counts of "${c}" differ? No: ${n} in both words.`,
      { c, keyS: c, keyT: c, check: { expr: `countS["${c}"] != countT["${c}"]`, value: diff } },
    );
    if (diff) {
      push(LINES.retDiff, "One letter with different counts is enough: return false.", { c, keyS: c, keyT: c, returned: false });
      return done(false);
    }
  }
  push(LINES.loopKeys, s.length === 0 ? "countS is empty, so there is nothing to compare." : "No letters are left to compare.");
  push(LINES.retTrue, "Every letter appears equally often in both words, so return true.", { returned: true });
  return done(true);
}

export const validAnagramTracer = {
  inputName: "s, t",
  placeholder: '"rat", "car"',
  hint: `Two words with the letters a to z, up to ${MAX_LETTERS} each, e.g. listen, silent`,
  parse,
  run,
};
