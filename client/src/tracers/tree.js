// What the tracers for binary trees share: reading a tree the reader typed, and building it.
// No browser APIs.

export const MAX_NODES = 7;
export const MAX_DEPTH = 4; // the whole tree and five open calls stay in view
const MIN = -99; // three characters at most, so that the nodes fit
const MAX = 999;

/** Level by level into nodes with ids 0.. (the root is 0), the way LeetCode and the learner's build do it. */
export function build(vals) {
  const nodes = [];
  if (!vals.length || vals[0] === null) return { nodes, used: vals.length ? 1 : 0, depth: 0 };
  const add = (val, depth) => nodes.push({ id: nodes.length, val, left: null, right: null, depth }) - 1;
  add(vals[0], 1);
  let i = 1;
  for (let q = 0; q < nodes.length && i < vals.length; q++) {
    for (const side of ["left", "right"]) {
      if (i < vals.length && vals[i] !== null) nodes[q][side] = add(vals[i], nodes[q].depth + 1);
      i++;
    }
  }
  return { nodes, used: Math.min(i, vals.length), depth: Math.max(...nodes.map((n) => n.depth)) };
}

/** Accepts "[3, 9, 20, null, null, 15, 7]", the same without brackets, and "[]" or "nil" for an empty tree. */
export function parse(text, example) {
  const s = String(text ?? "").trim().replace(/^root\s*=\s*/i, "");
  if (!s) return { ok: false, error: `Type the tree level by level, e.g. ${example}. Use [] for an empty tree.` };
  if (/^(\[\s*\]|empty)$/i.test(s)) return { ok: true, args: { vals: [] } };
  const tokens = s.replace(/^\[(.*)\]$/s, "$1").replace(/,/g, " ").trim().split(/\s+/).filter(Boolean);
  const vals = [];
  for (const t of tokens) {
    if (/^(null|nil|none)$/i.test(t)) { vals.push(null); continue; }
    if (/^[+-]?\d+\.\d*$/.test(t)) return { ok: false, error: `Use whole numbers only: "${t}" is not one.` };
    if (!/^[+-]?\d+$/.test(t)) return { ok: false, error: `"${t}" is not a whole number or null. Write the tree like ${example}.` };
    const n = Number(t);
    if (n < MIN || n > MAX) return { ok: false, error: `"${t}" is out of range: use ${MIN} to ${MAX}.` };
    vals.push(n === 0 ? 0 : n);
  }
  while (vals.length && vals[vals.length - 1] === null) vals.pop();
  if (vals.length && vals[0] === null) return { ok: false, error: "The first value is the root. If it is null, nothing can hang below it." };
  if (vals.filter((v) => v !== null).length > MAX_NODES) return { ok: false, error: `Too many nodes: the limit is ${MAX_NODES}.` };
  const tree = build(vals);
  if (tree.used < vals.length) return { ok: false, error: `${vals[vals.length - 1]} has no parent: there is no node left above it.` };
  if (tree.depth > MAX_DEPTH) return { ok: false, error: `Too deep: the limit is ${MAX_DEPTH} levels.` };
  return { ok: true, args: { vals } };
}

export const inputHint = `Level by level, null for a missing child: up to ${MAX_NODES} nodes on ${MAX_DEPTH} levels, or [] for an empty tree`;
