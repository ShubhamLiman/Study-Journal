// Tracer for "Maximum Depth of Binary Tree": the depth of a tree is 1 more than that of its deeper side.
// No browser APIs.

const MAX_NODES = 7;
const MAX_DEPTH = 4; // the whole tree and five open calls stay in view
const MIN = -99; // three characters at most, so that the nodes fit
const MAX = 999;

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const L = {
  base: { go: 8, rust: 8, python: 9, java: 9 }, //       if root == nil
  baseRet: { go: 9, rust: 9, python: 10, java: 10 }, //  return 0
  left: { go: 11, rust: 11, python: 11, java: 12 }, //   left := maxDepth(root.Left)
  right: { go: 12, rust: 12, python: 12, java: 13 }, //  right := maxDepth(root.Right)
  ret: { go: 14, rust: 14, python: 13, java: 14 }, //    return max(left, right) + 1
};

const EXAMPLE = "[3, 9, 20, null, null, 15, 7]";

/** Level by level into nodes with ids 0.. (the root is 0), the way LeetCode and the learner's build do it. */
function build(vals) {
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
function parse(text) {
  const s = String(text ?? "").trim().replace(/^root\s*=\s*/i, "");
  if (!s) return { ok: false, error: `Type the tree level by level, e.g. ${EXAMPLE}. Use [] for an empty tree.` };
  if (/^(\[\s*\]|empty)$/i.test(s)) return { ok: true, args: { vals: [] } };
  const tokens = s.replace(/^\[(.*)\]$/s, "$1").replace(/,/g, " ").trim().split(/\s+/).filter(Boolean);
  const vals = [];
  for (const t of tokens) {
    if (/^(null|nil|none)$/i.test(t)) { vals.push(null); continue; }
    if (/^[+-]?\d+\.\d*$/.test(t)) return { ok: false, error: `Use whole numbers only: "${t}" is not one.` };
    if (!/^[+-]?\d+$/.test(t)) return { ok: false, error: `"${t}" is not a whole number or null. Write the tree like ${EXAMPLE}.` };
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

function run({ vals }) {
  const { nodes, depth } = build(vals);
  const drawn = nodes.map(({ id, val, left, right }) => ({ id, val, left, right }));
  const steps = [];
  const frames = []; // the open calls, outermost first: a node id, or null for a call with nil
  const results = []; // [id, answer] of every node whose call has returned
  const name = (id) => (id === null ? "nil" : String(nodes[id].val));

  const push = (lines, explain, { nil, vars = {}, check, returned = null } = {}) => {
    const now = frames[frames.length - 1];
    const tree = {
      kind: "tree", name: "tree", nodes: drawn.map((n) => ({ ...n })),
      open: frames.filter((id) => id !== null), highlight: now === null ? [] : [now], results: results.map((r) => [...r]),
    };
    if (nil) tree.nil = { ...nil };
    const calls = { kind: "stack", name: "open calls", plain: true, values: frames.map((id) => `root = ${name(id)}`), highlight: [frames.length - 1], size: depth + 1 };
    const step = { lines: { ...lines }, explain, vars: { ...vars, ...(now === null ? {} : { root: nodes[now].val }) } };
    if (check) step.check = check;
    steps.push({ ...step, structures: [tree, calls], returned });
  };

  const call = (id, nil) => {
    frames.push(id);
    const outer = frames.length === 1;
    if (id === null) {
      const where = nil.parent === null ? "The tree is empty: root is nil." : `${name(nil.parent)} has no ${nil.side} child: root is nil.`;
      push(L.base, where, { nil, check: { expr: "root == nil", value: true } });
      push(L.baseRet, "An empty tree has no nodes, so its depth is 0.", { nil, returned: outer ? 0 : null });
      frames.pop();
      return 0;
    }
    const n = nodes[id];
    push(L.base, `Is there a node here? Yes, ${n.val}.`, { check: { expr: "root == nil", value: false } });
    push(L.left, `First ask: how deep is the left side of ${n.val}? This call waits for the answer.`);
    const left = call(n.left, { parent: id, side: "left" });
    push(L.right, `The left side of ${n.val} has depth ${left}. Now ask the right side.`, { vars: { left } });
    const right = call(n.right, { parent: id, side: "right" });
    const answer = Math.max(left, right) + 1;
    results.push([id, answer]);
    push(L.ret, `The deeper side has ${Math.max(left, right)}. Add 1 for ${n.val} itself: ${answer}.`, { vars: { left, right }, returned: outer ? answer : null });
    frames.pop();
    return answer;
  };

  const result = call(nodes.length ? 0 : null, { parent: null, side: "left" });
  return { label: `[${vals.map((v) => (v === null ? "null" : v)).join(", ")}]  →  ${result}`, steps };
}

export const maximumDepthOfBinaryTreeTracer = {
  inputName: "root",
  placeholder: EXAMPLE,
  hint: `Level by level, null for a missing child: up to ${MAX_NODES} nodes on ${MAX_DEPTH} levels, or [] for an empty tree`,
  parse,
  run,
};
