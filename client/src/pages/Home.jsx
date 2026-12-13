import { useEffect } from 'react';
import { BookOpen } from 'lucide-react';
import { fetchConcepts, fetchProblems } from '../api.js';
import { useAsync } from '../useAsync.js';
import { conceptHref } from '../router.js';
import { ErrorState, Loading } from '../components/Status.jsx';
import { Section, fmtDate, scrollToId } from '../components/PageParts.jsx';
import ProblemList from './ProblemList.jsx';

function JumpLink({ id, label, count }) {
  return (
    <a
      href={`#${id}`}
      onClick={(e) => { e.preventDefault(); scrollToId(id); }}
      className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-line px-4 text-base text-muted hover:bg-ghost hover:text-ink"
    >
      {label}
      {count != null && <span className="font-bold tabular-nums text-ink">· {count}</span>}
    </a>
  );
}

function ConceptRow({ c }) {
  return (
    <li>
      <a href={conceptHref(c.slug)} className="group panel flex items-center gap-5 p-5 hover:border-now">
        <div className="grid h-12 w-12 flex-none place-items-center rounded-xl bg-ghost font-mono text-sm tabular-nums text-dim">
          {c.number != null ? `#${c.number}` : '·'}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold text-ink group-hover:text-now">{c.title}</h3>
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

function ConceptList({ status, data, error, retry }) {
  if (status === 'loading') return <Loading label="Loading concepts…" />;
  if (status === 'error') return <ErrorState message={error?.message} onRetry={retry} />;
  const concepts = Array.isArray(data) ? data : [];
  if (!concepts.length) {
    return (
      <div className="panel px-8 py-16 text-center">
        <BookOpen size={30} className="mx-auto mb-4 text-now" aria-hidden />
        <h3 className="text-xl font-bold text-ink">No Go concepts recorded yet</h3>
        <p className="mx-auto mt-2 max-w-md text-muted">
          Learn something new in Go and ask your tutor to add it here, with a run you can step through.
        </p>
      </div>
    );
  }
  return <ul className="space-y-4">{concepts.map((c) => <ConceptRow key={c.slug} c={c} />)}</ul>;
}

export default function Home() {
  const problems = useAsync(fetchProblems, []);
  const concepts = useAsync(fetchConcepts, []);
  useEffect(() => { document.title = 'Study Journal'; }, []);

  const count = (r) => (r.status === 'ok' && Array.isArray(r.data) ? r.data.length : null);

  return (
    <div className="mx-auto max-w-5xl px-6 pb-28 pt-16">
      <header className="mb-12">
        <h1 className="text-4xl font-bold text-ink sm:text-5xl">Study Journal</h1>
        <p className="mt-3 max-w-2xl text-lg text-muted">
          Problems I have solved and Go ideas I have learned, each one with a step-by-step run to watch.
        </p>
        <nav aria-label="Jump to" className="mt-6 flex flex-wrap gap-3">
          <JumpLink id="dsa" label="DSA problems" count={count(problems)} />
          <JumpLink id="concepts" label="Go concepts" count={count(concepts)} />
        </nav>
      </header>

      <div className="space-y-20">
        <Section id="dsa" title="DSA problems">
          <ProblemList {...problems} />
        </Section>
        <Section id="concepts" title="Go concepts" subtitle="Goroutines, channels and locks, in the order of A Tour of Go.">
          <ConceptList {...concepts} />
        </Section>
      </div>
    </div>
  );
}
