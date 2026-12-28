// Tracer for "Odd Even Linked List": two chains grow side by side, then the even one is hung after the odd one.
// No browser APIs.
//
// Every node stays in one place: the odd positions in the top row, the even positions in the bottom row. So the
// arrows zigzag at first, and at the end they run along the top row and then along the bottom row.

const MAX_NODES = 7; // seven nodes and the nil box fit side by side
const MIN = -99; // three characters at most, so that the nodes fit
const MAX = 999;

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const L = {
  base: { go: 7, rust: 10, python: 8, java: 8 }, //     if head == nil || head.Next == nil
  baseRet: { go: 8, rust: 10, python: 9, java: 9 }, //  return head
  odd: { go: 10, rust: 10, python: 10, java: 11 }, //   odd := head
  even: { go: 11, rust: 11, python: 11, java: 12 }, //  even := head.Next
  first: { go: 12, rust: 9, python: 12, java: 13 }, //  evenHead := even
  loop: { go: 13, rust: 12, python: 13, java: 14 }, //  for even != nil && even.Next != nil
  linkOdd: { go: 14, rust: 14, python: 14, java: 15 }, // odd.Next = even.Next
  moveOdd: { go: 15, rust: 15, python: 15, java: 16 }, // odd = odd.Next
  linkEven: { go: 16, rust: 16, python: 16, java: 17 }, // even.Next = odd.Next
  moveEven: { go: 17, rust: 17, python: 17, java: 18 }, // even = even.Next
  join: { go: 19, rust: 20, python: 18, java: 20 }, //  odd.Next = evenHead
  ret: { go: 20, rust: 21, python: 19, java: 21 }, //   return head
};

const EXAMPLE = "1 -> 2 -> 3 -> 4 -> 5";

/** Accepts "1 -> 2 -> 3", "[1, 2, 3]", "1 2 3", and "[]", "nil" or "empty" for no nodes. */
function parse(text) {
  const s = String(text ?? "").trim().replace(/^head\s*=\s*/i, "");
  if (!s) return { ok: false, error: `Type the values from head to end, e.g. ${EXAMPLE}. Use [] for an empty list.` };
  if (/^(\[\s*\]|nil|null|none|empty|\(empty\))$/i.test(s)) return { ok: true, args: { vals: [] } };
  const tokens = s.replace(/^\[(.*)\]$/s, "$1").replace(/->|→|,/g, " ").trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return { ok: false, error: `Write the list like ${EXAMPLE}.` };
  if (tokens.length > MAX_NODES) return { ok: false, error: `Too many nodes: the limit is ${MAX_NODES}.` };
  const vals = [];
  for (const t of tokens) {
    if (!/^[+-]?\d+$/.test(t)) return { ok: false, error: `"${t}" is not a whole number. Write the list like ${EXAMPLE}.` };
    const n = Number(t);
    if (n < MIN || n > MAX) return { ok: false, error: `"${t}" is out of range: use ${MIN} to ${MAX}.` };
    vals.push(n === 0 ? 0 : n);
  }
  return { ok: true, args: { vals } };
}

const shown = (vals) => `[${vals.join(", ")}]`;

function run({ vals }) {
  const nodes = vals.map((val, i) => ({ id: i, val, next: i + 1 < vals.length ? i + 1 : null, row: i % 2 ? 2 : 0, col: i }));
  const name = (id) => (id === null ? "nil" : String(nodes[id].val));
  const steps = [];
  const at = { head: vals.length ? 0 : null }; // the pointers that exist so far
  const step = (lines, explain, { highlight = [], check, returned = null } = {}) => {
    const s = { lines: { ...lines }, explain, vars: {} };
    for (const k of ["odd", "even"]) if (at[k] !== undefined && at[k] !== null) s.vars[k] = nodes[at[k]].val;
    if (check) s.check = check;
    s.structures = [{ kind: "list", name: "list", layout: "rows", cols: Math.max(1, vals.length), nodes: nodes.map((n) => ({ ...n })), pointers: { ...at }, highlight: highlight.filter((id) => id !== null) }];
    steps.push({ ...s, returned });
  };
  const values = () => {
    const out = [];
    for (let id = at.head; id !== null && out.length < nodes.length; id = nodes[id].next) out.push(nodes[id].val);
    return out;
  };

  const short = vals.length < 2;
  step(L.base, !vals.length ? "The list is empty." : short ? "There is only one node." : "There are at least two nodes, so there is something to do.", { check: { expr: vals.length ? "head.Next == nil" : "head == nil", value: short }, highlight: [at.head] });
  if (short) {
    step(L.baseRet, "Nothing to move. Return head as it is.", { returned: values(), highlight: [at.head] });
    return { label: `${shown(vals)}  →  ${shown(vals)}`, steps };
  }
  at.odd = 0;
  step(L.odd, `odd is the end of the odd chain. It starts at the first node, ${name(0)}.`, { highlight: [0] });
  at.even = 1;
  step(L.even, `even is the end of the even chain. It starts at the second node, ${name(1)}.`, { highlight: [1] });
  at.evenHead = 1;
  step(L.first, "evenHead remembers where the even chain begins. We need it at the very end.", { highlight: [1] });
  for (;;) {
    const next = at.even === null ? null : nodes[at.even].next;
    const go = next !== null;
    step(L.loop, go ? `After ${name(at.even)} comes ${name(next)}, the next odd place.` : at.even === null ? "even is nil: the list ended at an odd place." : `Nothing comes after ${name(at.even)}: no odd place is left.`,
      { check: { expr: at.even === null ? "even != nil" : "even.Next != nil", value: go }, highlight: [at.even] });
    if (!go) break;
    nodes[at.odd].next = next;
    step(L.linkOdd, `${name(at.odd)} now points to ${name(next)} and skips ${name(at.even)}.`, { highlight: [at.odd] });
    at.odd = next;
    step(L.moveOdd, `odd moves on to ${name(next)}.`, { highlight: [at.odd] });
    const after = nodes[at.odd].next;
    nodes[at.even].next = after;
    step(L.linkEven, after === null ? `Nothing comes after ${name(at.odd)}, so ${name(at.even)} points to nil.` : `${name(at.even)} now points to ${name(after)} and skips ${name(at.odd)}.`, { highlight: [at.even] });
    at.even = after;
    step(L.moveEven, after === null ? "even moves on to nil." : `even moves on to ${name(after)}.`, { highlight: [after] });
  }
  nodes[at.odd].next = at.evenHead;
  step(L.join, `Hang the even chain after the odd one: ${name(at.odd)} points to evenHead, ${name(at.evenHead)}.`, { highlight: [at.odd] });
  const result = values();
  step(L.ret, "Return head. It is still the first node.", { returned: result, highlight: [at.head] });
  return { label: `${shown(vals)}  →  ${shown(result)}`, steps };
}

export const oddEvenLinkedListTracer = {
  inputName: "head",
  placeholder: EXAMPLE,
  hint: `Up to ${MAX_NODES} whole numbers (${MIN} to ${MAX}) from head to end, or [] for an empty list`,
  parse,
  run,
};
