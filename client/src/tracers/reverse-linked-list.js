// Tracers for "Reverse Linked List", one per approach: a loop that turns the arrows around one by one,
// and a recursion that reverses the rest first. Both take the same input. No browser APIs.

const MAX_NODES = 5; // all nodes and arrows stay in view, and so do five open calls
const MIN = -99; // three characters at most, so that the nodes fit
const MAX = 999;

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const LOOP = {
  h: { go: 7, rust: 9, python: 8, java: 8 }, //           h := head
  p: { go: 8, rust: 10, python: 9, java: 9 }, //          var p *ListNode
  loop: { go: 9, rust: 11, python: 10, java: 10 }, //     for h != nil
  t: { go: 10, rust: 12, python: 11, java: 11 }, //       t := h.Next
  turn: { go: 11, rust: 13, python: 12, java: 12 }, //    h.Next = p
  moveP: { go: 12, rust: 14, python: 13, java: 13 }, //   p = h
  moveH: { go: 13, rust: 15, python: 14, java: 14 }, //   h = t
  ret: { go: 15, rust: 17, python: 15, java: 16 }, //     return p
};
const REC = {
  base: { go: 7, python: 8, java: 8 }, //       if head == nil || head.Next == nil
  baseRet: { go: 8, python: 9, java: 10 }, //   return head (in Java the condition takes two lines)
  call: { go: 10, python: 10, java: 12 }, //    newHead := reverseList(head.Next)
  back: { go: 11, python: 11, java: 13 }, //    head.Next.Next = head
  cut: { go: 12, python: 12, java: 14 }, //     head.Next = nil
  ret: { go: 13, python: 13, java: 15 }, //     return newHead
};

const EXAMPLE = "1 -> 2 -> 3 -> 4 -> 5";

/** Accepts "1 -> 2 -> 3", "[1, 2, 3]", "1 2 3", and "[]", "nil" or "empty" for no nodes. */
function parse(text) {
  const s = String(text ?? "").trim().replace(/^head\s*=\s*/i, "");
  if (!s) return { ok: false, error: `Type the values from head to end, e.g. ${EXAMPLE}. Use [] for an empty list.` };
  if (/^(\[\s*\]|nil|null|none|empty)$/i.test(s)) return { ok: true, args: { vals: [] } };
  const inner = s.replace(/^\[(.*)\]$/s, "$1").replace(/->|→|,/g, " ").trim();
  const tokens = inner.split(/\s+/).filter(Boolean);
  if (tokens.length > MAX_NODES) return { ok: false, error: `Too many nodes: the limit is ${MAX_NODES}.` };
  const vals = [];
  for (const t of tokens) {
    if (/^[+-]?\d+\.\d*$/.test(t)) return { ok: false, error: `Use whole numbers only: "${t}" is not one.` };
    if (!/^[+-]?\d+$/.test(t)) return { ok: false, error: `"${t}" is not a whole number. Write the list like ${EXAMPLE}.` };
    const n = Number(t);
    if (n < MIN || n > MAX) return { ok: false, error: `"${t}" is out of range: use ${MIN} to ${MAX}.` };
    vals.push(n === 0 ? 0 : n);
  }
  return { ok: true, args: { vals } };
}

const shown = (vals) => `[${vals.join(", ")}]`;

// The list from a head, following the arrows (at most as many steps as there are nodes).
function follow(nodes, head) {
  const out = [];
  for (let id = head; id !== null && out.length < nodes.length; id = nodes[id].next) out.push(nodes[id].val);
  return out;
}

/** Shared by both: the nodes (ids 0.. in the order of the input), and a step recorder. */
function recorder(vals) {
  const nodes = vals.map((val, i) => ({ id: i, val, next: i + 1 < vals.length ? i + 1 : null }));
  const steps = [];
  const push = (lines, explain, { vars = {}, pointers = {}, highlight = [], check, extra = [], returned = null } = {}) => {
    const step = { lines: { ...lines }, explain, vars };
    if (check) step.check = check;
    const ptr = {};
    for (const [k, id] of Object.entries(pointers)) ptr[k] = id; // null: the pointer is nil
    step.structures = [{ kind: "list", name: "list", nodes: nodes.map((n) => ({ ...n })), pointers: ptr, highlight: [...highlight] }, ...extra];
    step.returned = returned;
    steps.push(step);
  };
  return { nodes, steps, push };
}

const name = (nodes, id) => (id === null ? "nil" : String(nodes[id].val));

function runLoop({ vals }) {
  const { nodes, steps, push } = recorder(vals);
  const head = vals.length ? 0 : null;
  let h = null;
  let p; // undefined until the line that declares it has run
  let t;
  // only pointers to a node are shown as a value; nil ones point to the nil box of the drawing
  const vars = () => Object.fromEntries([["h", h], ["p", p], ["t", t]].filter(([, id]) => id !== null && id !== undefined).map(([k, id]) => [k, nodes[id].val]));
  const at = () => ({ head, h, ...(p !== undefined ? { p } : {}), ...(t !== undefined ? { t } : {}) });
  const step = (lines, explain, o = {}) => push(lines, explain, { vars: vars(), pointers: at(), ...o });

  h = head;
  step(LOOP.h, head === null ? "The list is empty: head is nil, so h starts at nil." : `h starts at the head, node ${name(nodes, h)}.`, { highlight: h === null ? [] : [h] });
  p = null;
  step(LOOP.p, "p is the part that is already reversed. Nothing is reversed yet, so it is nil.");
  for (;;) {
    if (h === null) {
      step(LOOP.loop, vals.length ? "h is nil: every arrow has been turned around." : "h is nil, so the loop does not run at all.", { check: { expr: "h != nil", value: false } });
      break;
    }
    step(LOOP.loop, `h is at node ${name(nodes, h)}, so there is an arrow to turn.`, { check: { expr: "h != nil", value: true }, highlight: [h] });
    t = nodes[h].next;
    step(LOOP.t, t === null ? `Save the rest in t. After ${name(nodes, h)} there is nothing: t is nil.` : `Save the rest in t: node ${name(nodes, t)}. Soon ${name(nodes, h)} will not point there.`, { highlight: [h] });
    nodes[h].next = p;
    step(LOOP.turn, p === null ? `Turn ${name(nodes, h)}'s arrow around: it points to p, which is nil. It is the new end.` : `Turn ${name(nodes, h)}'s arrow around: it now points back to ${name(nodes, p)}.`, { highlight: [h] });
    p = h;
    step(LOOP.moveP, `The reversed part now starts at ${name(nodes, p)}.`, { highlight: [p] });
    h = t;
    step(LOOP.moveH, h === null ? "h moves on to t, which is nil." : `h moves on to the rest, saved in t: node ${name(nodes, h)}.`, { highlight: h === null ? [] : [h] });
  }
  const result = follow(nodes, p);
  step(LOOP.ret, !vals.length ? "Return p: nil, an empty list." : vals.length === 1 ? "Return p: the one node, which was already reversed."
    : `Return p, the new head: ${result.join(" -> ")}. head still points to ${name(nodes, head)}, now the end.`, { returned: result, highlight: p === null ? [] : [p] });
  return { label: `${shown(vals)}  →  ${shown(result)}`, steps };
}

function runRecursive({ vals }) {
  const { nodes, steps, push } = recorder(vals);
  const depth = Math.max(1, vals.length);
  const frames = []; // the head of every open call, outermost first
  let newHead;
  // the open calls, drawn as a stack: the call that runs now is on top
  const calls = () => ({ kind: "stack", name: "open calls", plain: true, values: frames.map((id) => `head = ${name(nodes, id)}`), highlight: frames.length ? [frames.length - 1] : [], size: depth });
  const step = (lines, explain, o = {}) => {
    const head = frames[frames.length - 1];
    const vars = {};
    if (head !== null && head !== undefined) vars.head = nodes[head].val;
    if (newHead !== undefined && newHead !== null) vars.newHead = nodes[newHead].val;
    const pointers = { head, ...(newHead !== undefined ? { newHead } : {}) };
    push(lines, explain, { vars, pointers, extra: [calls()], ...o });
  };

  // returns the id of the new head
  const call = (head) => {
    frames.push(head);
    newHead = undefined; // a new call has its own newHead, not set yet
    const base = head === null || nodes[head].next === null;
    step(REC.base, head === null ? "Is the list empty? Yes, head is nil." : base ? `Does ${name(nodes, head)} have a next node? No: one node is already reversed.`
      : `Is this the end? No: ${name(nodes, head)} still has a next node.`, { check: { expr: head === null ? "head == nil" : "head.Next == nil", value: base }, highlight: head === null ? [] : [head] });
    if (base) {
      step(REC.baseRet, head === null ? "So return head: nil." : `So return it. ${name(nodes, head)} will be the new head.`, { highlight: head === null ? [] : [head], returned: frames.length === 1 ? follow(nodes, head) : null });
      frames.pop();
      return head;
    }
    const next = nodes[head].next;
    step(REC.call, `Trust the call: reverseList(${name(nodes, next)}) reverses everything after ${name(nodes, head)}.`, { highlight: [head] });
    const result = call(next);
    newHead = result;
    step(REC.call, `Back in the call for ${name(nodes, head)}: everything after it is reversed, and newHead is ${name(nodes, newHead)}.`, { highlight: [head] });
    nodes[next].next = head;
    step(REC.back, `${name(nodes, next)} is now the end of the reversed part. Make it point back to ${name(nodes, head)}.`, { highlight: [next] });
    nodes[head].next = null;
    step(REC.cut, `Cut ${name(nodes, head)}'s old arrow. Otherwise ${name(nodes, head)} and ${name(nodes, next)} would point at each other.`, { highlight: [head] });
    const outer = frames.length === 1;
    step(REC.ret, outer ? `Return newHead, ${name(nodes, newHead)}: the whole list is reversed.` : `Return newHead, ${name(nodes, newHead)}, to the call that waits for it.`, { returned: outer ? follow(nodes, newHead) : null });
    frames.pop();
    return newHead;
  };

  const result = follow(nodes, call(vals.length ? 0 : null));
  return { label: `${shown(vals)}  →  ${shown(result)}`, steps };
}

const shared = {
  inputName: "head",
  placeholder: EXAMPLE,
  hint: `Up to ${MAX_NODES} whole numbers (${MIN} to ${MAX}) from head to end, or [] for an empty list`,
  parse,
};
export const reverseListLoopTracer = { ...shared, run: runLoop };
export const reverseListRecursiveTracer = { ...shared, run: runRecursive };
