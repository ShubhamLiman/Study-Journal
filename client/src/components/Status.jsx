import { AlertTriangle, RefreshCw } from 'lucide-react';

export function Loading({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-24 text-muted" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/15 border-t-accent" aria-hidden />
      {label}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="card mx-auto my-16 max-w-md p-8 text-center" role="alert">
      <AlertTriangle className="mx-auto mb-3 text-warn" size={28} aria-hidden />
      <h2 className="text-lg font-semibold">{message || 'Something went wrong'}</h2>
      <p className="mt-1 text-sm text-muted">Check that the DSA_SITE server is running, then try again.</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-ink-950 transition hover:bg-accent-soft"
        >
          <RefreshCw size={15} aria-hidden /> Retry
        </button>
      )}
    </div>
  );
}
