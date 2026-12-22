// Tracer for "Linked List Cycle": a slow pointer (one node at a time) and a fast one (two at a time).
// No browser APIs.

const MAX_NODES = 8; // all nodes stay in view
const MIN = -99; // three characters at most, so that the nodes fit
const MAX = 999;

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const L = {
  empty: { go: 7, rust: 16, python: 8, java: 8 }, //     if head == nil
  emptyRet: { go: 8, rust: 17, python: 9, java: 9 }, //  return false
  slow: { go: 10, rust: 19, python: 10, java: 11 }, //   slow := head
  fast: { go: 11, rust: 20, python: 11, java: 12 }, //   fast := head.Next
  loop: { go: 12, rust: 21, python: 12, java: 13 }, //   for fast != nil && fast.Next != nil
  same: { go: 13, rust: 22, python: 13, java: 14 }, //   if slow == fast
  found: { go: 14, rust: 23, python: 14, java: 15 }, //  return true
  moveS: { go: 16, rust: 25, python: 15, java: 17 }, //  slow = slow.Next
  moveF: { go: 17, rust: 26, python: 16, java: 18 }, //  fast = fast.Next.Next
  ret: { go: 19, rust: 28, python: 17, java: 20 }, //    return false
};

const EXAMPLE = "3 -> 2 -> 0 -> -4, pos 1";

/** Accepts "3 -> 2 -> 0 -> -4, pos 1", "[3, 2, 0, -4], 1" and "1 2 3" (no pos: no cycle). */
function parse(text) {
  const s = String(text ?? "").trim().replace(/^head\s*=\s*/i, "");
  if (!s) return { ok: false, error: `Type the values and pos, e.g. ${EXAMPLE}. Without pos there is no cycle.` };
  // the values, then pos: after the word pos, or after a closing bracket
  const m = /^(.*?)[\s,;]*\bpos\b\s*[=:]?\s*(\S*)$/i.exec(s) ?? /^(\[.*\])[\s,;]+(\S+)$/.exec(s);
  const list = (m ? m[1] : s).trim();
  const vals = [];
  if (!/^(\[\s*\]|nil|null|none|empty|)$/i.test(list)) {
    const tokens = list.replace(/^\[(.*)\]$/s, "$1").replace(/->|→|,/g, " ").split(/\s+/).filter(Boolean);
    if (tokens.length > MAX_NODES) return { ok: false, error: `Too many nodes: the limit is ${MAX_NODES}.` };
    for (const t of tokens) {
      if (/^[+-]?\d+\.\d*$/.test(t)) return { ok: false, error: `Use whole numbers only: "${t}" is not one.` };
      if (!/^[+-]?\d+$/.test(t)) return { ok: false, error: `"${t}" is not a whole number. Write it like ${EXAMPLE}.` };
      const n = Number(t);
      if (n < MIN || n > MAX) return { ok: false, error: `"${t}" is out of range: use ${MIN} to ${MAX}.` };
      vals.push(n === 0 ? 0 : n);
    }
  }
  if (!m) return { ok: true, args: { vals, pos: -1 } };
  if (!/^[+-]?\d+$/.test(m[2])) return { ok: false, error: "pos is the index of the node that the last one points back to, or -1 for no cycle." };
  const pos = Number(m[2]);
  if (pos < -1 || pos >= vals.length) return { ok: false, error: vals.length ? `pos must be -1 (no cycle) or an index from 0 to ${vals.length - 1}.` : "An empty list has no node to point back to: use pos -1." };
  return { ok: true, args: { vals, pos } };
}

function run({ vals, pos }) {
  const end = vals.length - 1;
  const nodes = vals.map((val, i) => ({ id: i, val, next: i < end ? i + 1 : pos >= 0 ? pos : null }));
  const steps = [];
  const head = vals.length ? 0 : null;
  let slow; // undefined until its line has run
  let fast;
  const name = (id) => (id === null ? "nil" : String(nodes[id].val));
  const next = (id) => nodes[id].next;
  const push = (lines, explain, { highlight = [], check, returned = null } = {}) => {
    const step = { lines: { ...lines }, explain, vars: {} };
    if (typeof slow === "number") step.vars.slow = nodes[slow].val;
    if (typeof fast === "number") step.vars.fast = nodes[fast].val; // a nil pointer points to the nil box instead
    if (check) step.check = check;
    const pointers = { head, ...(slow !== undefined ? { slow } : {}), ...(fast !== undefined ? { fast } : {}) };
    step.structures = [{ kind: "list", layout: "cycle", name: "list", nodes: nodes.map((n) => ({ ...n })), pointers, highlight: [...new Set(highlight)].filter((id) => id !== null) }];
    step.returned = returned;
    steps.push(step);
  };
  const label = (answer) => `${vals.length ? vals.join(" -> ") : "(empty)"}, pos ${pos}  →  ${answer}`;

  push(L.empty, head === null ? "Is the list empty? Yes, head is nil." : "Is the list empty? No, so head.Next is safe to read.", { check: { expr: "head == nil", value: head === null }, highlight: [head] });
  if (head === null) {
    push(L.emptyRet, "No nodes, so no cycle: return false.", { returned: false });
    return { label: label(false), steps };
  }
  slow = head;
  push(L.slow, `slow starts at the head, node ${name(slow)}. It will move one node at a time.`, { highlight: [slow] });
  fast = next(head);
  push(L.fast, fast === null ? "fast starts one node ahead. There is none, so fast is nil."
    : fast === slow ? `fast starts one node ahead. ${name(slow)} points to itself, so that is the same node.`
      : `fast starts one node ahead, at ${name(fast)}. It will move two nodes at a time.`, { highlight: [fast] });
  for (;;) {
    const nil = fast === null ? "fast" : next(fast) === null ? "fast.Next" : null;
    push(L.loop, nil === "fast" ? "fast is nil: it reached the end."
      : nil ? `${name(fast)} is the last node: fast.Next is nil, so the list has an end.`
        : "fast has two more arrows to follow, so go on.", { check: { expr: nil === "fast" ? "fast != nil" : "fast.Next != nil", value: !nil }, highlight: [fast] });
    if (nil) break;
    const met = slow === fast;
    push(L.same, met ? `slow and fast are at the same node, ${name(slow)}.`
      : nodes[slow].val === nodes[fast].val ? `Both hold ${name(slow)}, but they are two different nodes. == compares the nodes, not the values.`
        : `slow is at ${name(slow)}, fast is at ${name(fast)}: not the same node.`, { check: { expr: "slow == fast", value: met }, highlight: [slow, fast] });
    if (met) {
      push(L.found, "Without a cycle, fast would always stay ahead of slow. Return true.", { highlight: [slow], returned: true });
      return { label: label(true), steps };
    }
    slow = next(slow);
    push(L.moveS, `slow moves one node, to ${name(slow)}.`, { highlight: [slow] });
    const over = next(fast);
    const wasLast = fast === end || over === end;
    fast = next(over);
    push(L.moveF, fast === null ? `fast moves two nodes, past ${name(over)}, and is nil.`
      : `fast moves two nodes, over ${name(over)} to ${name(fast)}${wasLast && pos >= 0 ? ", along the arrow back" : ""}.`, { highlight: [fast] });
  }
  push(L.ret, "A list with an end has no cycle. Return false.", { returned: false });
  return { label: label(false), steps };
}

export const linkedListCycleTracer = {
  inputName: "list, pos",
  placeholder: EXAMPLE,
  hint: `Up to ${MAX_NODES} values from head to end, then pos: the index of the node that the last one points back to, or -1.`,
  parse,
  run,
};
