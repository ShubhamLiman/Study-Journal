// Pure helpers for the concept player (no React, so Node can import them).

const arr = (v) => (Array.isArray(v) ? v : []);

const opWords = (w) => (w?.op === 'lock' ? `the lock ${w.mutex}` : w?.op === 'wait' ? w.waitGroup : `${w?.op === 'send' ? 'send to' : 'receive from'} ${w?.channel}`);

/** "running", "blocked on receive from c", "sleeping until 150 ms" ... */
export function stateWords(g) {
  const state = g?.state;
  if (state === 'blocked') {
    const w = arr(g.waitingFor);
    if (w.length === 0) return 'blocked';
    if (w.length === 1) return w[0]?.op === 'lock' || w[0]?.op === 'wait' ? `waiting for ${opWords(w[0])}` : `blocked on ${opWords(w[0])}`;
    return `blocked in select: ${w.map(opWords).join(' or ')}`;
  }
  if (state === 'sleeping') return typeof g.until === 'number' ? `sleeping until ${g.until} ms` : 'sleeping';
  return String(state || 'ready');
}

/** Names of the goroutines blocked on this channel with this op ('send' or 'receive'). */
export function waitingOn(goroutines, channel, op) {
  return arr(goroutines)
    .filter((g) => g?.state === 'blocked' && arr(g.waitingFor).some((w) => w?.channel === channel && w?.op === op))
    .map((g) => g.name);
}

/** Names of the goroutines waiting in Lock() of this mutex. */
export function waitingForLock(goroutines, mutex) {
  return arr(goroutines)
    .filter((g) => g?.state === 'blocked' && arr(g.waitingFor).some((w) => w?.op === 'lock' && w?.mutex === mutex))
    .map((g) => g.name);
}

/** Names of the goroutines waiting in Wait() of this WaitGroup. */
export function waitingForGroup(goroutines, waitGroup) {
  return arr(goroutines)
    .filter((g) => g?.state === 'blocked' && arr(g.waitingFor).some((w) => w?.op === 'wait' && w?.waitGroup === waitGroup))
    .map((g) => g.name);
}

/** "reads 0", "writes 1", or "is reading" when the access has no value yet. A map key: 'sets ["/a"] = true'. */
export function accessWords(access) {
  const write = access?.op === 'write';
  if (typeof access?.key === 'string') {
    const at = `["${access.key}"]`;
    if (typeof access.value !== 'string') return write ? `is writing ${at}` : `is reading ${at}`;
    return write ? `sets ${at} = ${access.value}` : `reads ${at}: ${access.value}`;
  }
  if (typeof access?.value !== 'string') return write ? 'is writing' : 'is reading';
  return `${write ? 'writes' : 'reads'} ${access.value}`;
}

/** [{ key, val }] from the text Go prints for a map, "map[/:true /cmd/:true]" (Go sorts the keys). */
export function mapEntries(text) {
  const m = /^map\[(.*)\]$/s.exec(typeof text === 'string' ? text : '');
  if (!m || !m[1]) return [];
  return m[1].split(' ').filter(Boolean).map((part) => {
    const at = part.lastIndexOf(':');
    return at < 0 ? { key: part, val: '' } : { key: part.slice(0, at), val: part.slice(at + 1) };
  });
}

/** { line: [{ text, tone }] } for the code viewer: every goroutine at its line. */
export function tagsForStep(step) {
  const out = {};
  for (const g of arr(step?.goroutines)) {
    if (g?.state === 'done' || g?.state === 'stopped' || typeof g?.line !== 'number') continue;
    const tone = g.name === step.actor ? 'now' : g.state === 'blocked' || g.state === 'sleeping' ? 'wait' : 'plain';
    (out[g.line] ||= []).push({ text: g.name, tone });
  }
  return out;
}

/** Largest number of goroutines, channels, memory entries, mutexes and WaitGroups over all steps (space to reserve). */
export function maxCounts(steps) {
  let g = 0;
  let c = 0;
  let m = 0;
  let k = 0;
  let w = 0;
  for (const s of arr(steps)) {
    g = Math.max(g, arr(s?.goroutines).length);
    c = Math.max(c, arr(s?.channels).length);
    m = Math.max(m, arr(s?.memory).length);
    k = Math.max(k, arr(s?.mutexes).length);
    w = Math.max(w, arr(s?.waitGroups).length);
  }
  return { g, c, m, k, w };
}

/** Largest number of open calls over all steps (space to reserve), and whether any step has them. */
export function maxCalls(steps) {
  let n = 0;
  for (const s of arr(steps)) n = Math.max(n, arr(s?.calls).length);
  return n;
}

/** `name = value` text of a lane. */
export function varsText(vars) {
  if (!vars || typeof vars !== 'object') return '';
  return Object.entries(vars).map(([k, v]) => `${k} = ${v}`).join('   ');
}

export function capacityWords(capacity) {
  if (!capacity) return 'no slots: it holds nothing';
  return capacity === 1 ? '1 slot' : `${capacity} slots`;
}

/** Channels from time.Tick and time.After: the runtime's timer sends on them, not a goroutine. */
export const isTimer = (ch) => ch?.type === '<-chan time.Time';

export function timerWords(ch) {
  return typeof ch?.next === 'number' ? `next value at ${ch.next} ms` : 'no more values';
}

// ---- the graph panel of a concept diagram: pure geometry, drawn by ConceptDiagram ----

const CELL_W = 116;
const CELL_H = 84;
const NODE_H = 30;
const NODE_H_NOTE = 46;
const NODE_MAX_W = 98; // leaves at least 18 units between boxes in neighbouring cells
const HEAD_LEN = 9;
const HEAD_HALF = 4.2;
const PAD = 8;
const STEPS = 120;

const bez = (a, c, b, t) => {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
};
const inRect = (p, r, pad) => p[0] > r.x - pad && p[0] < r.x + r.w + pad && p[1] > r.y - pad && p[1] < r.y + r.h + pad;
const round = (n) => Math.round(n * 10) / 10;

function layoutNode(n) {
  const cx = (n.x - 0.5) * CELL_W;
  const cy = (n.y - 0.5) * CELL_H;
  const h = n.note ? NODE_H_NOTE : NODE_H;
  const want = Math.max(n.label.length * 8.7 + 18, n.note ? n.note.length * 7 + 14 : 0, 46);
  const w = Math.min(NODE_MAX_W, want);
  // a long label or note gets a smaller font instead of a wider box
  const fs = Math.min(14.5, (w - 14) / (n.label.length * 0.6));
  const nfs = n.note ? Math.min(12.5, (w - 10) / (n.note.length * 0.5)) : 0;
  return { ...n, cx, cy, x: cx - w / 2, y: cy - h / 2, w, h, fs: round(fs), nfs: round(nfs), dashed: Boolean(n.note) };
}

/** Where the curve a to b (control point c) leaves the box of a and meets the box of b. */
function clipRange(a, c, b, ra, rb) {
  let t0 = 0;
  while (t0 < 1 && inRect(bez(a, c, b, t0), ra, 3)) t0 += 1 / STEPS;
  let t1 = 1;
  while (t1 > 0 && inRect(bez(a, c, b, t1), rb, 4)) t1 -= 1 / STEPS;
  return [t0, t1];
}

function curve(a, b, ra, rb, bend) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  // positive bend: to the right of the direction a to b (on screen, y grows downward)
  const c = [(a[0] + b[0]) / 2 - (dy / len) * bend * len, (a[1] + b[1]) / 2 + (dx / len) * bend * len];
  const [t0, t1] = clipRange(a, c, b, ra, rb);
  return { c, t0, t1 };
}

/** Candidate bends: the author's, or straight for a forward link and a clear curve for a link back. */
function bendCandidates(e, reverseExists) {
  if (typeof e.bend === 'number') return [e.bend];
  const base = e.back || reverseExists ? 0.4 : 0;
  if (!base) return [0, 0.35, -0.35, 0.7, -0.7];
  return [base, -base, base * 1.7, -base * 1.7, base * 2.6, -base * 2.6];
}

// Arrows that start or end close together are hard to tell apart, so a curve that avoids them wins.
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 16;

function drawEdge(e, from, to, nodes, reverseExists, drawn) {
  const a = [from.cx, from.cy];
  const b = [to.cx, to.cy];
  const others = nodes.filter((n) => n !== from && n !== to);
  let best = null;
  for (const bend of bendCandidates(e, reverseExists)) {
    const { c, t0, t1 } = curve(a, b, from, to, bend);
    if (t1 - t0 < 0.08) continue;
    let score = 0;
    for (let i = 0; i <= 30; i++) {
      const p = bez(a, c, b, t0 + ((t1 - t0) * i) / 30);
      if (others.some((n) => inRect(p, n, 5))) score += 100; // through another box: the worst
    }
    const ends = [bez(a, c, b, t0), bez(a, c, b, t1)];
    for (const d of drawn) for (const p of ends) for (const q of d.ends) if (near(p, q)) score += 1;
    if (!best || score < best.score) best = { bend, c, t0, t1, score };
    if (score === 0) break;
  }
  if (!best) return null;
  const { c, t0, t1 } = best;
  const tip = bez(a, c, b, t1);
  // the line stops inside the arrow head, so the head sits exactly on the border of the box
  let tb = t1;
  while (tb > t0 && Math.hypot(...bez(a, c, b, tb).map((v, i) => v - tip[i])) < HEAD_LEN - 3) tb -= 1 / STEPS;
  const base = bez(a, c, b, tb);
  const start = bez(a, c, b, t0);
  // sub-curve [t0, tb] of the quadratic
  const ctl = [
    start[0] + (tb - t0) * ((1 - t0) * (c[0] - a[0]) + t0 * (b[0] - c[0])),
    start[1] + (tb - t0) * ((1 - t0) * (c[1] - a[1]) + t0 * (b[1] - c[1])),
  ];
  const tx = tip[0] - base[0];
  const ty = tip[1] - base[1];
  const tl = Math.hypot(tx, ty) || 1;
  const ux = tx / tl;
  const uy = ty / tl;
  const hb = [tip[0] - ux * HEAD_LEN, tip[1] - uy * HEAD_LEN];
  const head = [tip, [hb[0] - uy * HEAD_HALF, hb[1] + ux * HEAD_HALF], [hb[0] + uy * HEAD_HALF, hb[1] - ux * HEAD_HALF]];
  const pts = [start, base, tip, ...head, ctl];
  for (let i = 0; i <= 12; i++) pts.push(bez(a, c, b, t0 + ((t1 - t0) * i) / 12));
  const f = (p) => `${round(p[0])} ${round(p[1])}`;
  return {
    from: e.from,
    to: e.to,
    back: e.back === true,
    ends: [start, tip],
    d: `M ${f(start)} Q ${f(ctl)} ${f(base)}`,
    head: head.map(f).join(' '),
    pts,
  };
}

/** "/ links to /pkg/ and /cmd/. /pkg/ links to /." for a screen reader. */
export function graphWords(nodes, edges) {
  const label = (id) => nodes.find((n) => n.id === id)?.label ?? id;
  const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const links = nodes
    .map((n) => ({ n, to: edges.filter((e) => e.from === n.id).map((e) => label(e.to)) }))
    .filter((x) => x.to.length)
    .map((x) => `${x.n.label} links to ${list(x.to)}.`);
  const notes = nodes.filter((n) => n.note).map((n) => `${n.label}: ${n.note}.`);
  return [...links, ...notes].join(' ');
}

/**
 * Boxes and arrows of a graph panel: { boxes, lines, viewBox } in SVG units.
 * `panel` is already cleaned: { nodes: [{ id, label, x, y, note }], edges: [{ from, to, back, bend }] }.
 */
export function graphLayout(panel) {
  const boxes = arr(panel?.nodes).map(layoutNode);
  const byId = new Map(boxes.map((n) => [n.id, n]));
  const edges = arr(panel?.edges);
  const lines = [];
  edges.forEach((e, i) => {
    const from = byId.get(e.from);
    const to = byId.get(e.to);
    if (!from || !to || from === to) return;
    // of two links between the same pair, the later one curves away from the first
    const reverseExists = edges.slice(0, i).some((o) => o.from === e.to && o.to === e.from);
    const line = drawEdge(e, from, to, boxes, reverseExists, lines);
    if (line) lines.push(line);
  });
  // the picture grows to hold every curve, so nothing is cut off
  const xs = [];
  const ys = [];
  for (const n of boxes) { xs.push(n.x, n.x + n.w); ys.push(n.y, n.y + n.h); }
  for (const l of lines) for (const p of l.pts) { xs.push(p[0]); ys.push(p[1]); }
  const minX = Math.min(...xs) - PAD;
  const minY = Math.min(...ys) - PAD;
  const width = Math.max(...xs) + PAD - minX;
  const height = Math.max(...ys) + PAD - minY;
  return { boxes, lines: lines.map(({ pts, ends, ...l }) => l), viewBox: [round(minX), round(minY), round(width), round(height)] };
}
