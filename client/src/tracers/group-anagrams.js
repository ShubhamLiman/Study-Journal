// Tracer for "Group Anagrams": count each word's letters in a [26]int, use the counts as the key
// of a map from key to group, then collect the groups. Same shape as contains-duplicate.js
// (the template). Pure JavaScript, no browser APIs.

const MAX_WORDS = 6;
const MAX_LETTERS = 6;

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const LINES = {
  create: { go: 2, rust: 4, python: 2, java: 5 }, //   groups := make(map[[26]int][]string)
  outer: { go: 3, rust: 5, python: 3, java: 6 }, //    for _, s := range strs
  count: { go: 4, rust: 6, python: 4, java: 7 }, //    var count [26]int
  inner: { go: 5, rust: 7, python: 5, java: 8 }, //    for i := 0; i < len(s); i++
  inc: { go: 6, rust: 8, python: 6, java: 9 }, //      count[s[i]-'a']++
  add: { go: 8, rust: 10, python: 7, java: 11 }, //    groups[count] = append(groups[count], s)
  ans: { go: 10, rust: 12, python: 8, java: 13 }, //   ans := [][]string{}
  loopGroups: { go: 11, rust: 13, python: 9, java: 14 }, // for _, group := range groups
  append: { go: 12, rust: 14, python: 10, java: 15 }, //   ans = append(ans, group)
  ret: { go: 14, rust: 16, python: 11, java: 17 }, //  return ans
};

function parse(text) {
  const raw = String(text ?? "").trim();
  if (!raw) return { ok: false, error: 'Type some words, e.g. eat, tea, tan. Use "" for an empty word.' };
  let body = raw;
  if (body.startsWith("[") && body.endsWith("]")) body = body.slice(1, -1).trim();
  if (/[[\]]/.test(body)) return { ok: false, error: "Brackets must wrap the whole list, like [eat, tea]." };

  let words;
  if (/"/.test(body)) {
    const quoted = [...body.matchAll(/"([^"]*)"/g)].map((m) => m[1]);
    const rest = body.replace(/"[^"]*"/g, "");
    if (/[^\s,]/.test(rest)) return { ok: false, error: 'Put quotes around every word, like "eat", "tea", or around none.' };
    words = quoted;
  } else {
    words = body.split(/[\s,]+/).filter((w) => w !== "");
  }

  if (words.length === 0) return { ok: false, error: "Type at least one word." };
  if (words.length > MAX_WORDS) return { ok: false, error: `Too many words: the limit is ${MAX_WORDS}.` };
  for (const w of words) {
    if (!/^[a-z]*$/.test(w)) return { ok: false, error: `Use only the lowercase letters a to z: "${w}" has something else.` };
    if (w.length > MAX_LETTERS) return { ok: false, error: `"${w}" is too long: the limit is ${MAX_LETTERS} letters.` };
  }
  return { ok: true, args: { strs: words } };
}

// The [26]int key, written short for the screen: only the non-zero slots, e.g. a1e1t1.
const keyText = (count) => {
  let k = "";
  for (let j = 0; j < 26; j++) if (count[j] > 0) k += String.fromCharCode(97 + j) + count[j];
  return k === "" ? "all 0" : k;
};
const groupText = (words) => `[${words.join(" ")}]`;
const quote = (w) => `"${w}"`;

function run({ strs }) {
  const steps = [];
  let groups = null; // Map from key text to the words of that group, in insertion order
  let count = null; // the current word's [26]int, or null
  let ans = null;

  // Records one step. Every step carries the FULL current state, never a diff.
  const push = (lines, explain, opts = {}) => {
    const { w = null, i = null, c = null, hlCount = null, hlGroup = null, hlAns = null, check, returned = null } = opts;
    const vars = {};
    if (w !== null) vars.s = quote(strs[w]);
    if (i !== null) vars.i = i;
    if (c !== null) vars.c = c;
    const step = { lines: { ...lines }, explain, vars };
    if (check) step.check = check;
    step.structures = [
      { kind: "array", name: "strs", values: strs.map(quote), pointers: w === null ? {} : { s: w }, highlight: w === null ? [] : [w] },
    ];
    if (w !== null && strs[w].length > 0) {
      step.structures.push({ kind: "string", name: "s", value: strs[w], pointers: i === null ? {} : { i }, highlight: i === null ? [] : [i] });
    }
    if (count !== null) {
      const entries = [];
      for (let j = 0; j < 26; j++) if (count[j] > 0) entries.push([String.fromCharCode(97 + j), count[j]]);
      step.structures.push({ kind: "map", name: "count", entries, highlight: hlCount === null ? [] : [hlCount] });
    }
    if (groups !== null) {
      step.structures.push({
        kind: "map",
        name: "groups",
        entries: [...groups].map(([k, ws]) => [k, groupText(ws)]),
        highlight: hlGroup === null ? [] : [hlGroup],
      });
    }
    if (ans !== null) {
      step.structures.push({ kind: "array", name: "ans", values: ans.map(groupText), pointers: {}, highlight: hlAns === null ? [] : [hlAns] });
    }
    step.returned = returned;
    steps.push(step);
  };

  groups = new Map();
  push(LINES.create, "Make an empty map called groups: from a word's letter counts to the words with those counts.");

  for (let w = 0; w < strs.length; w++) {
    const s = strs[w];
    count = null;
    push(LINES.outer, `The loop takes the next word: s is ${quote(s)}.`, { w });
    count = new Array(26).fill(0);
    push(LINES.count, "Make a fresh count: 26 slots, one per letter, all 0. Only non-zero slots are drawn.", { w });
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      push(LINES.inner, `i is ${i}: the letter is "${c}".`, { w, i, c });
      const slot = c.charCodeAt(0) - 97;
      count[slot]++;
      push(LINES.inc, `"${c}" - "a" is ${slot}, so slot ${slot} goes up to ${count[slot]}.`, { w, i, c, hlCount: c });
    }
    push(
      LINES.inner,
      s.length === 0 ? "The word is empty, so every slot stays 0." : `Every letter of ${quote(s)} is counted.`,
      { w },
    );
    const key = keyText(count);
    const existing = groups.get(key);
    groups.set(key, existing ? [...existing, s] : [s]);
    push(
      LINES.add,
      existing
        ? `The key ${key} is already in groups, so ${quote(s)} joins that group.`
        : `The key ${key} is new, so ${quote(s)} starts a new group.`,
      { w, hlGroup: key },
    );
  }
  count = null;
  push(LINES.outer, "Every word is in a group, so this loop is finished.");

  ans = [];
  push(LINES.ans, "Make an empty slice called ans for the answer.");
  let first = true;
  for (const [key, ws] of groups) {
    push(
      LINES.loopGroups,
      first
        ? `Take a group: ${groupText(ws)}. Go visits map keys in a shuffled order; this trace uses the order they were added.`
        : `Take the next group: ${groupText(ws)}.`,
      { hlGroup: key },
    );
    first = false;
    ans.push(ws);
    push(LINES.append, `Append ${groupText(ws)} to ans.`, { hlGroup: key, hlAns: ans.length - 1 });
  }
  push(LINES.loopGroups, "No groups are left.");
  const n = ans.length;
  push(LINES.ret, `Return ans: ${n} ${n === 1 ? "group" : "groups"}.`, { returned: ans.map((g) => [...g]) });
  return { label: `${strs.map((x) => x || '""').join(" ")}  →  ${n} ${n === 1 ? "group" : "groups"}`, steps };
}

export const groupAnagramsTracer = {
  inputName: "strs",
  placeholder: "eat, tea, tan",
  hint: `Up to ${MAX_WORDS} words of up to ${MAX_LETTERS} letters a to z; "" for an empty word`,
  parse,
  run,
};
