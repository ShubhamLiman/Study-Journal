// Pure calculations for the Overview tab of the Progress page: the study heatmap, streaks, weekly hours,
// the DSA line and the short lists. Same rules as progressCalc.js: every function takes the tutor's DATA
// and today's date, and only counts what is recorded. Nothing is estimated: a day that was studied before
// the time log began has hours === null, never a guess.

import { D, DOW, LEVELS, MON, addDays, days, fmt, fmtY, phaseFor, plural, round1 } from './progressCalc.js';

const pad2 = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
/** The Monday on or before a date. */
export const monday = (d) => addDays(d, -((d.getDay() + 6) % 7));

/** 1.88 -> "1 h 53 min", 0.82 -> "49 min", 2 -> "2 h" */
export function hm(hours) {
  const total = Math.round(hours * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return [h ? `${h} h` : '', m || !h ? `${m} min` : ''].filter(Boolean).join(' ');
}

const track = (DATA, id) => (DATA.schedule?.tracks || []).find((t) => t.id === id);

/** Every day with a record: iso date -> { hours (null = not timed), problems, sessions } */
export function studyDays(DATA) {
  const map = new Map();
  const at = (date) => {
    if (!map.has(date)) map.set(date, { hours: null, problems: 0, sessions: [] });
    return map.get(date);
  };
  (DATA.sessions || []).forEach((s) => at(s.date).sessions.push(s));
  (track(DATA, 'hours')?.log || []).forEach((e) => { const r = at(e.date); r.hours = (r.hours || 0) + (Number(e.n) || 0); });
  // problems are counted on the day, but do not make a day a study day by themselves
  (track(DATA, 'dsa')?.log || []).forEach((e) => { if (map.has(e.date)) map.get(e.date).problems += Number(e.n) || 0; });
  return map;
}

/* ---------- heatmap ---------- */

export const HEAT_STEPS = [
  { level: 1, label: 'under 1 h' },
  { level: 2, label: '1 to 2 h' },
  { level: 3, label: '2 to 4 h' },
  { level: 4, label: '4 h or more' },
];
const heatLevel = (h) => (h >= 4 ? 4 : h >= 2 ? 3 : h >= 1 ? 2 : 1);

/**
 * Weeks as columns, Monday to Sunday as rows. The grid runs from the first recorded week to the week
 * applications open, and from then on to the deadline.
 * A cell's state: 'timed' | 'untimed' | 'none' | 'future' | 'outside' (before the first record).
 */
export function computeHeatmap(DATA, today) {
  const map = studyDays(DATA);
  if (!map.size) return null;
  const keys = [...map.keys()].sort();
  const first = D(keys[0]);
  const P = DATA.plan;
  const apply = P ? D(P.applicationsOpen) : addDays(first, 111);
  let last = today <= apply || !P ? apply : D(P.deadline);
  if (last < today) last = today;

  const weeks = [];
  let prevMonth = -1;
  for (let mon = monday(first); mon <= last; mon = addDays(mon, 7)) {
    const cells = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(mon, i);
      const rec = map.get(iso(d));
      const isToday = +d === +today;
      const state = d < first ? 'outside'
        : d > today ? 'future'
          : !rec ? 'none' : rec.hours == null ? 'untimed' : 'timed';
      const what = state === 'timed' ? `${hm(rec.hours)} studied` : state === 'untimed' ? 'studied, not timed'
        : isToday ? 'nothing recorded yet' : 'no study recorded';
      cells.push({
        date: iso(d), state, isToday, level: state === 'timed' ? heatLevel(rec.hours) : 0,
        day: `${DOW[d.getDay()]} ${fmt(d)}`,
        what,
        problems: rec && d <= today ? rec.problems : 0,
      });
    }
    // a month is named above the first column that holds its 1st, and above the very first column
    const m = addDays(mon, 6).getMonth();
    const label = m !== prevMonth ? MON[m] : '';
    prevMonth = m;
    weeks.push({ key: iso(mon), month: label, cells });
  }
  // the first month's name would touch the next one when it only has one column
  if (weeks[1]?.month) weeks[0].month = '';
  return { weeks, latest: keys.filter((k) => D(k) <= today).pop() || null, anyUntimed: [...map.values()].some((r) => r.hours == null) };
}

/** Streaks and counts, from days with a record only. */
export function computeConsistency(DATA, today) {
  const map = studyDays(DATA);
  const keys = [...map.keys()].filter((k) => D(k) <= today).sort();
  if (!keys.length) return null;
  const has = (d) => map.has(iso(d));
  const doneToday = has(today);
  let streak = 0;
  for (let d = doneToday ? today : addDays(today, -1); has(d); d = addDays(d, -1)) streak++;
  let longest = 0;
  let run = 0;
  let prev = null;
  keys.forEach((k) => {
    const d = D(k);
    run = prev && days(prev, d) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  });
  const span = days(D(keys[0]), today) + 1;
  const w = Math.min(14, span);
  let recent = 0;
  for (let i = 0; i < w; i++) if (has(addDays(today, -i))) recent++;
  return {
    streak, doneToday, longest,
    studied: keys.length, span, recent, window: w, since: fmt(D(keys[0])),
  };
}

/** What the day card shows for one date. */
export function dayDetail(DATA, date) {
  const rec = studyDays(DATA).get(date);
  const d = D(date);
  return {
    title: `${DOW[d.getDay()]} ${fmtY(d)}`,
    hours: rec ? (rec.hours == null ? 'Not timed' : hm(rec.hours)) : '',
    problems: rec?.problems ? plural(rec.problems, 'DSA problem') : '',
    sessions: rec?.sessions || [],
  };
}

/* ---------- weekly hours ---------- */

/** Hours per Monday-to-Sunday week, from the week the time log began. At most the last `max` weeks. */
export function computeWeeklyHours(DATA, today, max = 10) {
  const log = (track(DATA, 'hours')?.log || []).filter((e) => D(e.date) <= today);
  if (!log.length) return null;
  const from = monday(D(log.map((e) => e.date).sort()[0]));
  const thisWeek = monday(today);
  const weeks = [];
  for (let m = from; m <= thisWeek; m = addDays(m, 7)) {
    const end = addDays(m, 6);
    const inWeek = log.filter((e) => D(e.date) >= m && D(e.date) <= end);
    const h = inWeek.reduce((s, e) => s + (Number(e.n) || 0), 0);
    weeks.push({
      key: iso(m), label: fmt(m), hours: h, short: String(round1(h)), text: hm(h), current: +m === +thisWeek,
      days: new Set(inWeek.map((e) => e.date)).size, range: `${fmt(m)} to ${fmt(end)}`,
    });
  }
  return {
    weeks: weeks.slice(-max), current: weeks[weeks.length - 1],
    plan: DATA.plan?.weeklyHours || null, minimum: DATA.plan?.minimumWeekHours || null,
    total: hm(log.reduce((s, e) => s + (Number(e.n) || 0), 0)),
  };
}

/* ---------- figures at the top ---------- */

/** The short reason under the verdict: the tracks that are off schedule, then the slow ones. */
export function computeStatus(schedule) {
  if (!schedule) return null;
  const { verdict, tracks } = schedule;
  const off = tracks.filter((t) => t.r.t.verdict !== false && (t.r.sched === 'behind' || t.r.sched === 'ahead'));
  const text = (t) => `${t.name} ${plural(Math.abs(t.r.delta), 'day')} ${t.r.sched}`;
  const behind = off.filter((t) => t.r.sched === 'behind').sort((a, b) => a.r.delta - b.r.delta);
  const ahead = off.filter((t) => t.r.sched === 'ahead');
  const on = tracks.filter((t) => t.r.t.verdict !== false && t.r.sched === 'on').length;
  const parts = behind.slice(0, 2).map(text);
  if (behind.length > 2) parts.push(`${behind.length - 2} more behind`);
  parts.push(...ahead.slice(0, 1).map(text));
  if (on) parts.push(`${off.length ? `${on} other${on === 1 ? '' : 's'}` : 'All tracks'} on schedule`);
  const slow = tracks.filter((t) => t.r.t.verdict !== false && t.r.pace === 'slow' && t.r.sched !== 'behind').map((t) => t.name);
  if (slow.length) parts.push(`Slow pace: ${slow.join(', ')}`);
  return { headline: verdict.headline, tone: verdict.tone, reason: parts.join(' · ') };
}

export function computeKeyDates(DATA, today) {
  const P = DATA.plan;
  if (!P) return null;
  const ph = phaseFor(DATA, today);
  const left = ph ? days(today, D(ph.end)) + 1 : 0;
  return {
    toApply: days(today, D(P.applicationsOpen)), applyDate: fmt(D(P.applicationsOpen)),
    toDeadline: days(today, D(P.deadline)), deadlineDate: fmt(D(P.deadline)),
    phase: ph ? { n: ph.n, name: ph.name, last: P.phases[P.phases.length - 1].n, ends: fmt(D(ph.end)), left: plural(left, 'day') } : null,
  };
}

/* ---------- tracks ---------- */

const pct = (x, of) => (of > 0 ? Math.max(0, Math.min(100, (x / of) * 100)) : 0);

/** One bar per track. Counts run to their next target, so a long plan does not hide the near one. */
export function computeTrackRows(schedule, today) {
  return (schedule?.tracks || []).map((t) => {
    const { r } = t;
    const row = { ...t, key: r.t.id || t.name, bar: null, value: '' };
    if (r.kind === 'count' && !r.state) {
      const goal = r.nextTarget || { v: r.finalV, d: r.endD };
      row.bar = { fill: pct(r.actual, goal.v), tick: pct(r.expected, goal.v) };
      row.value = `${round1(r.actual)} of ${goal.v}`;
    } else if (r.kind === 'items' && !r.state) {
      const due = r.items.filter((it) => it.dueD < today).reduce((s, it) => s + it.size, 0);
      row.bar = { fill: pct(r.doneSize, r.total), tick: pct(due, r.total) };
      row.value = `${r.doneCount} of ${r.items.length}`;
    }
    return row;
  });
}

/** Unfinished dated items, soonest first. */
export function computeDue(DATA, today, max = 4) {
  return (DATA.schedule?.tracks || [])
    .flatMap((t) => (t.items || []).filter((it) => !it.done).map((it) => ({ ...it, lang: t.lang || 'eng' })))
    .sort((a, b) => D(a.due) - D(b.due))
    .slice(0, max)
    .map((it) => {
      const n = days(today, D(it.due));
      return {
        label: it.label, lang: it.lang, date: fmt(D(it.due)), overdue: n < 0,
        when: n < 0 ? `${plural(-n, 'day')} late` : n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`,
      };
    });
}

/* ---------- DSA line ---------- */

export function computeDsa(DATA, today) {
  const t = track(DATA, 'dsa');
  const tg = (t?.targets || []).map((p) => ({ d: D(p.date), v: p.value }));
  if (tg.length < 2 || today < tg[0].d) return null;
  const start = tg[0].d;
  const goal = tg.find((p) => p.d > today) || tg[tg.length - 1];
  const end = goal.d > today ? goal.d : today;
  const planAt = (d) => {
    for (let i = 1; i < tg.length; i++) {
      if (d <= tg[i].d) { const a = tg[i - 1]; const b = tg[i]; return a.v + ((b.v - a.v) * days(a.d, d)) / days(a.d, b.d); }
    }
    return tg[tg.length - 1].v;
  };
  const span = days(start, end);
  const points = [];
  let sum = 0;
  for (let i = 0; i <= span; i++) {
    const d = addDays(start, i);
    const n = (t.log || []).filter((e) => e.date === iso(d)).reduce((s, e) => s + (Number(e.n) || 0), 0);
    sum += n;
    points.push({ x: i, day: `${DOW[d.getDay()]} ${fmt(d)}`, plan: planAt(d), done: d <= today ? sum : null, n });
  }
  const last = points.filter((p) => p.done != null).pop();
  return {
    points, span, last, max: Math.max(goal.v, last.done),
    startText: fmt(start), endText: fmt(end), goal: goal.v, goalText: `${goal.v} by ${fmt(goal.d)}`,
  };
}

/* ---------- topic evidence ---------- */

export function computeTopicMix(DATA) {
  const topics = DATA.topics || [];
  return (DATA.groups || []).map((g) => {
    const own = topics.filter((t) => t.g === g.id);
    return {
      id: g.id, name: g.name, total: own.length,
      parts: LEVELS.map((label, s) => {
        const at = own.filter((t) => t.s === s);
        return { s, label, n: at.length, limited: at.filter((t) => t.limited).length };
      }).filter((p) => p.n > 0),
    };
  }).filter((g) => g.total > 0);
}
