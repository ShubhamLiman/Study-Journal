import { AlertTriangle, RefreshCw } from 'lucide-react';

export function Loading({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-24 text-muted" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-now" aria-hidden />
      {label}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="panel mx-auto my-16 max-w-md p-8 text-center" role="alert">
      <AlertTriangle className="mx-auto mb-3 text-medium" size={28} aria-hidden />
      <h2 className="text-lg font-bold text-ink">{message || 'Something went wrong'}</h2>
      <p className="mt-1 text-sm text-muted">Check that the Study Journal server is running, then try again.</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-now px-4 font-bold text-on-now hover:opacity-90"
        >
          <RefreshCw size={15} aria-hidden /> Retry
        </button>
      )}
    </div>
  );
}
