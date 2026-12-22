// What the Notes pages show, worked out from the DATA block of study-notes.html. Pure functions.
import { cardKey } from './notesMarks.js';

const list = (v) => (Array.isArray(v) ? v : []);
const byDate = (a, b) => String(b.learned ?? '').localeCompare(String(a.learned ?? '')); // newest first

/** { asOf, groups, topics, cards }: every topic gets its group's name and its cards a key and their topic. */
export function buildNotes(data) {
  const groups = list(data?.groups).filter((g) => g && typeof g.id === 'string');
  const name = (id) => groups.find((g) => g.id === id)?.name ?? id;
  const topics = list(data?.topics).filter((t) => t && typeof t.id === 'string').map((t, order) => {
    const topic = { ...t, order, subject: name(t.g), points: list(t.points), code: list(t.code), errors: list(t.errors), watch: list(t.watch) };
    topic.cards = list(t.cards).filter((c) => c && typeof c.q === 'string').map((c) => ({ ...c, key: cardKey(t.id, c.q), topic }));
    return topic;
  });
  return { asOf: data?.asOf ?? null, groups: groups.filter((g) => topics.some((t) => t.g === g.id)), topics, cards: topics.flatMap((t) => t.cards) };
}

/** Topics by the day they were taught, newest first: [{ day, topics }]. */
export function byDay(topics) {
  const days = new Map();
  for (const t of [...topics].sort((a, b) => byDate(a, b) || b.order - a.order)) {
    const day = t.learned ?? '';
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(t);
  }
  return [...days].map(([day, ts]) => ({ day, topics: ts }));
}

const plain = (s) => String(s ?? '').replace(/`|\*\*/g, '');
export const words = (query) => plain(query).toLowerCase().split(/\s+/).filter(Boolean);
const hasAll = (text, ws) => { const t = plain(text).toLowerCase(); return ws.every((w) => t.includes(w)); };

/**
 * Topics that match every word of the query, best first: [{ topic, inTitle, hits, count }]. `hits` are up to
 * `max` places with all the words: { kind: 'point' | 'code' | 'error' | 'mistake' | 'card' | 'compare', text }.
 * A topic also matches when the words are spread over it; then hits may be empty.
 */
export function searchTopics(topics, query, max = 3) {
  const ws = words(query);
  if (!ws.length) return [];
  const out = [];
  for (const topic of topics) {
    const places = [
      ...topic.points.map((text) => ({ kind: 'point', text })),
      ...topic.errors.map((e) => ({ kind: 'error', text: `\`${e.msg}\` ${e.meaning ?? ''}` })),
      ...topic.watch.map((text) => ({ kind: 'mistake', text })),
      ...(topic.compare ? [{ kind: 'compare', text: topic.compare }] : []),
      ...topic.cards.map((c) => ({ kind: 'card', text: `${c.q} ${c.a ?? ''}` })),
      ...topic.code.map((c) => ({ kind: 'code', text: String(c.src ?? '').split('\n').find((l) => hasAll(l, ws))?.trim() ?? '', all: `${c.caption ?? ''}\n${c.src ?? ''}` })),
    ];
    const hits = places.filter((p) => p.text && hasAll(p.text, ws));
    const inTitle = hasAll(topic.title, ws);
    if (inTitle || hits.length || hasAll([topic.title, topic.ref, ...places.map((p) => p.all ?? p.text)].join('\n'), ws)) {
      out.push({ topic, inTitle, hits: hits.slice(0, max).map(({ kind, text }) => ({ kind, text })), count: hits.length });
    }
  }
  return out.sort((a, b) => b.inTitle - a.inTitle || b.count - a.count || byDate(a.topic, b.topic));
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** The last "(… 22 Dec)" in a recorded mistake, as YYYY-MM-DD; the year comes from the day the topic was taught. */
export function mistakeDay(text, learned) {
  const found = [...String(text).matchAll(/(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/gi)].at(-1);
  if (!found || !/^\d{4}-\d{2}/.test(learned ?? '')) return null;
  const on = (year) => `${year}-${String(MONTHS.indexOf(found[2].toLowerCase()) + 1).padStart(2, '0')}-${found[1].padStart(2, '0')}`;
  const year = Number(learned.slice(0, 4));
  // the first year that puts the date after the topic was taught, or at most 45 days before it (an earlier mistake the note mentions)
  return [year - 1, year, year + 1].map(on).find((d) => Date.parse(learned) - Date.parse(d) <= 45 * 864e5) ?? null;
}

/** The topics with recorded mistakes, the latest mistake first: [{ topic, day, items: [{ text, day }] }]. */
export function mistakesByTopic(topics) {
  return topics.filter((t) => t.watch.length).map((topic) => {
    const items = topic.watch.map((text) => ({ text, day: mistakeDay(text, topic.learned) }));
    return { topic, items, day: items.reduce((m, i) => (i.day && i.day > m ? i.day : m), topic.learned ?? '') };
  }).sort((a, b) => b.day.localeCompare(a.day) || b.topic.order - a.topic.order);
}

const letters = (s) => String(s ?? '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();
const pagesOf = (text) => [...String(text).matchAll(/(\d+)(?:\s*(?:–|-|and)\s*(\d+))?/g)].flatMap(([, a, b]) => Array.from({ length: Number(b ?? a) - Number(a) + 1 }, (_, i) => Number(a) + i));

/** The pages of this site about the same thing: [{ kind: 'problem' | 'concept', slug, title }]. */
export function relatedPages(topic, problems, concepts) {
  if (topic.g === 'dsa') {
    const title = ` ${letters(topic.title)} `;
    return list(problems).filter((p) => title.includes(` ${letters(p.title)} `)).map((p) => ({ kind: 'problem', slug: p.slug, title: p.title }));
  }
  if (topic.g !== 'go') return [];
  const ref = String(topic.ref ?? '');
  const tour = /A Tour of Go, concurrency (.+)$/i.exec(ref);
  const tourPages = tour ? pagesOf(tour[1]) : [];
  const book = /^Learn Go with Tests: /.test(ref) ? ` ${letters(ref)} ` : '';
  return list(concepts).filter((c) => (c.tour?.page && pagesOf(c.tour.page).some((n) => tourPages.includes(n)))
    || (book && c.chapter?.page && book.includes(` ${letters(c.chapter.page)} `))).map((c) => ({ kind: 'concept', slug: c.slug, title: c.title }));
}
