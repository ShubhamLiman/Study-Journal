import { HardDrive } from 'lucide-react';
import { ErrorState, Loading } from './Status.jsx';

const fmtSaved = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

/** One quiet line saying which file a page shows and when it was last saved. */
export function SourceLine({ source, modified }) {
  const saved = modified ? fmtSaved(modified) : '';
  return (
    <p className="text-sm text-dim">
      Read live from <span className="font-mono">{source}</span>
      {saved && <> · saved {saved}</>}
    </p>
  );
}

/** Shown on the online copy of the site, which has no access to the tutor's files. */
export function LocalOnly({ source }) {
  return (
    <div className="panel mx-auto my-10 max-w-2xl px-8 py-12 text-center">
      <HardDrive size={30} className="mx-auto mb-4 text-now" aria-hidden />
      <h2 className="text-xl font-bold text-ink">Only on the local site</h2>
      <p className="mx-auto mt-2 max-w-lg text-muted">
        This page reads <span className="font-mono">{source}</span> from the study folder on the laptop, so it shows
        nothing here. Open it from the local site instead.
      </p>
    </div>
  );
}

/**
 * Loading, error and online states of the Progress and Notes pages. `state` is useAsync's result for
 * fetchProgress or fetchNotes. `children(data, meta)` draws the page once the dashboard's DATA is in.
 */
export function TrackingGate({ state, label, children }) {
  const { status, data, error, retry } = state;
  if (status === 'loading') return <Loading label={label} />;
  if (status === 'error') return <ErrorState message={error?.message} onRetry={retry} />;
  if (data?.localOnly || !data?.data) return <LocalOnly source={data?.source ?? 'the tutor\'s file'} />;
  return children(data.data, { source: data.source, modified: data.modified });
}
