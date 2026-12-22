import { useMemo, useState } from 'react';
import { InlineText } from '../MiniMarkdown.jsx';
import { fmtDate } from '../PageParts.jsx';
import { topicHref } from '../../router.js';
import { mistakesByTopic, words } from '../../notesModel.js';
import { SearchBox, SubjectFilter, SubjectTag } from './Parts.jsx';

const FIRST = 12;
const MODES = [{ id: 'mistakes', label: 'Your mistakes' }, { id: 'messages', label: 'Compiler messages' }];
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Marks the searched words and changes nothing else: compiler messages and code keep their backticks. */
export function Marked({ text, mark }) {
  if (!mark?.length) return text;
  return String(text).split(new RegExp(`(${mark.map(escape).join('|')})`, 'gi'))
    .map((p, i) => (i % 2 ? <mark key={i} className="rounded-sm bg-medium/30 text-inherit">{p}</mark> : p));
}

/** A compiler message exactly as it appeared, wrapped, with its meaning under it. */
export function Message({ error, mark }) {
  return (
    <>
      <p className="whitespace-pre-wrap rounded-lg border border-line bg-ghost px-3 py-2 font-mono text-sm text-false wrap-anywhere">
        <Marked text={error.msg} mark={mark} />
      </p>
      {error.meaning && <p className="mt-1 max-w-[75ch] text-ink wrap-anywhere"><InlineText text={error.meaning} mark={mark} /></p>}
    </>
  );
}

const hasAll = (text, ws) => { const t = text.replace(/`|\*\*/g, '').toLowerCase(); return ws.every((w) => t.includes(w)); };

function rowsOf(topics, mode) {
  if (mode === 'mistakes') return mistakesByTopic(topics);
  return topics.filter((t) => t.errors.length)
    .map((topic) => ({ topic, day: topic.learned ?? '', items: topic.errors }))
    .sort((a, b) => b.day.localeCompare(a.day) || b.topic.order - a.topic.order);
}

const sum = (rows) => rows.reduce((n, r) => n + r.items.length, 0);
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

function Row({ row, mode, today, mark }) {
  const { topic, items, day } = row;
  const date = day && day.slice(0, 4) === today.slice(0, 4) ? fmtDate(day).replace(/ \d{4}$/, '') : fmtDate(day);
  return (
    <li className="grid gap-3 border-t border-line py-5 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-8">
      <div className="min-w-0">
        <h2 className="font-bold leading-snug text-ink">
          <a href={topicHref(topic.id)} className="inline-flex min-h-11 items-center hover:text-now hover:underline lg:min-h-0">
            <span className="wrap-anywhere"><InlineText text={topic.title} mark={mark} /></span>
          </a>
        </h2>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-3 text-sm">
          <SubjectTag topic={topic} />
          {date && <span className="text-dim">{mode === 'mistakes' ? 'latest' : 'taught'} {date}</span>}
        </p>
      </div>
      <ul className={`min-w-0 ${mode === 'mistakes' ? 'space-y-2' : 'space-y-4'}`}>
        {items.map((item, i) => (
          <li key={i} className="min-w-0">
            {mode === 'mistakes'
              ? <p className="max-w-[75ch] text-ink wrap-anywhere"><InlineText text={item.text} mark={mark} /></p>
              : <Message error={item} mark={mark} />}
          </li>
        ))}
      </ul>
    </li>
  );
}

export default function Mistakes({ notes, day, group, setGroup }) {
  const [mode, setMode] = useState('mistakes');
  const [q, setQ] = useState('');
  const [showAll, setShowAll] = useState(false);
  const ws = words(q);

  const all = useMemo(() => ({ mistakes: rowsOf(notes.topics, 'mistakes'), messages: rowsOf(notes.topics, 'messages') }), [notes]);
  const inGroup = (r) => group === 'all' || r.topic.g === group;
  const counts = { all: sum(all[mode]) };
  for (const g of notes.groups) counts[g.id] = sum(all[mode].filter((r) => r.topic.g === g.id));

  let rows = all[mode].filter(inGroup);
  if (ws.length) {
    rows = rows.map((r) => ({
      ...r,
      items: r.items.filter((i) => hasAll(`${r.topic.title} ${mode === 'mistakes' ? i.text : `${i.msg} ${i.meaning ?? ''}`}`, ws)),
    })).filter((r) => r.items.length);
  }
  const shown = showAll || ws.length ? rows : rows.slice(0, FIRST);
  const noun = mode === 'mistakes' ? 'mistake' : 'message';

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Show" className="flex flex-wrap gap-1 rounded-lg border border-line bg-board p-1">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={mode === m.id}
              onClick={() => { setMode(m.id); setShowAll(false); }}
              className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-3.5 font-bold ${mode === m.id ? 'bg-now-soft text-now-ink' : 'text-muted hover:bg-ghost hover:text-ink'}`}
            >
              {m.label} <span className="text-sm font-normal tabular-nums">{sum(all[m.id].filter(inGroup))}</span>
            </button>
          ))}
        </div>
        <SearchBox value={q} onChange={setQ} label="Search mistakes" />
      </div>
      <div className="mt-3"><SubjectFilter groups={notes.groups} value={group} onChange={setGroup} counts={counts} /></div>

      <p aria-live="polite" className={ws.length && rows.length ? 'mt-4 text-sm text-muted' : 'sr-only'}>
        {ws.length ? `${plural(sum(rows), noun)} in ${plural(rows.length, 'topic')}` : ''}
      </p>

      {rows.length === 0 ? (
        <div className="mt-4 text-muted">
          <p>{ws.length ? `Nothing found for “${q.trim()}”.` : `No ${noun}s recorded for this subject yet.`}</p>
          {ws.length > 0 && group !== 'all' && (
            <button type="button" onClick={() => setGroup('all')} className="mt-2 inline-flex min-h-11 items-center rounded-lg border border-line bg-board px-4 font-bold text-ink hover:border-now">
              Search all subjects
            </button>
          )}
        </div>
      ) : (
        <ul className="mt-4">
          {shown.map((r) => <Row key={r.topic.id} row={r} mode={mode} today={day} mark={ws} />)}
        </ul>
      )}

      {shown.length < rows.length && (
        <button type="button" onClick={() => setShowAll(true)} className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-line bg-board px-4 font-bold text-ink hover:border-now">
          Show all {rows.length} topics
        </button>
      )}
    </div>
  );
}
