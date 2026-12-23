// Tracer for "Invert Binary Tree": swap the two children of a node, then do the same in both subtrees.
// No browser APIs.

import { build, inputHint, parse } from "./tree.js";

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const L = {
  base: { go: 8, rust: 8, python: 9, java: 9 }, //      if root == nil
  baseRet: { go: 9, rust: 9, python: 10, java: 10 }, // return nil
  swap: { go: 11, rust: 11, python: 11, java: 14 }, //  root.Left, root.Right = root.Right, root.Left
  left: { go: 12, rust: 12, python: 12, java: 15 }, //  invertTree(root.Left)
  right: { go: 13, rust: 13, python: 13, java: 16 }, // invertTree(root.Right)
  ret: { go: 14, rust: 14, python: 14, java: 17 }, //   return root
};

const EXAMPLE = "[4, 2, 7, 1, 3, 6, 9]";

/** The tree level by level, null for a missing child, like show in the learner's file. */
function show(nodes) {
  const out = [];
  const queue = [nodes.length ? 0 : null];
  while (queue.length) {
    const id = queue.shift();
    if (id === null) { out.push("null"); continue; }
    out.push(String(nodes[id].val));
    queue.push(nodes[id].left, nodes[id].right);
  }
  while (out[out.length - 1] === "null") out.pop();
  return out;
}

function run({ vals }) {
  const { nodes, depth } = build(vals);
  const before = show(nodes).join(", ");
  const steps = [];
  const frames = []; // the open calls, outermost first: a node id, or null for a call with nil
  const done = []; // nodes whose call has returned
  const name = (id) => (id === null ? "nil" : String(nodes[id].val));

  const push = (lines, explain, { nil, check, returned = null } = {}) => {
    const now = frames[frames.length - 1];
    const tree = {
      kind: "tree", name: "tree", nodes: nodes.map(({ id, val, left, right }) => ({ id, val, left, right })),
      open: frames.filter((id) => id !== null), highlight: now === null ? [] : [now], results: done.map((id) => [id, "✓"]),
      legend: "Green: mirrored from that node down.",
    };
    if (nil) tree.nil = { ...nil };
    const calls = { kind: "stack", name: "open calls", plain: true, values: frames.map((id) => `root = ${name(id)}`), highlight: [frames.length - 1], size: depth + 1 };
    const step = { lines: { ...lines }, explain, vars: now === null ? {} : { root: nodes[now].val } };
    if (check) step.check = check;
    steps.push({ ...step, structures: [tree, calls], returned });
  };

  const call = (id, nil) => {
    frames.push(id);
    const outer = frames.length === 1;
    if (id === null) {
      const where = nil.parent === null ? "The tree is empty: root is nil." : `${name(nil.parent)} has no ${nil.side} child: root is nil.`;
      push(L.base, where, { nil, check: { expr: "root == nil", value: true } });
      push(L.baseRet, "An empty tree has nothing to swap, so return nil.", { nil, returned: outer ? "[]" : null });
      frames.pop();
      return;
    }
    const n = nodes[id];
    push(L.base, `Is there a node here? Yes, ${n.val}.`, { check: { expr: "root == nil", value: false } });
    const leaf = n.left === null && n.right === null;
    [n.left, n.right] = [n.right, n.left];
    push(L.swap, leaf ? `${n.val} has no children, so both sides are nil and the swap changes nothing.` : `Swap the children of ${n.val}: left is now ${name(n.left)}, right is now ${name(n.right)}.`);
    push(L.left, `Now mirror what is on the left of ${n.val}. This call waits until that is done.`);
    call(n.left, { parent: id, side: "left" });
    push(L.right, `The left side of ${n.val} is done. Now mirror the right side.`);
    call(n.right, { parent: id, side: "right" });
    done.push(id);
    push(L.ret, outer ? `Both sides are done, so the whole tree is mirrored. Return its root, ${n.val}.` : `Both sides of ${n.val} are done. Go back to the call that waits.`, { returned: outer ? `[${show(nodes).join(",")}]` : null });
    frames.pop();
  };

  call(nodes.length ? 0 : null, { parent: null, side: "left" });
  return { label: `[${before}]  →  [${show(nodes).join(", ")}]`, steps };
}

export const invertBinaryTreeTracer = {
  inputName: "root",
  placeholder: EXAMPLE,
  hint: inputHint,
  parse: (text) => parse(text, EXAMPLE),
  run,
};
