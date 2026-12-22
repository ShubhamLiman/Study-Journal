import { BookOpen } from 'lucide-react';
import { fetchConcepts } from '../api.js';
import { useAsync } from '../useAsync.js';
import { conceptHref, learnHref } from '../router.js';
import { ErrorState, Loading } from '../components/Status.jsx';
import { ListPage, fmtDate, scrollToId } from '../components/PageParts.jsx';

// The two courses the concepts come from. A concept with "kind": "test" belongs to the second.
const COURSES = [
  { id: 'tour', title: 'A Tour of Go', about: 'Goroutines, channels and locks.', has: (c) => c.chapter === undefined },
  { id: 'tests', title: 'Learn Go with Tests', about: 'Write the test first, then the code.', has: (c) => c.chapter !== undefined },
];

function Row({ c }) {
  return (
    <li>
      <a href={conceptHref(c.slug)} className="group panel flex items-center gap-5 p-5 hover:border-now">
        <div className="grid h-12 w-12 flex-none place-items-center rounded-xl bg-ghost font-mono text-sm tabular-nums text-dim">
          {c.number != null ? `#${c.number}` : '·'}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3 className="text-lg font-bold text-ink group-hover:text-now">{c.title}</h3>
            {c.versions > 1 && <span className="text-sm text-muted">{c.versions} versions</span>}
          </div>
          {c.summary && <p className="mt-1 text-muted">{c.summary}</p>}
        </div>
        <div className="hidden flex-none flex-col items-end gap-1 text-sm tabular-nums text-dim sm:flex">
          {c.tour?.page && <span>Tour: {c.tour.page}</span>}
          {c.chapter?.page && <span>Chapter: {c.chapter.page}</span>}
          {c.taughtOn && <span>Learned {fmtDate(c.taughtOn)}</span>}
        </div>
      </a>
    </li>
  );
}

function List({ status, data, error, retry }) {
  if (status === 'loading') return <Loading label="Loading concepts…" />;
  if (status === 'error') return <ErrorState message={error?.message} onRetry={retry} />;
  const concepts = Array.isArray(data) ? data : [];
  if (!concepts.length) {
    return (
      <div className="panel px-8 py-16 text-center">
        <BookOpen size={30} className="mx-auto mb-4 text-now" aria-hidden />
        <h2 className="text-xl font-bold text-ink">No Go concepts recorded yet</h2>
        <p className="mx-auto mt-2 max-w-md text-muted">
          Learn something new in Go and ask your tutor to add it here, with a run you can step through.
        </p>
      </div>
    );
  }
  const groups = COURSES.map((g) => ({ ...g, items: concepts.filter(g.has) })).filter((g) => g.items.length);
  return (
    <>
      {groups.length > 1 && (
        <nav aria-label="Courses" className="-mt-4 mb-10 flex flex-wrap gap-2">
          {groups.map((g) => (
            <button key={g.id} type="button" onClick={() => scrollToId(g.id)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border-2 border-line bg-board px-4 font-bold text-ink hover:border-now">
              {g.title} <span className="font-mono text-sm font-normal tabular-nums text-muted">{g.items.length}</span>
            </button>
          ))}
        </nav>
      )}
      <div className="space-y-14">
        {groups.map((g) => (
          <section key={g.id} id={g.id} aria-labelledby={`${g.id}-h`}>
            <h2 id={`${g.id}-h`} className="text-2xl font-bold text-ink">{g.title}</h2>
            <p className="mb-5 mt-1 text-muted">{g.about}</p>
            <ul className="space-y-4">{g.items.map((c) => <Row key={c.slug} c={c} />)}</ul>
          </section>
        ))}
      </div>
    </>
  );
}

/** The Go concepts page. */
export default function ConceptList() {
  const concepts = useAsync(fetchConcepts, []);
  return (
    <ListPage
      title="Go concepts"
      subtitle={(
        <>
          What you have learned in Go, in the order you learned it. Each one has a run to watch step by step.
          <span className="mt-2 block text-base">New to Go? Start with the lessons in <a href={learnHref} className="text-now underline">Learn Go</a>.</span>
        </>
      )}
    >
      <List {...concepts} />
    </ListPage>
  );
}
