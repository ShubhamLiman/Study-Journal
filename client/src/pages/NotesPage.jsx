import { useMemo, useState } from 'react';
import { fetchNotes } from '../api.js';
import { useAsync } from '../useAsync.js';
import { TrackingGate, SourceLine } from '../components/Tracking.jsx';
import { ListPage, fmtDate } from '../components/PageParts.jsx';
import NotesView from '../components/notes/NotesView.jsx';
import Flashcards from '../components/notes/Flashcards.jsx';
import { cardKey, loadJson, saveJson, VIEW_KEY, GROUP_KEY } from '../notesMarks.js';

const chip = (on) =>
  `inline-flex min-h-11 items-center gap-2 rounded-xl border-2 px-4 font-bold ${on ? 'border-now bg-now-soft text-now-ink' : 'border-line bg-board text-ink hover:border-now'}`;

function Body({ data, meta }) {
  const topics = useMemo(() => (Array.isArray(data.topics) ? data.topics : []), [data]);
  const groups = useMemo(() => (Array.isArray(data.groups) ? data.groups : []), [data]);
  const [view, setView] = useState(() => { const v = loadJson(VIEW_KEY, 'notes'); return v === 'cards' ? 'cards' : 'notes'; });
  const [group, setGroup] = useState(() => {
    const g = loadJson(GROUP_KEY, 'all');
    return g === 'all' || groups.some((x) => x.id === g) ? g : 'all';
  });
  const groupName = (id) => (groups.find((g) => g.id === id) || { name: id }).name;

  const allCards = useMemo(() => topics.flatMap((t) => (t.cards || []).map((c) => ({ ...c, topic: t, key: cardKey(t.id, c.q) }))), [topics]);
  const shownTopics = topics.filter((t) => group === 'all' || t.g === group);

  const pickView = (v) => { setView(v); saveJson(VIEW_KEY, v); };
  const pickGroup = (g) => { setGroup(g); saveJson(GROUP_KEY, g); };
  const chips = [{ id: 'all', name: 'All', n: topics.length }, ...groups.map((g) => ({ id: g.id, name: g.name, n: topics.filter((t) => t.g === g.id).length }))];

  return (
    <>
      <div className="-mt-6 mb-1"><SourceLine source={meta.source} modified={meta.modified} /></div>
      <p className="mb-6 text-muted">{topics.length} topics · {allCards.length} cards{data.asOf ? ` · updated ${fmtDate(data.asOf)}` : ''}</p>
      <div className="mb-8 flex flex-wrap items-center gap-x-8 gap-y-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="View">
          <button type="button" aria-pressed={view === 'notes'} onClick={() => pickView('notes')} className={chip(view === 'notes')}>Notes</button>
          <button type="button" aria-pressed={view === 'cards'} onClick={() => pickView('cards')} className={chip(view === 'cards')}>Flashcards</button>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Subject">
          {chips.map((c) => (
            <button key={c.id} type="button" aria-pressed={group === c.id} onClick={() => pickGroup(c.id)} className={chip(group === c.id)}>
              {c.name} <span className="font-mono text-sm font-normal tabular-nums text-muted">{c.n}</span>
            </button>
          ))}
        </div>
      </div>

      {view === 'notes'
        ? <NotesView topics={shownTopics} groups={groups} groupName={groupName} />
        : <div className="max-w-5xl"><Flashcards allCards={allCards} topics={topics} group={group} groupName={groupName} /></div>}

      <p className="mt-12 max-w-3xl text-sm text-muted">
        Again and Got it are your own marks, saved only in this browser. They are not evidence labels: recall in a session with your tutor is what counts.
      </p>
    </>
  );
}

export default function NotesPage() {
  const state = useAsync(fetchNotes, []);
  return (
    <ListPage title="Notes" subtitle="What you have been taught so far, topic by topic, with cards for recall practice.">
      <TrackingGate state={state} label="Loading notes…">{(data, meta) => <Body data={data} meta={meta} />}</TrackingGate>
    </ListPage>
  );
}
