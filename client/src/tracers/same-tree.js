// Tracer for "Same Tree": walk both trees in step, and stop at the first difference.
// No browser APIs.

import { MAX_DEPTH, build, parse as parseTree } from "./tree.js";

const MAX_NODES = 5; // in each tree, so that both stand side by side. The blue path shows the open calls

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const L = {
  base: { go: 8, rust: 8, python: 9, java: 9 }, //       if p == nil || q == nil
  baseRet: { go: 9, rust: 9, python: 10, java: 10 }, //  return p == q
  val: { go: 11, rust: 11, python: 12, java: 12 }, //    p.Val == q.Val &&
  left: { go: 12, rust: 12, python: 13, java: 13 }, //   isSameTree(p.Left, q.Left) &&
  right: { go: 13, rust: 13, python: 14, java: 14 }, //  isSameTree(p.Right, q.Right)
};

const EXAMPLE = "[1, 2, 3]; [1, 2, 3]";

/** Two trees, split by ";" or "|", or two trees in brackets: "[1, 2], [1, null, 2]". */
function parse(text) {
  const s = String(text ?? "").trim();
  if (!s) return { ok: false, error: `Type both trees level by level, split by a semicolon, e.g. ${EXAMPLE}. Use [] for an empty tree.` };
  const brackets = s.match(/^(?:p\s*=\s*)?(\[[^[\]]*\])\s*[,;|]?\s*(?:q\s*=\s*)?(\[[^[\]]*\])$/i);
  const parts = brackets ? [brackets[1], brackets[2]] : s.split(/[;|]/);
  if (parts.length !== 2) return { ok: false, error: `Type exactly two trees, split by a semicolon, e.g. ${EXAMPLE}.` };
  const trees = [];
  for (const [i, name] of ["p", "q"].entries()) {
    const tree = parseTree(parts[i].trim().replace(new RegExp(`^${name}\\s*=\\s*`, "i"), "") || "[]", "[1, null, 2]");
    if (!tree.ok) return { ok: false, error: `${name}: ${tree.error}` };
    if (tree.args.vals.filter((v) => v !== null).length > MAX_NODES) return { ok: false, error: `${name}: too many nodes, the limit is ${MAX_NODES} in each tree.` };
    trees.push(tree.args.vals);
  }
  return { ok: true, args: { p: trees[0], q: trees[1] } };
}

const shown = (vals) => `[${vals.map((v) => (v === null ? "null" : v)).join(", ")}]`;

function run({ p: pVals, q: qVals }) {
  const p = build(pVals);
  const q = build(qVals);
  const frames = []; // the open calls, outermost first: { p, q }, each a node id or null
  const same = { p: [], q: [] }; // ids of the nodes whose call has answered true
  const steps = [];
  const val = (tree, id) => (id === null ? "nil" : String(tree.nodes[id].val));

  // at: the place of the running call, { p, q, side }, with the ids of the two parents
  const push = (lines, explain, at, { check, returned = null } = {}) => {
    const now = frames[frames.length - 1];
    const draw = (name, tree) => {
      const d = {
        kind: "tree", name, nodes: tree.nodes.map((n) => ({ id: n.id, val: n.val, left: n.left, right: n.right })),
        open: frames.map((f) => f[name]).filter((id) => id !== null), highlight: now[name] === null ? [] : [now[name]],
        results: same[name].map((id) => [id, "✓"]), legend: "✓: same from here down",
      };
      if (now[name] === null) d.nil = { parent: at[name], side: at.side };
      return d;
    };
    const vars = {};
    if (now.p !== null) vars.p = p.nodes[now.p].val;
    if (now.q !== null) vars.q = q.nodes[now.q].val;
    const step = { lines: { ...lines }, explain, vars };
    if (check) step.check = check;
    steps.push({ ...step, structures: [draw("p", p), draw("q", q)], returned });
  };

  const call = (a, b, at) => {
    frames.push({ p: a, q: b });
    const outer = frames.length === 1;
    const done = (answer) => { frames.pop(); return answer; };
    const end = (answer) => (outer ? answer : null);
    const [va, vb] = [val(p, a), val(q, b)];
    const missing = a === null || b === null;
    if (missing) {
      const both = a === null && b === null;
      const where = both ? "Both are nil here." : a === null ? `p is nil here, but q has ${vb}.` : `q is nil here, but p has ${va}.`;
      push(L.base, where, at, { check: { expr: "p == nil || q == nil", value: true } });
      push(L.baseRet, both ? "nil == nil is true: two empty trees are the same." : "One is nil and the other is not: the shapes differ, so false.", at, { returned: end(both) });
      return done(both);
    }
    push(L.base, `Is one of them nil? No: ${va} and ${vb}.`, at, { check: { expr: "p == nil || q == nil", value: false } });
    if (va !== vb) {
      push(L.val, `${va} and ${vb} differ. && stops at the first false: the sides are not looked at.`, at, { check: { expr: "p.Val == q.Val", value: false }, returned: end(false) });
      return done(false);
    }
    push(L.val, `Both hold ${va}. So far so good, && goes on.`, at, { check: { expr: "p.Val == q.Val", value: true } });
    const [na, nb] = [p.nodes[a], q.nodes[b]];
    push(L.left, `Are the left sides of the two ${va}s the same? This call waits for the answer.`, at);
    if (!call(na.left, nb.left, { p: a, q: b, side: "left" })) {
      push(L.left, `The left sides differ. && stops here: the right sides of the two ${va}s are not looked at.`, at, { returned: end(false) });
      return done(false);
    }
    push(L.right, "The left sides are the same. Now ask about the right sides.", at);
    const answer = call(na.right, nb.right, { p: a, q: b, side: "right" });
    if (answer) { same.p.push(a); same.q.push(b); }
    push(L.right, answer ? `The value, the left and the right all match, so the trees from ${va} down are the same.` : "The right sides differ, so the answer is false.", at, { returned: end(answer) });
    return done(answer);
  };

  const result = call(p.nodes.length ? 0 : null, q.nodes.length ? 0 : null, { p: null, q: null, side: "left" });
  return { label: `${shown(pVals)} and ${shown(qVals)}  →  ${result}`, steps };
}

export const sameTreeTracer = {
  inputName: "p; q",
  placeholder: EXAMPLE,
  hint: `Both trees level by level, split by a semicolon: up to ${MAX_NODES} nodes on ${MAX_DEPTH} levels each, null for a missing child, [] for an empty tree`,
  parse,
  run,
};
