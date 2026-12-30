// Pure helpers for the pictures: the lines of a text, and what differs between two texts.

/** The lines of a text, without its last line end. An empty text has no lines. */
export function lines(text) {
  const clean = String(text ?? '').replace(/\n$/, '');
  return text === undefined || text === null || text === '' ? [] : clean.split('\n');
}

/** Words, runs of spaces, and every other sign on its own. */
const tokens = (line) => line.match(/[\p{L}\p{N}_]+|\s+|[^\p{L}\p{N}_\s]/gu) ?? [];

/** Which places of a and of b belong to the longest common subsequence. */
function common(a, b) {
  const table = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const inA = new Set();
  const inB = new Set();
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { inA.add(i++); inB.add(j++); } else if (table[i + 1][j] >= table[i][j + 1]) i++;
    else j++;
  }
  return [inA, inB];
}

/** The tokens of one line as runs of { text, changed }. */
function runs(list, kept) {
  const out = [];
  list.forEach((text, i) => {
    const changed = !kept.has(i);
    if (out.length && out.at(-1).changed === changed) out.at(-1).text += text;
    else out.push({ text, changed });
  });
  return out;
}

const sameSet = (a, b) => [...a].sort().join('\n') === [...b].sort().join('\n');

/**
 * mode "tokens": the same number of lines, compared line by line. before and after are lists of runs.
 * mode "lines": whole lines. after: { text, was: line number before, or null }; before: { text, gone }.
 * related: false when the two texts have nothing to do with each other.
 */
export function compare(beforeText, afterText) {
  const a = lines(beforeText);
  const b = lines(afterText);
  const moved = a.join('\n') !== b.join('\n') && sameSet(a, b);

  if (a.length === b.length && !moved) {
    let related = a.length === 0;
    const pairs = a.map((line, i) => {
      const x = tokens(line);
      const y = tokens(b[i]);
      const [inX, inY] = common(x, y);
      // a change of case only (tr) still counts as the same words
      const words = new Set(x.filter((t) => t.trim()).map((t) => t.toLowerCase()));
      if (line === b[i] || y.some((t) => words.has(t.toLowerCase()))) related = true;
      return [runs(x, inX), runs(y, inY)];
    });
    return { mode: 'tokens', related, before: pairs.map((p) => p[0]), after: pairs.map((p) => p[1]) };
  }

  const places = new Map();
  a.forEach((line, i) => {
    if (!places.has(line)) places.set(line, []);
    places.get(line).push(i + 1);
  });
  const after = b.map((text) => ({ text, was: places.get(text)?.shift() ?? null }));
  const used = new Set(after.map((l) => l.was));
  const before = a.map((text, i) => ({ text, gone: !used.has(i + 1) }));
  return { mode: 'lines', related: b.length === 0 || after.some((l) => l.was !== null), before, after };
}
