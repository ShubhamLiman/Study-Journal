import { BookOpen } from 'lucide-react';
import { fetchConcepts } from '../api.js';
import { useAsync } from '../useAsync.js';
import { conceptHref } from '../router.js';
import { ErrorState, Loading } from '../components/Status.jsx';
import { ListPage, fmtDate } from '../components/PageParts.jsx';

function Row({ c }) {
  return (
    <li>
      <a href={conceptHref(c.slug)} className="group panel flex items-center gap-5 p-5 hover:border-now">
        <div className="grid h-12 w-12 flex-none place-items-center rounded-xl bg-ghost font-mono text-sm tabular-nums text-dim">
          {c.number != null ? `#${c.number}` : '·'}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="text-lg font-bold text-ink group-hover:text-now">{c.title}</h2>
            {c.versions > 1 && <span className="text-sm text-muted">{c.versions} versions</span>}
          </div>
          {c.summary && <p className="mt-1 text-muted">{c.summary}</p>}
        </div>
        <div className="hidden flex-none flex-col items-end gap-1 text-sm tabular-nums text-dim sm:flex">
          {c.tour?.page && <span>Tour: {c.tour.page}</span>}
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
  return <ul className="space-y-4">{concepts.map((c) => <Row key={c.slug} c={c} />)}</ul>;
}

/** The Go concepts page. */
export default function ConceptList() {
  const concepts = useAsync(fetchConcepts, []);
  return (
    <ListPage title="Go concepts" subtitle="Goroutines, channels and locks, in the order of A Tour of Go. Each one has a run to watch step by step.">
      <List {...concepts} />
    </ListPage>
  );
}
