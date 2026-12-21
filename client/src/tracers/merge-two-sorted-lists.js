// Tracer for "Merge Two Sorted Lists": a dummy node (temp) and a tail that always takes the smaller head.
// No browser APIs.
//
// The drawing keeps every node in one place. list1 is the top row, list2 the bottom row, and the dummy sits
// between them on the left. Each node's column is its place in the merged list, so at the end the arrows
// read from left to right, zigzagging between the rows. Only arrows change: no node is made or moved.

const MAX_NODES = 6; // both lists together: six nodes, the dummy and the nil box fit side by side
const MIN = -99; // three characters at most, so that the nodes fit
const MAX = 99;

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const L = {
  temp: { go: 7, rust: 12, python: 8, java: 9 }, //       temp := &ListNode{}
  tail: { go: 8, rust: 13, python: 9, java: 10 }, //      tail := temp
  loop: { go: 9, rust: 14, python: 10, java: 11 }, //     for list1 != nil && list2 != nil
  cmp: { go: 10, rust: 15, python: 11, java: 12 }, //     if list1.Val <= list2.Val
  link1: { go: 11, rust: 16, python: 12, java: 13 }, //   tail.Next = list1
  move1: { go: 12, rust: 17, python: 13, java: 14 }, //   tail = tail.Next
  next1: { go: 13, rust: 18, python: 14, java: 15 }, //   list1 = list1.Next
  link2: { go: 15, rust: 20, python: 16, java: 17 }, //   tail.Next = list2
  move2: { go: 16, rust: 21, python: 17, java: 18 }, //   tail = tail.Next
  next2: { go: 17, rust: 22, python: 18, java: 19 }, //   list2 = list2.Next
  ends: { go: 20, rust: 25, python: 19, java: 22 }, //    if list1 == nil
  rest2: { go: 21, rust: 26, python: 20, java: 23 }, //   tail.Next = list2
  rest1: { go: 23, rust: 28, python: 22, java: 25 }, //   tail.Next = list1
  ret: { go: 25, rust: 30, python: 23, java: 27 }, //     return temp.Next
};

const EXAMPLE = "1 -> 2 -> 4; 1 -> 3 -> 4";

/** One list: "1 -> 2 -> 4", "[1, 2, 4]", "1 2 4", or "[]", "nil", "empty" for no nodes. */
function parseList(text, which) {
  const s = String(text ?? "").trim().replace(new RegExp(`^${which}\\s*=\\s*`, "i"), "");
  if (!s || /^(\[\s*\]|nil|null|none|empty|\(empty\))$/i.test(s)) return { ok: true, vals: [] };
  const inner = s.replace(/^\[(.*)\]$/s, "$1").replace(/->|→|,/g, " ").trim();
  const vals = [];
  for (const t of inner.split(/\s+/).filter(Boolean)) {
    if (/^[+-]?\d+\.\d*$/.test(t)) return { ok: false, error: `Use whole numbers only: "${t}" is not one.` };
    if (!/^[+-]?\d+$/.test(t)) return { ok: false, error: `"${t}" is not a whole number. Write the lists like ${EXAMPLE}.` };
    const n = Number(t);
    if (n < MIN || n > MAX) return { ok: false, error: `"${t}" is out of range: use ${MIN} to ${MAX}.` };
    vals.push(n === 0 ? 0 : n);
  }
  for (let i = 1; i < vals.length; i++) {
    if (vals[i] < vals[i - 1]) return { ok: false, error: `${which} must be sorted: ${vals[i]} comes after ${vals[i - 1]}.` };
  }
  return { ok: true, vals };
}

/** Two lists, split by ";" or "|", or two lists in brackets: "[1, 2, 4], [1, 3, 4]". */
function parse(text) {
  const s = String(text ?? "").trim();
  if (!s) return { ok: false, error: `Type both lists, split by a semicolon, e.g. ${EXAMPLE}. Use [] for an empty list.` };
  let parts;
  const brackets = s.match(/^(?:list1\s*=\s*)?(\[[^[\]]*\])\s*[,;|]?\s*(?:list2\s*=\s*)?(\[[^[\]]*\])$/i);
  if (brackets) parts = [brackets[1], brackets[2]];
  else parts = s.split(/[;|]/);
  if (parts.length !== 2) return { ok: false, error: `Type exactly two lists, split by a semicolon, e.g. ${EXAMPLE}.` };
  const a = parseList(parts[0], "list1");
  if (!a.ok) return a;
  const b = parseList(parts[1], "list2");
  if (!b.ok) return b;
  if (a.vals.length + b.vals.length > MAX_NODES) return { ok: false, error: `Too many nodes: the limit is ${MAX_NODES} for both lists together.` };
  return { ok: true, args: { list1: a.vals, list2: b.vals } };
}

const shown = (vals) => `[${vals.join(", ")}]`;

function run({ list1: vals1, list2: vals2 }) {
  // ids: 0 is the dummy, then list1's nodes, then list2's nodes
  const n1 = vals1.length;
  const nodes = [
    { id: 0, val: 0, next: null, row: 1, col: 0 },
    ...vals1.map((val, i) => ({ id: 1 + i, val, next: i + 1 < n1 ? 2 + i : null, row: 0, col: 0 })),
    ...vals2.map((val, i) => ({ id: 1 + n1 + i, val, next: i + 1 < vals2.length ? 2 + n1 + i : null, row: 2, col: 0 })),
  ];
  // the column of each node is its place in the merged list (ties take list1 first, as <= does)
  {
    let i = 0;
    let j = 0;
    let col = 1;
    while (i < n1 || j < vals2.length) {
      if (j >= vals2.length || (i < n1 && vals1[i] <= vals2[j])) nodes[1 + i++].col = col++;
      else nodes[1 + n1 + j++].col = col++;
    }
  }
  const cols = n1 + vals2.length + 1;
  const name = (id) => (id === null ? "nil" : id === 0 ? "the dummy" : String(nodes[id].val));

  let list1 = n1 ? 1 : null;
  let list2 = vals2.length ? 1 + n1 : null;
  let temp; // undefined until the line that makes it has run
  let tail;
  const steps = [];
  const step = (lines, explain, { highlight = [], check, returned = null } = {}) => {
    const s = { lines: { ...lines }, explain, vars: {} };
    // a pointer to a real node shows its value; nil ones point to the nil box, and the dummy has no real value
    for (const [k, id] of [["list1", list1], ["list2", list2], ["tail", tail]]) if (id !== null && id !== undefined && id !== 0) s.vars[k] = nodes[id].val;
    if (check) s.check = check;
    const pointers = { list1, list2 };
    if (temp !== undefined) Object.assign(pointers, { temp });
    if (tail !== undefined) Object.assign(pointers, { tail });
    const shownNodes = temp === undefined ? nodes.slice(1) : nodes;
    s.structures = [{ kind: "list", name: "nodes", layout: "rows", cols, nodes: shownNodes.map((n) => ({ ...n })), pointers, highlight: [...highlight] }];
    s.returned = returned;
    steps.push(s);
  };

  temp = 0;
  step(L.temp, "Make one empty node, the dummy. The merged list will hang after it, so there is always a node to attach to.", { highlight: [0] });
  tail = 0;
  step(L.tail, "tail marks the last node of the merged list. For now that is the dummy.", { highlight: [0] });
  for (;;) {
    const both = list1 !== null && list2 !== null;
    if (!both) {
      const empty = list1 === null && list2 === null ? "Both lists are empty" : list1 === null ? "list1 is empty" : "list2 is empty";
      step(L.loop, `${empty}, so the loop stops.`, { check: { expr: "list1 != nil && list2 != nil", value: false } });
      break;
    }
    step(L.loop, `Both lists still have nodes: ${name(list1)} and ${name(list2)}.`, { check: { expr: "list1 != nil && list2 != nil", value: true }, highlight: [list1, list2] });
    const a = nodes[list1].val;
    const b = nodes[list2].val;
    const first = a <= b;
    step(L.cmp, first ? (a === b ? `${a} <= ${b}: equal, so take list1's ${a} first.` : `${a} <= ${b}: list1's head is the smaller one.`)
      : `${a} <= ${b} is false: list2's head, ${b}, is smaller.`, { check: { expr: "list1.Val <= list2.Val", value: first }, highlight: [list1, list2] });
    const take = first ? list1 : list2;
    const from = first ? "list1" : "list2";
    nodes[tail].next = take;
    const after = tail === 0 ? "the dummy" : `tail (${name(tail)})`;
    step(first ? L.link1 : L.link2, `Hang ${from}'s head, ${name(take)}, after ${after}: only an arrow changes. No new node is made.`, { highlight: [take] });
    tail = take;
    step(first ? L.move1 : L.move2, `tail moves on to this ${name(tail)}, the new end of the merged list.`, { highlight: [tail] });
    if (first) list1 = nodes[list1].next;
    else list2 = nodes[list2].next;
    const now = first ? list1 : list2;
    step(first ? L.next1 : L.next2, now === null ? `${from} moves on: it was its last node, so ${from} is nil now.`
      : `${from} moves on to ${name(now)}. tail's arrow points there too, for now.`, { highlight: now === null ? [] : [now] });
  }
  const empty1 = list1 === null;
  step(L.ends, empty1 ? (list2 === null ? "Is list1 empty? Yes (so is list2)." : `Is list1 empty? Yes, so what is left is in list2, from ${name(list2)} on.`)
    : `Is list1 empty? No: its rest, from ${name(list1)} on, is left over.`, { check: { expr: "list1 == nil", value: empty1 } });
  const rest = empty1 ? list2 : list1;
  nodes[tail].next = rest;
  const restLen = (() => { let c = 0; for (let id = rest; id !== null; id = nodes[id].next) c++; return c; })();
  step(empty1 ? L.rest2 : L.rest1, rest === null ? "Attach it: there is nothing left, so tail's next stays nil."
    : `Attach the rest in one go: ${restLen === 1 ? `${name(rest)} is` : `${restLen} nodes are`} already sorted and linked, so one arrow is enough.`, { highlight: rest === null ? [] : [rest] });
  const result = [];
  for (let id = nodes[0].next; id !== null; id = nodes[id].next) result.push(nodes[id].val);
  step(L.ret, result.length ? `Return temp.Next, the node after the dummy: ${result.join(" → ")}.` : "Return temp.Next: nil, because both lists were empty.",
    { returned: result, highlight: nodes[0].next === null ? [] : [nodes[0].next] });
  return { label: `${shown(vals1)} + ${shown(vals2)}  →  ${shown(result)}`, steps };
}

export const mergeTwoSortedListsTracer = {
  inputName: "list1; list2",
  placeholder: EXAMPLE,
  hint: `Two sorted lists split by ";", up to ${MAX_NODES} whole numbers (${MIN} to ${MAX}) together; [] is empty`,
  parse,
  run,
};
