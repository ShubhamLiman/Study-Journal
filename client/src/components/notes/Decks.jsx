import { useEffect, useMemo, useRef, useState } from 'react';
import { SIZES, countCards, dailySet, statusOf, upcoming } from '../../cardSchedule.js';
import { byDay } from '../../notesModel.js';
import { SIZE_KEY, loadJson, saveJson } from '../../notesMarks.js';
import { fmtDate } from '../PageParts.jsx';
import { CardBar, SubjectFilter, SubjectTag } from './Parts.jsx';

const FIRST_ROWS = 10;
const CLEAR_WAIT = 4000;

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function TodaysPractice({ notes, cards, log, day, group, setGroup, onStart, focusStart }) {
  const [size, setSize] = useState(() => { const s = loadJson(SIZE_KEY, 20); return SIZES.includes(s) ? s : 20; });
  const counts = useMemo(() => {
    const n = { all: notes.cards.length };
    for (const c of notes.cards) n[c.topic.g] = (n[c.topic.g] ?? 0) + 1;
    return n;
  }, [notes]);
  const set = useMemo(() => dailySet(cards, log, day, size), [cards, log, day, size]);
  const total = set.due.length + set.fresh.length;
  const practised = countCards(cards, log, day).today;
  const parts = [set.due.length && `${set.due.length} due`, set.fresh.length && `${set.fresh.length} new`].filter(Boolean);
  const start = useRef(null);
  useEffect(() => { if (focusStart) start.current?.focus({ preventScroll: true }); }, [focusStart]);

  const pick = (s) => { setSize(s); saveJson(SIZE_KEY, s); };

  return (
    <section className="panel min-w-0 p-5">
      <h2 className="mb-3 text-lg font-bold text-ink">Today's practice</h2>
      <SubjectFilter groups={notes.groups} value={group} onChange={setGroup} counts={counts} />
      <p className="mt-5 text-2xl font-bold text-ink" aria-live="polite">
        {total ? `${plural(total, 'card')}: ${parts.join(' and ')}` : 'Nothing is due today.'}
      </p>
      {practised > 0 && <p className="text-muted">{plural(practised, 'card')} practised today.</p>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <button
          ref={start}
          type="button"
          disabled={!total}
          onClick={() => onStart("Today's practice", [...set.due, ...set.fresh])}
          className="min-h-14 w-full rounded-lg bg-now px-10 text-lg font-bold text-on-now disabled:bg-ghost disabled:text-dim sm:w-auto"
        >
          Start
        </button>
        <div role="group" aria-label="Cards in a set" className="flex items-center gap-1">
          <span aria-hidden className="mr-2 text-sm text-muted">Cards in a set</span>
          {SIZES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={size === s}
              onClick={() => pick(s)}
              className={`min-h-11 min-w-11 rounded-lg px-2 font-bold tabular-nums ${size === s ? 'bg-now-soft text-now-ink' : 'text-muted hover:bg-ghost hover:text-ink'}`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-4 text-sm text-muted">A card you know comes back after 1, 3, 7, 16 and 35 days. A card you miss starts again.</p>
    </section>
  );
}

function QuietDeck({ name, note, cards, onStart }) {
  return (
    <button
      type="button"
      disabled={!cards.length}
      onClick={() => onStart(name, cards)}
      className="panel min-h-16 min-w-0 px-4 py-2 text-left enabled:hover:bg-ghost"
    >
      <span className={`block font-bold ${cards.length ? 'text-ink' : 'text-dim'}`}>{name}</span>
      <span className="block text-sm text-muted">{note}</span>
    </button>
  );
}

function TopicRow({ topic, log, day, onStart }) {
  const n = countCards(topic.cards, log, day);
  return (
    <li>
      <button type="button" onClick={() => onStart(topic.title, topic.cards)} className="flex min-h-14 w-full flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2.5 text-left hover:bg-ghost focus-visible:-outline-offset-2 sm:flex-nowrap">
        <span className="w-full min-w-0 font-bold text-ink wrap-anywhere sm:w-auto sm:flex-1 sm:truncate">{topic.title}</span>
        <span className="flex-none text-sm sm:w-16"><SubjectTag topic={topic} /></span>
        <span aria-hidden className="block w-24 flex-none sm:w-32"><CardBar n={n} /></span>
        <span className="flex-none whitespace-nowrap text-sm tabular-nums text-muted sm:w-28 sm:text-right">{n.known} of {n.total} got it</span>
      </button>
    </li>
  );
}

function ByTopic({ topics, log, day, onStart }) {
  const [all, setAll] = useState(false);
  if (!topics.length) return null;
  return (
    <section className="panel min-w-0 overflow-hidden">
      <h2 className="border-b border-line px-5 py-3 text-lg font-bold text-ink">By topic</h2>
      <ul className="divide-y divide-line">
        {(all ? topics : topics.slice(0, FIRST_ROWS)).map((t) => <TopicRow key={t.id} topic={t} log={log} day={day} onStart={onStart} />)}
      </ul>
      {topics.length > FIRST_ROWS && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="min-h-12 w-full border-t border-line px-5 text-left font-bold text-now hover:bg-ghost focus-visible:-outline-offset-2">
          {all ? 'Show fewer topics' : `Show all ${topics.length} topics`}
        </button>
      )}
    </section>
  );
}

function dayName(d, i) {
  if (i === 0) return 'Today';
  if (i === 1) return 'Tomorrow';
  const [y, m, n] = d.split('-').map(Number);
  return `${new Date(y, m - 1, n).toLocaleDateString('en-GB', { weekday: 'short' })} ${n}`;
}

function ClearMarks({ count, onClear }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return undefined;
    const t = setTimeout(() => setArmed(false), CLEAR_WAIT);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      onClick={() => { if (armed) { setArmed(false); onClear(); } else setArmed(true); }}
      onBlur={() => setArmed(false)}
      className={`min-h-11 rounded-lg text-left text-sm font-bold underline underline-offset-4 ${armed ? 'text-false' : 'text-muted hover:text-ink'}`}
    >
      <span aria-live="polite">{armed ? `Click again to clear ${plural(count, 'mark')}` : 'Clear all marks'}</span>
    </button>
  );
}

function YourCards({ cards, marks, day }) {
  const n = countCards(cards, marks.log, day);
  const next = upcoming(cards, marks.log, day);
  const most = Math.max(1, ...next.map((d) => d.n));
  const marked = Object.keys(marks.log).length;
  const rows = [['Got it', n.known, 'bg-true'], ['Again', n.again, 'bg-medium'], ['Not tried', n.new, 'bg-frame']];
  return (
    <section className="panel min-w-0 p-5">
      <h2 className="mb-3 text-lg font-bold text-ink">Your cards</h2>
      <CardBar n={n} className="h-2.5" />
      <dl className="mt-3 space-y-1">
        {rows.map(([label, value, fill]) => (
          <div key={label} className="flex items-center gap-2.5">
            <dt className="flex flex-1 items-center gap-2.5 text-muted"><i aria-hidden className={`block size-3 rounded-sm ${fill}`} />{label}</dt>
            <dd className="font-bold tabular-nums text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mb-2 mt-5 border-t border-line pt-4 font-bold text-ink">Coming back</h3>
      <ul className="space-y-1 text-sm">
        {next.map((d, i) => (
          <li key={d.day} className="grid grid-cols-[5.5rem_minmax(0,1fr)_2.5rem] items-center gap-2">
            <span className="text-muted">{dayName(d.day, i)}</span>
            <span aria-hidden className="block h-2">{d.n > 0 && <i className="block h-full rounded-full bg-heat-3" style={{ width: `${(d.n / most) * 100}%` }} />}</span>
            <span className="text-right tabular-nums text-ink">{d.n}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 border-t border-line pt-2">
        {marked > 0 && <ClearMarks count={marked} onClear={marks.clear} />}
        <p className="pt-1 text-sm text-muted">Marks are your own and stay in this browser. They are not evidence.</p>
      </div>
    </section>
  );
}

/** The start screen: today's set, other decks to pick, and how the cards stand. */
export default function Decks({ notes, marks, day, group, setGroup, onStart, focusStart }) {
  const { log } = marks;
  const cards = useMemo(() => notes.cards.filter((c) => group === 'all' || c.topic.g === group), [notes, group]);
  const days = useMemo(() => byDay(notes.topics.filter((t) => t.cards.length && (group === 'all' || t.g === group))), [notes, group]);
  const topics = useMemo(() => days.flatMap((d) => d.topics), [days]);
  const again = cards.filter((c) => statusOf(log, c.key) === 'again');
  const latest = days[0]?.topics.flatMap((t) => t.cards) ?? [];
  const latestDay = days[0]?.day;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-6">
        <div className="space-y-3">
          <TodaysPractice notes={notes} cards={cards} log={log} day={day} group={group} setGroup={setGroup} onStart={onStart} focusStart={focusStart} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <QuietDeck name="Marked Again" note={plural(again.length, 'card')} cards={again} onStart={onStart} />
            <QuietDeck name="Latest topics" note={`${plural(latest.length, 'card')}${latestDay ? `, taught ${fmtDate(latestDay)}` : ''}`} cards={latest} onStart={onStart} />
          </div>
        </div>
        <ByTopic topics={topics} log={log} day={day} onStart={onStart} />
      </div>
      <YourCards cards={cards} marks={marks} day={day} />
    </div>
  );
}
