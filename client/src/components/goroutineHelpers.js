// Pure helpers for the concept player (no React, so Node can import them).

const arr = (v) => (Array.isArray(v) ? v : []);

const opWords = (w) => `${w?.op === 'send' ? 'send to' : 'receive from'} ${w?.channel}`;

/** "running", "blocked on receive from c", "sleeping until 150 ms" ... */
export function stateWords(g) {
  const state = g?.state;
  if (state === 'blocked') {
    const w = arr(g.waitingFor);
    if (w.length === 0) return 'blocked';
    if (w.length === 1) return `blocked on ${opWords(w[0])}`;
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

/** Largest number of goroutines and channels over all steps (space to reserve). */
export function maxCounts(steps) {
  let g = 0;
  let c = 0;
  for (const s of arr(steps)) {
    g = Math.max(g, arr(s?.goroutines).length);
    c = Math.max(c, arr(s?.channels).length);
  }
  return { g, c };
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
