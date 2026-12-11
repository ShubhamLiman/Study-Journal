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
          className="min-h-11 min-w-0 flex-1 rounded-lg border-2 border-line bg-board px-3 py-2 font-mono text-sm text-ink placeholder:text-dim focus:border-now focus:outline-none focus:ring-2 focus:ring-now/30 sm:min-w-[16rem]"
        />
        <button
          type="submit"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-now px-4 text-sm font-bold text-on-now transition hover:opacity-90"
        >
          <Play size={14} aria-hidden /> Run
        </button>
      </div>
      <p id={`${id}-msg`} className="min-h-5 text-sm" role={error ? 'alert' : undefined}>
        <span className="text-dim">{tracer.hint}</span>{error ? <span className="ml-2 text-false">{error}</span> : null}
      </p>
    </form>
  );
}
