// Tracer for "Maximum Depth of Binary Tree": the depth of a tree is 1 more than that of its deeper side.
// No browser APIs.

import { build, inputHint, parse } from "./tree.js";

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const L = {
  base: { go: 8, rust: 8, python: 9, java: 9 }, //       if root == nil
  baseRet: { go: 9, rust: 9, python: 10, java: 10 }, //  return 0
  left: { go: 11, rust: 11, python: 11, java: 12 }, //   left := maxDepth(root.Left)
  right: { go: 12, rust: 12, python: 12, java: 13 }, //  right := maxDepth(root.Right)
  ret: { go: 14, rust: 14, python: 13, java: 14 }, //    return max(left, right) + 1
};

const EXAMPLE = "[3, 9, 20, null, null, 15, 7]";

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
  hint: inputHint,
  parse: (text) => parse(text, EXAMPLE),
  run,
};
