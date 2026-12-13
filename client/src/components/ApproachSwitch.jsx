/**
 * Segmented control that picks one approach. counts (optional): one number or null per approach,
 * shown as a quiet "33 steps". It does not use the arrow keys itself: on this page they always step
 * through the code, also right after a click here.
 */
export default function ApproachSwitch({ approaches, value, onChange, counts = null, label = 'Approach' }) {
  const list = Array.isArray(approaches) ? approaches : [];

  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-1 rounded-xl border-2 border-line bg-board p-1">
      {list.map((a, i) => {
        const on = i === value;
        const count = counts?.[i];
        return (
          <button
            key={a.id ?? i}
            role="tab"
            type="button"
            aria-selected={on}
            onClick={() => onChange(i)}
            className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-base transition ${
              on ? 'bg-now font-bold text-on-now' : 'text-muted hover:bg-ghost hover:text-ink'
            }`}
          >
            {a.name || `Approach ${i + 1}`}
            {typeof count === 'number' && (
              <span className={`text-sm font-normal ${on ? '' : 'text-dim'}`}>{count} {count === 1 ? 'step' : 'steps'}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
