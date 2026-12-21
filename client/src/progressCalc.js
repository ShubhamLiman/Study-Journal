// Pure calculations for the Progress page: a port of the rendering logic in learning-progress.html.
// Every function takes (DATA, today) and returns plain objects; no React, no DOM.
// `today` is the viewer's local date at midnight (see todayLocal). Arithmetic, rounding and wording
// follow the original exactly.

export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const LEVELS = ['Not started', 'Introduced', 'Guided practice', 'Independent demonstration', 'Retained on later recall'];
export const LEVEL_MEANING = [
  'Not yet taught.',
  'Explained or shown; not practised yet.',
  'Predicted or wrote code with hints, corrections or worked examples.',
  'Solved a new task without hints. Hatched when based on one small task.',
  'Answered or solved correctly without hints in a later session.',
];
export const EVIDENCE_KEY = [
  ['Output supplied', 'you pasted the run output'],
  ['Source reviewed', 'the tutor read the saved code'],
  ['Run by tutor', 'the tutor ran the code'],
  ['Reported', 'you described the result without output'],
  ['Recalled later', 'correct in a later session'],
  ['Explained', 'explanation only'],
];
export const SERIES = { dsa: 'DSA practice', concepts: 'CS concepts', go: 'Go and project', rust: 'Rust lesson' };

const DAY = 86400000;
export const FAST = 1.2;
export const SLOW = 0.8;

/** Parse "YYYY-MM-DD" as a local date (the original's D()). */
export const D = (s) => {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const days = (a, b) => Math.round((b - a) / DAY);
export const fmt = (d) => `${d.getDate()} ${MON[d.getMonth()]}`;
export const fmtY = (d) => `${fmt(d)} ${d.getFullYear()}`;
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const round1 = (x) => Math.round(x * 10) / 10;
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const todayLocal = (now = new Date()) => new Date(now.getFullYear(), now.getMonth(), now.getDate());
const pad2 = (n) => String(n).padStart(2, '0');

/* ---------- phases and tiles ---------- */

export function phaseFor(DATA, date) {
  const P = DATA.plan;
  if (!P?.phases?.length) return null;
  if (date < D(P.start)) return P.phases[0];
  return P.phases.find((ph) => date >= D(ph.start) && date <= D(ph.end)) || null;
}

export function phaseState(ph, today) {
  if (today > D(ph.end)) return 'past';
  if (today >= D(ph.start)) return 'now';
  return 'future';
}

export function computeTiles(DATA, today) {
  const P = DATA.plan;
  if (!P) return [];
  const current = phaseFor(DATA, today);
  const toApply = days(today, D(P.applicationsOpen));
  const toDeadline = days(today, D(P.deadline));
  return [
    {
      label: 'Applications open', accent: true,
      num: toApply > 0 ? toApply : 'Open', unit: toApply > 0 ? (toApply === 1 ? 'day' : 'days') : '',
      sub: fmtY(D(P.applicationsOpen)),
    },
    {
      label: 'Offer wanted before',
      num: toDeadline > 0 ? toDeadline : 'Due', unit: toDeadline > 0 ? (toDeadline === 1 ? 'day' : 'days') : '',
      sub: fmtY(D(P.deadline)),
    },
    {
      label: 'Current phase',
      num: current ? current.n : 'Done', unit: current ? current.name : '',
      sub: current
        ? (() => { const left = days(today, D(current.end)) + 1; return `Ends ${fmt(D(current.end))} · ${left}${left === 1 ? ' day' : ' days'} left`; })()
        : 'Plan window closed',
    },
    {
      label: 'Weekly budget',
      num: P.weeklyHours, unit: 'h',
      sub: `Minimum week ${P.minimumWeekHours} h${P.budgetNote ? ` · ${P.budgetNote}` : ''}`,
    },
  ];
}

/* ---------- schedule and pace ---------- */

export function speedPace(remaining, recent, w, endDate, age, today) {
  const speed = recent / w;
  const need = remaining / Math.max(1, days(today, endDate));
  const r = need > 0 ? speed / need : Infinity;
  return {
    pace: r >= FAST ? 'fast' : r < SLOW ? 'slow' : 'steady',
    provisional: age < 7,
    age,
    projection: speed > 0 ? addDays(today, Math.ceil(remaining / speed)) : null,
  };
}

export function evalItems(t, today) {
  const start = D(t.start);
  const items = (t.items || []).map((it) => ({
    label: it.label, proposed: !!it.proposed, size: it.size || 1, dueD: D(it.due), doneD: it.done ? D(it.done) : null,
  }));
  const isDone = (it) => !!it.doneD && it.doneD <= today;
  items.forEach((it) => { it.done = isDone(it); });
  const total = items.reduce((s, it) => s + it.size, 0);
  const doneSize = items.filter(isDone).reduce((s, it) => s + it.size, 0);
  const overdue = items.filter((it) => !isDone(it) && it.dueD < today).sort((a, b) => a.dueD - b.dueD);
  const early = items.filter((it) => isDone(it) && it.dueD > today);
  const open = items.filter((it) => !isDone(it)).sort((a, b) => a.dueD - b.dueD);
  const endD = new Date(Math.max.apply(null, items.map((it) => it.dueD)));
  const r = {
    t, kind: 'items', items, total, doneSize, overdue, open, endD,
    doneCount: items.filter(isDone).length, sched: null, delta: 0, pace: null,
  };
  if (today < start) { r.state = 'notyet'; r.start = start; return r; }
  if (overdue.length) { r.sched = 'behind'; r.delta = -days(overdue[0].dueD, today); }
  else if (early.length) { r.sched = 'ahead'; r.delta = days(today, new Date(Math.max.apply(null, early.map((it) => it.dueD)))); }
  else r.sched = 'on';
  if (t.pace !== false) {
    const remaining = total - doneSize;
    if (remaining <= 0) r.pace = 'done';
    else {
      const age = days(start, today) + 1;
      const w = Math.min(14, age);
      const from = addDays(today, -(w - 1));
      const recent = items.filter((it) => isDone(it) && it.doneD >= from).reduce((s, it) => s + it.size, 0);
      Object.assign(r, speedPace(remaining, recent, w, endD, age, today));
    }
  }
  if (open.length) {
    const n = open[0];
    r.nextItem = { item: n, same: open.filter((it) => +it.dueD === +n.dueD).length };
  }
  return r;
}

export function evalCount(t, today) {
  const tg = (t.targets || []).map((p) => ({ d: D(p.date), v: p.value }));
  // a track without targets cannot be judged: show it as not measured rather than fail
  if (!tg.length) return { t, kind: 'count', sched: null, pace: null, unit: t.unit || 'unit', state: 'unmeasured' };
  const start = tg[0].d;
  const end = tg[tg.length - 1].d;
  const finalV = tg[tg.length - 1].v;
  const unit = t.unit || 'unit';
  const r = { t, kind: 'count', sched: null, pace: null, unit, finalV, endD: end };
  if (t.measured === false) { r.state = 'unmeasured'; return r; }
  if (today < start) { r.state = 'notyet'; r.start = start; r.firstTarget = tg[1] || null; return r; }
  const log = (t.log || []).map((e) => ({ d: D(e.date), n: Number(e.n) || 0 }));
  const actual = log.filter((e) => e.d <= today).reduce((s, e) => s + e.n, 0);
  const E = (d) => {
    if (d <= tg[0].d) return tg[0].v;
    for (let i = 1; i < tg.length; i++) {
      if (d <= tg[i].d) { const a = tg[i - 1]; const b = tg[i]; return a.v + ((b.v - a.v) * (d - a.d)) / (b.d - a.d); }
    }
    return finalV;
  };
  const Einv = (x) => {
    if (x <= tg[0].v) return tg[0].d;
    for (let i = 1; i < tg.length; i++) {
      if (x <= tg[i].v) { const a = tg[i - 1]; const b = tg[i]; return new Date(a.d.getTime() + ((b.d - a.d) * (x - a.v)) / (b.v - a.v)); }
    }
    const a = tg[tg.length - 2];
    const b = tg[tg.length - 1];
    return new Date(b.d.getTime() + ((b.d - a.d) * (x - b.v)) / (b.v - a.v));
  };
  const expected = E(today);
  const tol = t.tolerance || 2;
  r.actual = actual; r.expected = expected; r.tol = tol;
  r.delta = Math.round((Einv(actual) - today) / DAY);
  r.sched = r.delta >= tol ? 'ahead' : r.delta <= -tol ? 'behind' : 'on';
  r.nextTarget = tg.find((p) => p.d > today) || null;
  if (actual >= finalV) r.pace = 'done';
  else if (expected < 1 && actual === 0) { r.pace = null; r.firstDue = Einv(1); }
  else {
    const age = days(start, today) + 1;
    const w = Math.min(14, age);
    const from = addDays(today, -(w - 1));
    const recent = log.filter((e) => e.d >= from && e.d <= today).reduce((s, e) => s + e.n, 0);
    Object.assign(r, speedPace(finalV - actual, recent, w, end, age, today));
  }
  return r;
}

const SCHED = { ahead: ['Ahead', 'good'], on: ['On schedule', 'mid'], behind: ['Behind', 'bad'] };
const PACE = { fast: ['Fast', 'good'], steady: ['As expected', 'mid'], slow: ['Slow', 'bad'], done: ['Complete', 'good'] };

const V = {
  ahead: { fast: ['Ahead and gaining', 'good'], steady: ['Ahead, holding steady', 'good'], slow: ['Ahead, but slowing down', 'warn'], mixed: ['Ahead, with mixed pace', 'warn'], none: ['Ahead of schedule', 'good'] },
  on: { fast: ['On schedule and speeding up', 'good'], steady: ['On schedule', 'good'], slow: ['On schedule, but slowing down', 'warn'], mixed: ['On schedule, with mixed pace', 'warn'], none: ['On schedule', 'good'] },
  behind: { fast: ['Behind, but catching up', 'warn'], steady: ['Behind, not yet catching up', 'bad'], slow: ['Behind and falling further back', 'bad'], mixed: ['Behind, with mixed pace', 'bad'], none: ['Behind schedule', 'bad'] },
};

/** Text and tone of the schedule pill: { text, tone, sub } */
export function schedPill(r) {
  if (r.state === 'unmeasured') return { text: 'Not measured', tone: 'muted', sub: '' };
  if (r.state === 'notyet') return { text: `Starts ${fmt(r.start)}`, tone: 'muted', sub: '' };
  const s = SCHED[r.sched];
  const d = Math.abs(r.delta);
  const sub = r.sched === 'on' ? '' : (r.sched === 'ahead' ? '+' : '−') + plural(d, 'day');
  return { text: s[0], tone: s[1], sub };
}

export function pacePill(r) {
  if (r.t.pace === false) return { text: 'Not tracked', tone: 'muted', sub: '' };
  if (!r.pace) return { text: r.state ? '—' : 'Nothing due', tone: 'muted', sub: '' };
  const p = PACE[r.pace];
  return { text: p[0], tone: p[1], sub: r.provisional ? `early · ${plural(r.age, 'day')}` : '' };
}

/** The detail of one track as plain data the component draws. */
export function trackDetail(r, today) {
  const out = { lines: [], bar: null, strip: null, projection: null };
  if (r.kind === 'count') {
    const pct = (x) => Math.max(0, Math.min(100, (x / r.finalV) * 100));
    if (r.state === 'unmeasured') {
      out.lines.push('Not measured yet. Start the time log; once dated hours are added here, this row compares them with the plan.');
      out.emptyBar = true;
      return out;
    }
    if (r.state === 'notyet') {
      out.lines.push(`Starts ${fmtY(r.start)}. ${r.firstTarget ? `First target: ${plural(r.firstTarget.v, r.unit)} by ${fmt(r.firstTarget.d)}.` : ''}`);
      out.emptyBar = true;
      return out;
    }
    out.bar = {
      label: `${r.actual} of ${r.finalV} done; ${round1(r.expected)} expected by today`,
      fill: pct(r.actual), tick: pct(r.expected),
    };
    out.lines.push(`${plural(r.actual, r.unit)} of ${r.finalV} · ${round1(r.expected)} expected by today${r.nextTarget ? ` · next target ${r.nextTarget.v} by ${fmt(r.nextTarget.d)}` : ''}`);
    if (r.firstDue) out.lines.push(`Nothing due yet. The first ${r.unit} is expected by ${fmt(r.firstDue)}.`);
  } else {
    out.strip = {
      label: `${r.doneCount} of ${r.items.length} done`,
      items: r.items.map((it) => ({
        cls: it.done ? 'done' : it.dueD < today ? 'overdue' : '',
        size: it.size,
        tip: `${it.label} · due ${fmt(it.dueD)}${it.proposed ? ' (proposed)' : ''}${it.doneD && it.done ? ` · done ${fmt(it.doneD)}` : ''}`,
      })),
    };
    let line = `${r.doneCount} of ${r.items.length} done`;
    let proposedMark = false;
    if (r.overdue.length) line += ` · overdue: ${r.overdue[0].label} (due ${fmt(r.overdue[0].dueD)})`;
    else if (r.open.length) {
      const { item: n, same } = r.nextItem;
      line += ` · next: ${n.label}${same > 1 ? ` and ${same - 1} more` : ''}, due ${fmt(n.dueD)}`;
      proposedMark = !!n.proposed;
    }
    out.lines.push(line);
    out.proposedMark = proposedMark;
  }
  if (r.pace && r.pace !== 'done' && r.t.pace !== false) {
    out.projection = `${r.projection ? `At this pace: finished around ${fmt(r.projection)}` : `No progress in the last ${plural(Math.min(14, r.age), 'day')}, so no finish date yet`} · target ${fmt(r.endD)}${r.provisional ? ' · early reading' : ''}`;
  }
  return out;
}

/** Everything the "On track" section draws. */
export function computeSchedule(DATA, today) {
  const S = DATA.schedule;
  if (!S?.tracks?.length) return null;
  const res = S.tracks.map((t) => (t.kind === 'count' ? evalCount(t, today) : evalItems(t, today)));
  const tracks = res.map((r) => ({
    r,
    name: r.t.name, sub: r.t.sub || '', lang: r.t.lang || 'eng',
    sched: schedPill(r), pace: pacePill(r), detail: trackDetail(r, today),
  }));

  const counted = res.filter((r) => r.t.verdict !== false);
  const infoOnly = res.filter((r) => r.t.verdict === false && r.sched);
  const active = counted.filter((r) => r.sched);
  const schedAll = active.some((r) => r.sched === 'behind') ? 'behind' : active.some((r) => r.sched === 'ahead') ? 'ahead' : 'on';
  const paces = counted.filter((r) => r.pace && r.pace !== 'done').map((r) => r.pace);
  const paceAll = !paces.length ? 'none'
    : paces.includes('slow') && paces.includes('fast') ? 'mixed'
      : paces.includes('slow') ? 'slow' : paces.includes('fast') ? 'fast' : 'steady';
  const v = V[schedAll][paceAll];
  const phrase = (r) => {
    const s = r.sched === 'ahead' ? `${plural(r.delta, 'day')} ahead` : r.sched === 'behind' ? `${plural(-r.delta, 'day')} behind` : 'on schedule';
    const p = r.pace && r.pace !== 'done' ? `, ${{ fast: 'fast', steady: 'steady', slow: 'slow' }[r.pace]} pace` : '';
    return `${r.t.name}: ${s}${p}`;
  };
  const waiting = counted.filter((r) => !r.sched).map((r) => r.t.name + (r.state === 'unmeasured' ? ' (not measured)' : ` (starts ${fmt(r.start)})`));
  const early = res.filter((r) => r.provisional);
  const firstFull = early.length ? new Date(Math.max.apply(null, early.map((r) => addDays(today, 7 - r.age)))) : null;
  const anyProp = S.tracks.some((t) => (t.items || []).some((it) => it.proposed));

  return {
    tracks,
    verdict: {
      title: `Verdict for ${fmtY(today)}`,
      headline: v[0], tone: v[1],
      why: active.map(phrase).join(' · '),
      waiting: waiting.length ? `Not counted yet: ${waiting.join(', ')}.` : '',
      infoOnly: infoOnly.length ? `Shown for planning, not in the verdict: ${infoOnly.map(phrase).join(' · ')}.` : '',
      early: firstFull ? `Early reading: pace is based on fewer than 7 days of data. The first full reading is on ${fmt(firstFull)}.` : '',
      schedAll, paceAll,
      scheduleMeter: { labels: ['Behind', 'On schedule', 'Ahead'], keys: ['behind', 'on', 'ahead'], on: [schedAll] },
      paceMeter: { labels: ['Slow', 'As expected', 'Fast'], keys: ['slow', 'steady', 'fast'], on: paceAll === 'mixed' ? ['slow', 'fast'] : [paceAll] },
    },
    footnote: `Ahead or behind counts whole days against due dates; count tracks allow a few days either way before changing status. Pace is fast above ${FAST}× the needed speed and slow below ${SLOW}×.`,
    proposedNote: anyProp ? 'Proposed dates and effort sizes are tutor suggestions awaiting your agreement.' : '',
  };
}

/* ---------- plan timeline and phases ---------- */

export function computeTimeline(DATA, today) {
  const P = DATA.plan;
  if (!P) return null;
  const s = D(P.start);
  const e = D(P.deadline);
  const span = days(s, e);
  const pct = (d) => (days(s, d) / span) * 100;
  const tp = pct(today);
  const inRange = today >= s && today <= e;
  const ap = pct(D(P.applicationsOpen));

  const phases = P.phases.map((ph) => {
    const l = pct(D(ph.start));
    const w = ((days(D(ph.start), D(ph.end)) + 1) / span) * 100;
    return {
      n: ph.n, name: ph.name, hours: ph.hours, state: phaseState(ph, today), left: l, width: w, wide: w >= 8,
      label: `Phase ${ph.n}, ${ph.name}, ${fmt(D(ph.start))} to ${fmt(D(ph.end))}, ${ph.hours} hours`,
    };
  });

  const ticks = [{ left: 0, text: fmt(s), start: true, end: false }];
  for (let m = new Date(s.getFullYear(), s.getMonth() + 1, 1); m <= e; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
    const p = pct(m);
    const label = m.getMonth() === 0 ? `Jan ${m.getFullYear()}` : MON[m.getMonth()];
    ticks.push({ left: p, text: p < 6 ? '' : label, start: false, end: p >= 99.9 });
  }

  return {
    inRange, todayPct: tp, todayText: `Today · ${fmt(today)}`,
    todayAlign: tp < 8 ? 'start' : tp > 92 ? 'end' : 'mid',
    appPct: ap, appText: `Applications open · ${fmt(D(P.applicationsOpen))}`,
    endText: `Offer before ${fmt(D(P.deadline))}`,
    phases, ticks,
    checkpoints: (P.checkpoints || []).map((c) => ({ left: pct(D(c.date)), date: fmt(D(c.date)), label: c.label })),
  };
}

export function computePhases(DATA, today) {
  const P = DATA.plan;
  if (!P) return [];
  return P.phases.map((ph) => ({
    n: ph.n, name: ph.name, state: phaseState(ph, today),
    dates: `${fmt(D(ph.start))} – ${fmtY(D(ph.end))} · ${ph.hours} h`,
    focus: ph.focus, exit: ph.exit,
  }));
}

/* ---------- this week ---------- */

const hfmt = (h) => `${Number.isInteger(h) ? h : h.toFixed(1)} h`;

export function computeWeek(DATA) {
  const P = DATA.plan;
  const week = P?.week;
  if (!week?.length) return null;
  const totals = { dsa: 0, concepts: 0, go: 0, rust: 0 };
  week.forEach((d) => d.parts.forEach(([k, h]) => { totals[k] = (totals[k] || 0) + h; }));
  const sum = Object.values(totals).reduce((a, b) => a + b, 0);
  return {
    title: `A typical week, about ${P.weeklyHours} hours`,
    series: Object.keys(SERIES).map((k) => ({ key: k, name: SERIES[k] })),
    bars: week.map((d) => {
      const tot = d.parts.reduce((a, p) => a + p[1], 0);
      return {
        day: d.d,
        total: hfmt(tot),
        label: `${d.d}: ${d.parts.map(([k, h]) => `${SERIES[k] || k} ${hfmt(h)}`).join(', ')}`,
        parts: d.parts.map(([k, h]) => ({ key: k, h })),
      };
    }),
    summary: `Suggested split, ${hfmt(sum)} in total: ${Object.keys(SERIES).map((k) => `${SERIES[k]} ${hfmt(totals[k])}`).join(' · ')}. In a heavy work week, drop to the minimum: 4 h DSA, 5 h Go or project, 1 h Rust.`,
  };
}

/* ---------- topics ---------- */

/** Which of the 4 ladder marks are on: 'on', 'lim' or ''. */
export function ladderMarks(s, limited) {
  const out = [];
  for (let i = 1; i <= 4; i++) out.push(i < s ? 'on' : i === s ? (limited ? 'lim' : 'on') : '');
  return out;
}

export function computeEvidence(DATA) {
  const topics = DATA.topics || [];
  const rust = topics.filter((t) => t.g === 'rust');
  const other = topics.filter((t) => t.g !== 'rust');
  const buckets = [
    { key: 1, label: 'Introduced', mix: 30 },
    { key: 2, label: 'Guided practice', mix: 62 },
    { key: 3, label: 'Independent (limited)', mix: 100, limited: true },
    { key: 3.5, label: 'Independent demonstration', mix: 100 },
    { key: 4, label: 'Retained on later recall', mix: 100, dark: true },
  ];
  const k = (t) => (t.s === 3 && !t.limited ? 3.5 : t.s);
  const counts = buckets.map((b) => ({ ...b, c: rust.filter((t) => k(t) === b.key).length })).filter((b) => b.c > 0);
  return {
    rustCoverage: DATA.evidence?.rustCoverage || '',
    rustCount: rust.length,
    retained: rust.filter((t) => t.s === 4).length,
    counts,
    distLabel: counts.map((b) => `${b.c} ${b.label}`).join(', '),
    notStarted: other.filter((t) => t.s === 0).length,
    otherCount: other.length,
    otherNote: DATA.evidence?.otherNote || '',
  };
}

export function computeFilters(DATA) {
  const topics = DATA.topics || [];
  const groupCount = (id) => topics.filter((t) => t.g === id).length;
  return [{ id: 'all', name: 'All', c: topics.length }].concat((DATA.groups || []).map((g) => ({ id: g.id, name: g.name, c: groupCount(g.id) })));
}

export function levelLabel(t) {
  return (LEVELS[t.s] ?? '') + (t.limited ? ' (limited)' : '');
}

/* ---------- roadmap ---------- */

export function computeLanes(DATA) {
  return (DATA.lanes || []).map((lane) => {
    const mods = (DATA.modules || []).filter((m) => m.lane === lane.id);
    return { ...lane, mods: mods.map((m) => ({ ...m, num: pad2(m.n) })) };
  });
}

/* ---------- sessions ---------- */

export function computeSessions(DATA, today) {
  const S = DATA.sessions;
  if (!S?.length) return null;
  const byDate = {};
  S.forEach((s) => { (byDate[s.date] = byDate[s.date] || new Set()).add(s.kind); });
  const ref = D(S[S.length - 1].date);
  const y = ref.getFullYear();
  const m = ref.getMonth();
  const first = new Date(y, m, 1);
  const offset = (first.getDay() + 6) % 7;
  const dim = new Date(y, m + 1, 0).getDate();
  const cells = [];
  for (let d = 1; d <= dim; d++) {
    const key = `${y}-${pad2(m + 1)}-${pad2(d)}`;
    const kinds = byDate[key];
    const desc = [];
    const lesson = !!(kinds && kinds.has('lesson'));
    const planning = !!(kinds && kinds.has('planning'));
    const isToday = today.getFullYear() === y && today.getMonth() === m && today.getDate() === d;
    if (lesson) desc.push('lesson');
    if (planning) desc.push('planning');
    if (isToday) desc.push('today');
    cells.push({ d, lesson, planning, today: isToday, title: desc.length ? `${d} ${MON[m]}: ${desc.join(', ')}` : '' });
  }
  const studyDays = Object.keys(byDate).length;
  return {
    monthTitle: `${MONTHS[m]} ${y}`,
    offset,
    cells,
    stats: `${S.length} sessions on ${studyDays} days, ${fmt(D(S[0].date))} to ${fmt(D(S[S.length - 1].date))}.`,
    list: S.slice().reverse().map((s) => {
      const d = D(s.date);
      return { day: pad2(d.getDate()), monthDow: `${MON[d.getMonth()]} · ${DOW[d.getDay()]}`, s };
    }),
  };
}

/* ---------- small helpers ---------- */

export const asOfText = (DATA) => (DATA.asOf ? fmtY(D(DATA.asOf)) : '');
