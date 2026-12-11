import { Play } from 'lucide-react';

/** Slim input row: "nums = [ ... ]  [Run]  hint / error". State lives in Visualizer. */
export default function CustomTraceForm({ tracer, text, onText, onRun, error }) {
  const id = 'custom-trace-input';
  return (
    <form
      className="space-y-1.5"
      onSubmit={(e) => { e.preventDefault(); onRun(); }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={id} className="font-mono text-sm text-muted">{tracer.inputName} =</label>
        <input
          id={id}
          type="text"
          value={text}
          onChange={(e) => onText(e.target.value)}
          placeholder={tracer.placeholder}
          spellCheck={false}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-msg`}
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-ink-900 px-3 py-2 font-mono text-sm text-fg placeholder:text-dim focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/40 sm:min-w-[16rem]"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg border border-accent bg-accent px-4 py-2 text-sm font-semibold text-ink-950 transition hover:bg-accent-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        >
          <Play size={14} aria-hidden /> Run
        </button>
      </div>
      <p id={`${id}-msg`} className="min-h-5 text-xs" role={error ? 'alert' : undefined}>
        <span className="text-dim">{tracer.hint}</span>{error ? <span className="ml-2 text-rose-300">{error}</span> : null}
      </p>
    </form>
  );
}
