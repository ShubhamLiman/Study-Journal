import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { fetchConcepts, fetchNotes, fetchProblems } from '../api.js';
import { cardsHref, mistakesHref, notesHref } from '../router.js';
import { useAsync } from '../useAsync.js';
import { SourceLine, TrackingGate } from '../components/Tracking.jsx';
import { fmtDate } from '../components/PageParts.jsx';
import Library from '../components/notes/Library.jsx';
import TopicPage from '../components/notes/TopicPage.jsx';
import Mistakes from '../components/notes/Mistakes.jsx';
import Flashcards from '../components/notes/Flashcards.jsx';
import useCardLog from '../components/notes/useCardLog.js';
import { buildNotes } from '../notesModel.js';
import { isDue, today } from '../cardSchedule.js';
import { GROUP_KEY, loadJson, saveJson } from '../notesMarks.js';

const TABS = [
  { id: 'library', label: 'Notes', href: notesHref },
  { id: 'cards', label: 'Flashcards', href: cardsHref() },
  { id: 'mistakes', label: 'Mistakes', href: mistakesHref },
];

function Tabs({ tab, due }) {
  const at = tab === 'topic' ? 'library' : tab;
  return (
    <nav aria-label="Notes" className="sticky top-0 z-20 mt-4 border-b border-line bg-page/90 backdrop-blur">
      <div className="wrap flex gap-6 overflow-x-auto">
        {TABS.map((t) => (
          <a
            key={t.id}
            href={t.href}
            aria-current={at === t.id ? 'page' : undefined}
            className={`inline-flex min-h-12 items-center gap-2 whitespace-nowrap border-b-4 px-1 pt-1 ${at === t.id ? 'border-now font-bold text-ink' : 'border-transparent text-muted hover:text-ink'}`}
          >
            {t.label}
            {t.id === 'cards' && due > 0 && <span className="rounded-full bg-now-soft px-2 text-sm font-bold tabular-nums text-now-ink" title={`${due} cards are due`}>{due}<span className="sr-only"> due</span></span>}
          </a>
        ))}
      </div>
    </nav>
  );
}

function Body({ data, meta, tab, topicId }) {
  const notes = useMemo(() => buildNotes(data), [data]);
  const marks = useCardLog();
  const day = today();
  const [group, setGroupState] = useState(() => { const g = loadJson(GROUP_KEY, 'all'); return notes.groups.some((x) => x.id === g) ? g : 'all'; });
  const setGroup = useCallback((g) => { setGroupState(g); saveJson(GROUP_KEY, g); }, []);
  const [query, setQuery] = useState(''); // kept here, so that it is still there when a topic is closed again
  const problems = useAsync(fetchProblems, []);
  const concepts = useAsync(fetchConcepts, []);
  const topic = topicId ? notes.topics.find((t) => t.id === topicId) ?? null : null;
  const due = notes.cards.filter((c) => isDue(marks.log, c.key, day)).length;

  const title = tab === 'topic' ? topic?.title ?? 'Topic not found' : TABS.find((t) => t.id === tab)?.label ?? 'Notes';
  useEffect(() => { document.title = `${title}${title === 'Notes' ? '' : ' · Notes'} · Study Journal`; }, [title]);
  // a layout effect, so that it comes before the practice screen moves itself into view
  useLayoutEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [tab, topicId]);

  const shared = { notes, marks, day, group, setGroup, query, setQuery };
  return (
    <>
      <header className="wrap flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 pt-8">
        <h1 className="text-4xl font-bold text-ink">Notes</h1>
        <p className="text-sm text-muted">{notes.topics.length} topics · {notes.cards.length} cards{notes.asOf ? ` · as of ${fmtDate(notes.asOf)}` : ''}</p>
      </header>
      <Tabs tab={tab} due={due} />
      <main className="wrap mt-6 pb-20">
        {tab === 'library' && <Library {...shared} />}
        {tab === 'topic' && <TopicPage {...shared} topic={topic} problems={problems.data?.problems ?? problems.data ?? []} concepts={concepts.data?.concepts ?? concepts.data ?? []} />}
        {tab === 'cards' && <Flashcards {...shared} topic={topic} />}
        {tab === 'mistakes' && <Mistakes {...shared} />}
        <footer className="mt-10"><SourceLine source={meta.source} modified={meta.modified} /></footer>
      </main>
    </>
  );
}

export default function NotesPage({ tab = 'library', topicId = null }) {
  const state = useAsync(fetchNotes, []);
  return (
    <TrackingGate state={state} label="Loading notes…">
      {(data, meta) => <Body data={data} meta={meta} tab={tab} topicId={topicId} />}
    </TrackingGate>
  );
}
