// Tracer for "Group Anagrams": count the letters of each word, use the counts as the key of a map
// of groups, then copy the groups into the answer. Same shape as valid-anagram.js (the template).
// Pure JavaScript, no browser APIs.

const MAX_WORDS = 8;
const MAX_LETTERS = 6;

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const LINES = {
  create: { go: 2, rust: 4, python: 2, java: 5 }, //      groups := make(map[[26]int][]string)
  outer: { go: 3, rust: 5, python: 3, java: 6 }, //       for _, s := range strs
  count: { go: 4, rust: 6, python: 4, java: 7 }, //       var count [26]int
  inner: { go: 5, rust: 7, python: 5, java: 8 }, //       for i := range s   (a step only for an empty word)
  inc: { go: 6, rust: 8, python: 6, java: 9 }, //         count[s[i]-'a']++
  add: { go: 8, rust: 10, python: 7, java: 13 }, //       groups[count] = append(groups[count], s)
  ans: { go: 10, rust: 12, python: 8, java: 15 }, //      var ans [][]string
  append: { go: 12, rust: 14, python: 10, java: 17 }, //  ans = append(ans, group)
  ret: { go: 14, rust: 16, python: 11, java: 19 }, //     return ans
};

const EXAMPLE = 'Type some words, e.g. eat, tea, tan. Use "" for an empty word.';

function parse(text) {
  let body = String(text ?? "").trim();
  if (!body) return { ok: false, error: EXAMPLE };
  body = body.replace(/^strs\s*=\s*/, "").trim();
  if (!body) return { ok: false, error: EXAMPLE };

  // Accepts:  ["eat", "tea"]   eat, tea   eat tea   strs = [...]   [] (an empty list)
  let words;
  if (/["']/.test(body)) {
    const quoted = [...body.matchAll(/"([^"]*)"|'([^']*)'/g)].map((m) => m[1] ?? m[2]);
    const rest = body.replace(/"[^"]*"|'[^']*'/g, "");
    if (/[^[\],\s]/.test(rest)) return { ok: false, error: 'Put quotes around every word, like "eat", "tea", or around none.' };
    words = quoted;
  } else {
    const inner = /^\[[^[\]]*\]$/.test(body) ? body.slice(1, -1) : body;
    if (/[[\]]/.test(inner)) return { ok: false, error: "Brackets must wrap the whole list, like [eat, tea]." };
    words = inner.split(/[\s,]+/).filter((w) => w !== "");
  }

  if (words.length > MAX_WORDS) return { ok: false, error: `Too many words: the limit is ${MAX_WORDS}, I found ${words.length}.` };
  for (const w of words) {
    if (!/^[a-z]*$/.test(w)) return { ok: false, error: `Use only the lowercase letters a to z: "${w}" has something else.` };
    if (w.length > MAX_LETTERS) return { ok: false, error: `"${w}" is too long: the limit is ${MAX_LETTERS} letters.` };
  }
  return { ok: true, args: { strs: words } };
}

const named = (w) => (w === "" ? "the empty word" : `"${w}"`);
const plural = (n) => `${n} ${n === 1 ? "group" : "groups"}`;

function run({ strs }) {
  const steps = [];
  let groups = null; // Map from key text to { key: [[letter, n], ...], words: [...] }; insertion order
  let count = null; // the current word's 26 counters, or null before `var count` runs
  let ans = null; // list of word lists, or null before `var ans` runs
  let showWords = true; // the words and the word being counted are drawn only during the first loop

  const pairs = (c) => {
    const out = [];
    for (let j = 0; j < 26; j++) if (c[j] > 0) out.push([String.fromCharCode(97 + j), c[j]]);
    return out;
  };

  // Records one step. Every step carries the FULL current state, never a diff.
  // w: index of the current word; i: index of the letter being counted; hlCount: its letter;
  // hlGroup / hlAns: index of the group or answer entry to highlight.
  const push = (lines, explain, { w = null, i = null, hlCount = null, hlGroup = null, hlAns = null, check, returned = null } = {}) => {
    const vars = {};
    if (w !== null) vars.s = strs[w];
    if (i !== null) vars.i = i;
    const step = { lines: { ...lines }, explain, vars };
    if (check) step.check = check;
    step.structures = [];
    if (showWords && strs.length > 0) {
      step.structures.push({ kind: "words", name: "strs", values: [...strs], highlight: w === null ? [] : [w], done: w === null ? 0 : w });
    }
    if (showWords && w !== null) {
      step.structures.push({ kind: "string", name: "s", value: strs[w], pointers: i === null ? {} : { i }, highlight: i === null ? [] : [i], inline: true });
    }
    if (showWords && count !== null) {
      step.structures.push({ kind: "counts", name: "count", entries: pairs(count), highlight: hlCount === null ? [] : [hlCount] });
    }
    if (groups !== null) {
      step.structures.push({
        kind: "groups",
        name: "groups",
        entries: [...groups.values()].map((g) => ({ key: g.key.map((p) => [...p]), words: [...g.words] })),
        highlight: hlGroup === null ? [] : [hlGroup],
      });
    }
    if (ans !== null) {
      step.structures.push({
        kind: "groups",
        name: "ans",
        entries: ans.map((g) => ({ words: [...g] })),
        highlight: hlAns === null ? [] : [hlAns],
      });
    }
    step.returned = returned;
    steps.push(step);
  };

  groups = new Map();
  push(LINES.create, "Make an empty map. Its keys will be letter counts, its values lists of words.");

  for (let w = 0; w < strs.length; w++) {
    const s = strs[w];
    count = null;
    push(LINES.outer, `Take the next word: ${s === "" ? '"", the empty word' : named(s)}.`, { w });
    count = new Array(26).fill(0);
    push(LINES.count, `Start 26 new counters for ${named(s)}, all 0.`, { w });
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      const slot = c.charCodeAt(0) - 97;
      count[slot]++;
      push(LINES.inc, `Count the "${c}": "${c}" - "a" is ${slot}, so counter ${slot} goes up to ${count[slot]}.`, { w, i, hlCount: c });
    }
    if (s.length === 0) push(LINES.inner, "The word is empty, so every counter stays 0.", { w });

    const p = pairs(count);
    const keyText = JSON.stringify(p);
    const existing = groups.get(keyText);
    if (existing) existing.words.push(s);
    else groups.set(keyText, { key: p, words: [s] });
    const index = [...groups.keys()].indexOf(keyText);
    push(
      LINES.add,
      existing
        ? `There is a group with the same counts, so ${named(s)} joins it.`
        : `No group has these counts yet, so ${named(s)} starts a new group.`,
      { w, hlGroup: index },
    );
  }
  count = null;
  showWords = false;
  push(
    LINES.outer,
    strs.length === 0 ? "There are no words, so there is nothing to group." : "Every word is in a group now.",
  );

  ans = [];
  push(LINES.ans, "Make an empty list for the answer.");
  const all = [...groups.values()];
  all.forEach((g, gi) => {
    ans.push([...g.words]);
    push(
      LINES.append,
      all.length === 1
        ? "Add the only group to the answer."
        : gi === 0
          ? "Add a group to the answer. Go walks through a map in any order, so it could be any of them."
          : "Add the next group.",
      { hlGroup: gi, hlAns: gi },
    );
  });
  push(LINES.ret, "Return all the groups.", { returned: ans.map((g) => [...g]) });

  const names = strs.length === 0 ? "[]" : strs.map((x) => x || '""').join(", ");
  return { label: `${names}  →  ${plural(all.length)}`, steps };
}

export const groupAnagramsTracer = {
  inputName: "strs",
  placeholder: '["eat", "tea", "tan"]',
  hint: `Up to ${MAX_WORDS} words of up to ${MAX_LETTERS} letters a to z, e.g. eat, tea, tan; "" is an empty word`,
  parse,
  run,
};
