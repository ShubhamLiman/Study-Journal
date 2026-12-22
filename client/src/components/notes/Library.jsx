import { useDeferredValue, useEffect, useMemo, useRef } from 'react';
import { InlineText } from '../MiniMarkdown.jsx';
import { topicHref } from '../../router.js';
import { byDay, searchTopics, words } from '../../notesModel.js';
import { countCards } from '../../cardSchedule.js';
import { CardBar, SearchBox, SubjectFilter, SubjectTag } from './Parts.jsx';
import { Marked } from './Mistakes.jsx';

const KIND = { point: 'Note', code: 'Code', error: 'Compiler message', mistake: 'Your mistake', compare: 'Compared', card: 'Flashcard' };
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

function dayName(day, today) {
  if (!day) return 'No date';
  const d = new Date(`${day}T00:00:00`);
  const year = day.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year });
}

// Two lines are shown, so a long text starts shortly before its first marked word.
function excerpt(text, ws) {
  const plain = text.replace(/`|\*\*/g, '');
  const lower = plain.toLowerCase();
  const at = Math.min(...ws.map((w) => lower.indexOf(w)).filter((i) => i >= 0), plain.length);
  if (at === plain.length || at < 110) return text;
  return `… ${plain.slice(plain.lastIndexOf(' ', at - 50) + 1)}`;
}

function Tile({ topic, log, day }) {
  const n = countCards(topic.cards, log, day);
  return (
    <a href={topicHref(topic.id)} className="panel flex h-full min-w-0 flex-col px-4 py-3 hover:border-now">
      <span className="flex items-baseline justify-between gap-3 text-sm">
        <SubjectTag topic={topic} />
        <span className="whitespace-nowrap text-muted">{plural(n.total, 'card')}</span>
      </span>
      <h3 className="mt-1 line-clamp-2 font-bold leading-snug text-ink wrap-anywhere"><InlineText text={topic.title} /></h3>
      {topic.ref && <span className="truncate text-sm text-dim">{topic.ref}</span>}
      {n.new < n.total && <span className="mt-auto block pt-2"><CardBar n={n} /></span>}
    </a>
  );
}

function Hit({ hit, topic, ws }) {
  // the search joins message and meaning; take them apart again so that the message is quoted exactly
  const error = hit.kind === 'error' ? topic.errors.find((e) => `\`${e.msg}\` ${e.meaning ?? ''}` === hit.text) : null;
  return (
    <li className="min-w-0">
      <span className="block text-sm text-muted">{KIND[hit.kind]}</span>
      <span className={`line-clamp-2 wrap-anywhere text-ink ${hit.kind === 'code' ? 'font-mono text-sm' : ''}`}>
        {hit.kind === 'code' && <Marked text={hit.text} mark={ws} />}
        {error && <><span className="font-mono text-sm text-false"><Marked text={error.msg} mark={ws} /></span> <InlineText text={error.meaning ?? ''} mark={ws} /></>}
        {hit.kind !== 'code' && !error && <InlineText text={excerpt(hit.text, ws)} mark={ws} />}
      </span>
    </li>
  );
}

function Result({ result: { topic, hits, count }, ws }) {
  const more = count - hits.length;
  return (
    <a href={topicHref(topic.id)} className="panel block min-w-0 px-4 py-3 hover:border-now">
      <span className="block text-sm"><SubjectTag topic={topic} /></span>
      <h2 className="mt-1 font-bold text-ink wrap-anywhere"><InlineText text={topic.title} mark={ws} /></h2>
      {hits.length > 0 && (
        <ul className="mt-2 space-y-2">
          {hits.map((h, i) => <Hit key={i} hit={h} topic={topic} ws={ws} />)}
        </ul>
      )}
      {more > 0 && <span className="mt-2 block text-sm text-muted">and {plural(more, 'more place')}</span>}
    </a>
  );
}

export default function Library({ notes, marks, day, group, setGroup, query, setQuery }) {
  const input = useRef(null);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const deferred = useDeferredValue(query);
  const ws = useMemo(() => words(deferred), [deferred]);
  const searching = ws.length > 0;
  const counts = useMemo(() => {
    const n = { all: notes.topics.length };
    for (const t of notes.topics) n[t.g] = (n[t.g] ?? 0) + 1;
    return n;
  }, [notes]);
  const chosen = useMemo(() => notes.topics.filter((t) => group === 'all' || t.g === group), [notes, group]);
  const days = useMemo(() => byDay(chosen), [chosen]);
  const results = useMemo(() => searchTopics(chosen, deferred), [chosen, deferred]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SubjectFilter groups={notes.groups} value={group} onChange={setGroup} counts={counts} />
        <SearchBox value={query} onChange={setQuery} label="Search all notes" inputRef={input} />
      </div>

      <p aria-live="polite" className={searching && results.length ? 'mt-5 text-sm text-muted' : 'sr-only'}>
        {searching ? plural(results.length, 'topic') : ''}
      </p>

      {searching && results.length > 0 && (
        <ul className="mt-2 max-w-4xl space-y-3">
          {results.map((r) => <li key={r.topic.id}><Result result={r} ws={ws} /></li>)}
        </ul>
      )}

      {searching && results.length === 0 && (
        <div className="mt-5 text-muted">
          <p className="wrap-anywhere">Nothing found for “{deferred.trim()}”.</p>
          {group !== 'all' && (
            <button type="button" onClick={() => setGroup('all')} className="mt-2 inline-flex min-h-11 items-center rounded-lg border border-line bg-board px-4 font-bold text-ink hover:border-now">
              Search all subjects
            </button>
          )}
        </div>
      )}

      {!searching && (
        <div className="mt-5">
          {days.length === 0 && <p className="text-muted">No topics yet.</p>}
          {days.map((d) => (
            <section key={d.day} className="grid gap-3 border-t border-line py-5 lg:grid-cols-[9rem_minmax(0,1fr)] lg:gap-6">
              <h2 className="flex flex-wrap items-baseline gap-x-2 self-start font-bold text-ink lg:block">
                {dayName(d.day, day)}
                <span className="text-sm font-normal text-muted lg:block">{plural(d.topics.length, 'topic')}</span>
              </h2>
              <ul className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {d.topics.map((t) => <li key={t.id} className="min-w-0"><Tile topic={t} log={marks.log} day={day} /></li>)}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
