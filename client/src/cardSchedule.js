// When a flashcard comes back. Pure functions; the log itself is kept by components/notes/useCardLog.js.
//
// The log maps a card's key to { mark: 'again' | 'known', box, at, due }:
//   box  0 after Again, then 1 to 5: how many times in a row it was known when it was due
//   at   the day it was last answered; due  the day it should come back (both YYYY-MM-DD, local time)
export const STEPS = [0, 1, 3, 7, 16, 35]; // days until a card comes back, by box
export const SIZES = [10, 20, 40];

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => iso(new Date());
export const addDays = (day, n) => { const [y, m, d] = day.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };

/** Reads what the browser stored. `oldMarks` is the earlier format, { key: 'again' | 'known' }: those cards are due now. */
export function readLog(stored, oldMarks, day) {
  const log = {};
  const plain = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.entries(v) : []);
  for (const [k, m] of plain(oldMarks)) if (m === 'again' || m === 'known') log[k] = { mark: m, box: m === 'known' ? 1 : 0, at: null, due: day };
  for (const [k, e] of plain(stored)) {
    if (!e || (e.mark !== 'again' && e.mark !== 'known') || !DAY.test(e.due)) continue;
    const box = Number.isInteger(e.box) ? Math.min(Math.max(e.box, 0), STEPS.length - 1) : 0;
    log[k] = { mark: e.mark, box, at: DAY.test(e.at) ? e.at : null, due: e.due };
  }
  return log;
}

export const statusOf = (log, key) => log[key]?.mark ?? 'new'; // 'new' | 'again' | 'known'
export const isDue = (log, key, day) => !!log[key] && log[key].due <= day;

/**
 * The new log entry of a card. `before` is its entry when the session began (undefined for a new card),
 * `missed` says that it was marked Again earlier in this session: it then starts over, and comes back tomorrow.
 * A card practised before it was due keeps its box.
 */
export function answer(before, mark, { missed = false, day }) {
  if (mark === 'again') return { mark, box: 0, at: day, due: day };
  let box = 1;
  if (!missed && before && before.mark === 'known') box = before.due <= day ? Math.min(before.box + 1, STEPS.length - 1) : Math.max(before.box, 1);
  return { mark, box, at: day, due: addDays(day, STEPS[box]) };
}

export function countCards(cards, log, day) {
  const n = { total: cards.length, known: 0, again: 0, new: 0, due: 0, today: 0 };
  for (const c of cards) {
    n[statusOf(log, c.key)] += 1;
    if (isDue(log, c.key, day)) n.due += 1;
    if (log[c.key]?.at === day) n.today += 1;
  }
  return n;
}

export function shuffle(list, random = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/**
 * Today's set: cards that are due (Again first, then the longest overdue), and new ones from the latest topics.
 * New cards always get at least a quarter of the places, so a pile of due cards never blocks them.
 * Returns { due, fresh }, the two lists of cards; shuffle them together to practise.
 */
export function dailySet(cards, log, day, size) {
  const due = cards.filter((c) => isDue(log, c.key, day))
    .sort((a, b) => (statusOf(log, b.key) === 'again') - (statusOf(log, a.key) === 'again') || log[a.key].due.localeCompare(log[b.key].due));
  const fresh = cards.filter((c) => !log[c.key])
    .sort((a, b) => String(b.topic.learned ?? '').localeCompare(String(a.topic.learned ?? '')));
  const newCount = Math.min(fresh.length, Math.max(Math.ceil(size / 4), size - due.length));
  return { due: due.slice(0, size - newCount), fresh: fresh.slice(0, newCount) };
}

/** How many cards come back in the next days: [{ day, n }], where the first one counts everything due by today. */
export function upcoming(cards, log, day, days = 7) {
  return Array.from({ length: days }, (_, i) => {
    const d = addDays(day, i);
    return { day: d, n: cards.filter((c) => log[c.key] && (i ? log[c.key].due === d : log[c.key].due <= d)).length };
  });
}

// ---- one practice session: a queue of card keys. Every function returns a new session. ----

/** `before` keeps each card's log entry from the start, so that a corrected mark is not counted twice. */
export function startSession(keys, log) {
  return { queue: [...keys], pos: 0, first: {}, last: {}, before: Object.fromEntries(keys.map((k) => [k, log[k]])), size: keys.length };
}
export const currentKey = (s) => s.queue[s.pos] ?? null; // null when the session is over

/** Marks the card on top. Again puts it at the end of the queue once more; returns { session, key, entry }. */
export function markCard(s, mark, day) {
  const key = currentKey(s);
  if (key === null) return null;
  const firstTime = s.queue.indexOf(key) === s.pos;
  const first = firstTime ? { ...s.first, [key]: mark } : s.first;
  const rest = s.queue.slice(s.pos + 1).filter((k) => k !== key); // a mark that is corrected replaces the old copy
  const queue = [...s.queue.slice(0, s.pos + 1), ...rest, ...(mark === 'again' ? [key] : [])];
  return {
    session: { ...s, queue, pos: s.pos + 1, first, last: { ...s.last, [key]: mark } },
    key,
    entry: answer(s.before[key], mark, { missed: first[key] === 'again', day }),
  };
}
export const goBack = (s) => (s.pos > 0 ? { ...s, pos: s.pos - 1 } : s);

/** { size, done, right, missed }: cards of the session, finished, known at the first try, and the keys missed at first. */
export function sessionResult(s) {
  const keys = [...new Set(s.queue)];
  return {
    size: s.size,
    done: keys.filter((k) => s.last[k] === 'known').length,
    right: keys.filter((k) => s.first[k] === 'known').length,
    missed: keys.filter((k) => s.first[k] === 'again'),
  };
}
