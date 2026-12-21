import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { scrollToId } from '../PageParts.jsx';
import NoteArticle from './NoteArticle.jsx';
import { subjectOf } from './subjects.js';

function Toc({ groups, topics, onPick }) {
  return (
    <div className="space-y-4">
      {groups.map((g) => (
        <div key={g.id}>
          <h3 className={`mb-1 text-sm font-bold ${subjectOf(g.id).text}`}>{g.name}</h3>
          <ol className="space-y-0.5">
            {topics.filter((t) => t.g === g.id).map((t) => (
              <li key={t.id}>
                <a
                  href={`#t-${t.id}`}
                  onClick={(e) => { e.preventDefault(); scrollToId(`t-${t.id}`); onPick?.(); }}
                  className="flex min-h-9 items-center rounded-md px-2 text-sm text-muted hover:bg-ghost hover:text-ink lg:min-h-8"
                >
                  {t.title}
                </a>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}

export default function NotesView({ topics, groups, groupName }) {
  const [open, setOpen] = useState(false);
  const shown = groups.filter((g) => topics.some((t) => t.g === g.id));
  if (!topics.length) return <p className="panel p-6 text-muted">No topics in this subject yet.</p>;
  return (
    <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-8">
      <aside className="mb-6 lg:sticky lg:top-20 lg:mb-0 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
        <div className="panel lg:hidden">
          <button
            type="button"
            aria-expanded={open}
            aria-controls="topics-box"
            onClick={() => setOpen((o) => !o)}
            className="flex min-h-11 w-full items-center justify-between px-4 font-bold text-ink"
          >
            Topics <ChevronDown size={18} aria-hidden className={open ? 'rotate-180' : ''} />
          </button>
          {open && <div id="topics-box" className="max-h-80 overflow-y-auto border-t border-line p-3"><Toc groups={shown} topics={topics} onPick={() => setOpen(false)} /></div>}
        </div>
        <nav aria-label="Topics" className="panel hidden p-3 lg:block"><Toc groups={shown} topics={topics} /></nav>
      </aside>
      <div className="min-w-0 space-y-6">
        {topics.map((t) => <NoteArticle key={t.id} topic={t} groupName={groupName(t.g)} />)}
      </div>
    </div>
  );
}
