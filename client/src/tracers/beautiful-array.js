// Tracer for "Beautiful Array": start with [1] and grow it, odd numbers first and then even numbers.
// No browser APIs.

const MAX_N = 10; // about 70 steps, and ten numbers still fit in one row

// Line numbers of each executed line, per language (same as the solutions in the JSON).
const L = {
  start: { go: 2, rust: 2, python: 2, java: 6 }, //    res := []int{1}
  loop: { go: 3, rust: 3, python: 3, java: 7 }, //     for len(res) < n
  next: { go: 4, rust: 4, python: 4, java: 8 }, //     next := []int{}
  odd: { go: 6, rust: 6, python: 6, java: 10 }, //     if 2*r-1 <= n
  addOdd: { go: 7, rust: 7, python: 7, java: 11 }, //  next = append(next, 2*r-1)
  even: { go: 11, rust: 11, python: 9, java: 15 }, //  if 2*r <= n
  addEven: { go: 12, rust: 12, python: 10, java: 16 }, // next = append(next, 2*r)
  swap: { go: 15, rust: 15, python: 11, java: 19 }, // res = next
  ret: { go: 17, rust: 17, python: 12, java: 21 }, //  return res
};

function run({ n }) {
  const steps = [];
  let res = [1];
  let next = null;

  const push = (lines, explain, { at, check, added = false, returned = null } = {}) => {
    const structures = [
      { kind: "array", name: "res", values: [...res], pointers: at === undefined ? {} : { r: at }, highlight: at === undefined ? [] : [at] },
    ];
    if (next) structures.push({ kind: "array", name: "next", values: [...next], highlight: added ? [next.length - 1] : [] });
    const step = { lines: { ...lines }, explain, vars: at === undefined ? { n } : { n, r: res[at] } };
    if (check) step.check = check;
    steps.push({ ...step, structures, returned });
  };

  push(L.start, "Start with the array for n = 1. One number is always beautiful.");
  for (;;) {
    const go = res.length < n;
    const has = `res has ${res.length} ${res.length === 1 ? "number" : "numbers"}`;
    push(L.loop, go ? `${has}, and we need ${n}. Go round again.` : `${has}: that is all we need.`, { check: { expr: "len(res) < n", value: go } });
    if (!go) break;
    next = [];
    push(L.next, "An empty array for the bigger answer.");
    res.forEach((r, at) => {
      const v = 2 * r - 1;
      const fits = v <= n;
      push(L.odd, `Odd half: ${r} turns into 2 × ${r} - 1 = ${v}. ${fits ? "That fits." : `That is above ${n}: leave it out.`}`, { at, check: { expr: "2*r-1 <= n", value: fits } });
      if (!fits) return;
      next.push(v);
      push(L.addOdd, `Put ${v} at the end of next.`, { at, added: true });
    });
    res.forEach((r, at) => {
      const v = 2 * r;
      const fits = v <= n;
      push(L.even, `Even half: ${r} turns into 2 × ${r} = ${v}. ${fits ? "That fits." : `That is above ${n}: leave it out.`}`, { at, check: { expr: "2*r <= n", value: fits } });
      if (!fits) return;
      next.push(v);
      push(L.addEven, `Put ${v} at the end of next.`, { at, added: true });
    });
    res = next;
    next = null;
    push(L.swap, `next takes the place of res. It holds 1 to ${res.length}, odd numbers first.`);
  }
  push(L.ret, `Return the beautiful array for ${n}.`, { returned: [...res] });
  return { label: `n = ${n}  →  [${res.join(", ")}]`, steps };
}

function parse(text) {
  const s = String(text ?? "").trim().replace(/^n\s*=\s*/i, "");
  if (!s) return { ok: false, error: `Type how many numbers, 1 to ${MAX_N}.` };
  if (!/^[+-]?\d+$/.test(s)) return { ok: false, error: `"${s}" is not a whole number. Type 1 to ${MAX_N}.` };
  const n = Number(s);
  if (n < 1) return { ok: false, error: "The array has at least 1 number." };
  if (n > MAX_N) return { ok: false, error: `Use 1 to ${MAX_N}: a bigger array takes too many steps to watch.` };
  return { ok: true, args: { n } };
}

export const beautifulArrayTracer = { inputName: "n", placeholder: "7", hint: `How many numbers, 1 to ${MAX_N}`, parse, run };
