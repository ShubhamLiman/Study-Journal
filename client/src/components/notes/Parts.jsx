import { Search, X } from 'lucide-react';
import { subjectOf } from './subjects.js';

/** Buttons that pick one subject. `counts`: { all, go, rust, ... }, the number shown on each. */
export function SubjectFilter({ groups, value, onChange, counts }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Subject">
      {[{ id: 'all', name: 'All' }, ...groups].map((g) => (
        <button
          key={g.id}
          type="button"
          aria-pressed={value === g.id}
          onClick={() => onChange(g.id)}
          className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-3.5 font-bold ${value === g.id ? 'bg-now-soft text-now-ink' : 'text-muted hover:bg-ghost hover:text-ink'}`}
        >
          {g.id !== 'all' && <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${subjectOf(g.id).dot}`} />}
          {g.name} <span className="text-sm font-normal tabular-nums">{counts[g.id] ?? 0}</span>
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, label, inputRef }) {
  return (
    <div className="relative w-full sm:w-80">
      <Search size={18} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape' && value) { e.preventDefault(); onChange(''); } }}
        placeholder={label}
        aria-label={label}
        className="min-h-11 w-full rounded-lg border border-line bg-board pl-11 pr-11 text-ink placeholder:text-dim [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" aria-label="Clear the search" onClick={() => onChange('')} className="absolute right-0 top-0 grid h-11 w-11 place-items-center text-dim hover:text-ink">
          <X size={18} aria-hidden />
        </button>
      )}
    </div>
  );
}

/** Coloured dot and name of a subject. */
export function SubjectTag({ topic }) {
  const s = subjectOf(topic.g);
  return <span className={`inline-flex items-center gap-1.5 font-bold ${s.text}`}><span aria-hidden className={`h-2 w-2 rounded-full ${s.dot}`} />{topic.subject}</span>;
}

/** Thin bar: how many cards are marked Got it, Again and not at all. n is the result of countCards. */
export function CardBar({ n, className = 'h-1.5' }) {
  const pct = (x) => ({ width: `${n.total ? (x / n.total) * 100 : 0}%` });
  return (
    <span role="img" aria-label={`${n.known} of ${n.total} cards marked Got it, ${n.again} Again, ${n.new} not tried`} className={`flex w-full gap-0.5 overflow-hidden rounded-full bg-frame ${className}`}>
      {n.known > 0 && <i className="block h-full bg-true" style={pct(n.known)} />}
      {n.again > 0 && <i className="block h-full bg-medium" style={pct(n.again)} />}
    </span>
  );
}
