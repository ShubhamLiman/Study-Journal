const KIND = {
  lesson: 'border-now/50 bg-now-soft text-now-ink',
  planning: 'border-pattern/50 bg-pattern/15 text-pattern',
};

function Calendar({ c }) {
  return (
    <div className="panel p-5">
      <div className="text-sm text-muted">Study days</div>
      <h3 className="text-xl font-bold text-ink">{c.monthTitle}</h3>
      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-sm">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i} className="text-dim">{d}</span>)}
        {Array.from({ length: c.offset }, (_, i) => <span key={`o${i}`} />)}
        {c.cells.map((x) => (
          <span
            key={x.d}
            title={x.title || undefined}
            className={`grid aspect-square place-items-center rounded-md tabular-nums ${
              x.lesson ? 'bg-now text-on-now font-bold' : x.planning ? 'bg-pattern/25 text-ink' : 'bg-ghost text-muted'
            } ${x.today ? 'outline-2 outline-offset-1 outline-ink outline-dashed' : ''}`}
          >{x.d}</span>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        <span className="inline-flex items-center gap-1.5"><i className="block h-3 w-3 rounded-sm bg-now" />Lesson day</span>
        <span className="inline-flex items-center gap-1.5"><i className="block h-3 w-3 rounded-sm bg-pattern/25" />Planning day</span>
        <span className="inline-flex items-center gap-1.5"><i className="block h-3 w-3 rounded-sm outline-2 outline-dashed outline-ink" />Today</span>
      </div>
      <p className="mt-3 text-sm text-ink">{c.stats}</p>
    </div>
  );
}

export default function Sessions({ cal, timeNote }) {
  if (!cal) return null;
  return (
    // wide screens: the calendar stays in view beside the list
    <div className="grid gap-6 lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start">
      <div className="lg:sticky lg:top-20"><Calendar c={cal} /></div>
      <div className="min-w-0 space-y-6">
      <ol className="space-y-3">
        {cal.list.map(({ day, monthDow, s }, i) => (
          <li key={i} className="panel grid gap-x-6 gap-y-2 p-5 sm:grid-cols-[6rem_minmax(0,1fr)]">
            <div>
              <span className="block font-mono text-3xl font-bold tabular-nums text-ink">{day}</span>
              <span className="text-sm text-muted">{monthDow}</span>
            </div>
            <div className="min-w-0">
              <h3 className="text-lg font-bold text-ink">{s.title}</h3>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${KIND[s.kind] || 'border-line bg-ghost text-dim'}`}>{s.kind}</span>
                {s.book && <span className="font-mono text-xs wrap-anywhere">{s.book}</span>}
                {s.budget && <span>{s.budget}</span>}
              </div>
              {s.points?.length > 0 && (
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-ink marker:text-dim">
                  {s.points.map((p, j) => <li key={j} className="wrap-anywhere">{p}</li>)}
                </ul>
              )}
            </div>
          </li>
        ))}
      </ol>
      {timeNote && <p className="text-sm text-muted">{timeNote}</p>}
      </div>
    </div>
  );
}
