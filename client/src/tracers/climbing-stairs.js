// Tracers for "Climbing Stairs": plain recursion, and recursion that remembers its answers (memoization).
// Both draw the tree of calls: a node is one call, and the number in it is its n. No browser APIs.

const MAX_N = 5; // the tree of calls then has four levels, which is what fits

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const PLAIN = {
  one: { go: 2, rust: 2, python: 2, java: 3 }, //      if n == 1
  oneRet: { go: 3, rust: 3, python: 3, java: 4 }, //   return 1
  two: { go: 5, rust: 5, python: 4, java: 6 }, //      if n == 2
  twoRet: { go: 6, rust: 6, python: 5, java: 7 }, //   return 2
  add: { go: 8, rust: 8, python: 6, java: 9 }, //      return climbStairs(n-1) + climbStairs(n-2)
};
const MEMO = {
  make: { go: 16, rust: 19, python: 13, java: 6 }, //  memo := make(map[int]int)
  start: { go: 17, rust: 20, python: 14, java: 7 }, // return climb(n, memo)
  known: { go: 2, rust: 4, python: 2, java: 11 }, //   if v, ok := memo[n]; ok
  knownRet: { go: 3, rust: 5, python: 3, java: 12 }, // return v
  one: { go: 5, rust: 7, python: 4, java: 14 },
  oneRet: { go: 6, rust: 8, python: 5, java: 15 },
  two: { go: 8, rust: 10, python: 6, java: 17 },
  twoRet: { go: 9, rust: 11, python: 7, java: 18 },
  add: { go: 11, rust: 13, python: 8, java: 20 }, //   memo[n] = climb(n-1, memo) + climb(n-2, memo)
  store: { go: 11, rust: 14, python: 8, java: 20 },
  ret: { go: 12, rust: 15, python: 9, java: 21 }, //   return memo[n]
};

const ways = (k) => (k === 1 ? "1 way" : `${k} ways`);

/** Every call that will be made, as a tree: nodes in the order of the calls. */
function callTree(n, remember) {
  const nodes = [];
  const known = new Set();
  const call = (k) => {
    const node = { id: nodes.length, val: k, left: null, right: null };
    nodes.push(node);
    if (k <= 2 || (remember && known.has(k))) return node.id;
    node.left = call(k - 1);
    node.right = call(k - 2);
    known.add(k);
    return node.id;
  };
  call(n);
  return nodes;
}

function run({ n }, remember) {
  const L = remember ? MEMO : PLAIN;
  const nodes = callTree(n, remember);
  const steps = [];
  const open = []; // ids of the open calls, outermost first
  const results = []; // [id, answer] of every call that has returned
  const memo = [];
  let made = 0;

  const push = (lines, explain, { vars = {}, check, returned = null, key } = {}) => {
    const now = open[open.length - 1];
    const structures = [
      {
        kind: "tree", name: "calls", nodes: nodes.map((x) => ({ ...x })), open: [...open],
        highlight: now === undefined ? [] : [now], results: results.map((r) => [...r]), legend: "Blue: open. Green: its answer.",
      },
    ];
    if (remember) structures.push({ kind: "map", name: "memo", entries: memo.map((e) => [...e]), highlight: key === undefined ? [] : [key] });
    const step = { lines: { ...lines }, explain, vars: { n: now === undefined ? n : nodes[now].val, ...vars, calls: made } };
    if (check) step.check = check;
    steps.push({ ...step, structures, returned });
  };

  const call = (id) => {
    const { val: k, left, right } = nodes[id];
    open.push(id);
    made++;
    const answer = (lines, explain, value, more = {}) => {
      results.push([id, value]);
      push(lines, explain, { ...more, returned: open.length === 1 ? value : null });
      open.pop();
      return value;
    };
    if (remember) {
      const hit = memo.find((e) => e[0] === k);
      push(L.known, hit ? `Is the answer for ${k} in memo? Yes.` : `Is the answer for ${k} in memo? No.`, { check: { expr: "ok", value: Boolean(hit) }, key: hit ? k : undefined });
      if (hit) return answer(L.knownRet, `Hand back ${hit[1]}. No calls below this one.`, hit[1], { vars: { v: hit[1] }, key: k });
    }
    push(L.one, k === 1 ? "One step is left." : `${k} steps are left, not 1.`, { check: { expr: "n == 1", value: k === 1 } });
    if (k === 1) return answer(L.oneRet, "There is 1 way: climb that step.", 1);
    push(L.two, k === 2 ? "Two steps are left." : "Not 2 either, so split the question.", { check: { expr: "n == 2", value: k === 2 } });
    if (k === 2) return answer(L.twoRet, "There are 2 ways: 1 + 1, or 2 at once.", 2);
    push(L.add, `If the first move is 1 step, ${k - 1} are left. How many ways for ${k - 1}?`);
    const a = call(left);
    push(L.add, `That gives ${ways(a)}. If the first move is 2 steps, ${k - 2} ${k === 3 ? "is" : "are"} left. How many ways for ${k - 2}?`, { vars: { [`f(${k - 1})`]: a } });
    const b = call(right);
    const both = { [`f(${k - 1})`]: a, [`f(${k - 2})`]: b };
    if (!remember) return answer(L.add, `Add both: ${a} + ${b} = ${a + b}.`, a + b, { vars: both });
    memo.push([k, a + b]);
    push(L.store, `Add both: ${a} + ${b} = ${a + b}. Write it down in memo.`, { vars: both, key: k });
    return answer(L.ret, `Return the answer for ${k}: ${a + b}.`, a + b, { key: k });
  };

  if (remember) {
    push(L.make, "An empty map. It will hold the answers that are known.");
    push(L.start, "Every call gets the same map.");
  }
  const result = call(0);
  return { label: `n = ${n}  →  ${result}`, steps };
}

function parse(text) {
  const s = String(text ?? "").trim().replace(/^n\s*=\s*/i, "");
  if (!s) return { ok: false, error: `Type the number of steps, 1 to ${MAX_N}.` };
  if (!/^[+-]?\d+$/.test(s)) return { ok: false, error: `"${s}" is not a whole number. Type 1 to ${MAX_N}.` };
  const n = Number(s);
  if (n < 1) return { ok: false, error: "There is at least 1 step." };
  if (n > MAX_N) return { ok: false, error: `Use 1 to ${MAX_N}: a bigger tree of calls does not fit on the page.` };
  return { ok: true, args: { n } };
}

const tracer = (remember) => ({ inputName: "n", placeholder: "4", hint: `The number of steps, 1 to ${MAX_N}`, parse, run: (args) => run(args, remember) });

export const climbingStairsPlainTracer = tracer(false);
export const climbingStairsMemoTracer = tracer(true);
