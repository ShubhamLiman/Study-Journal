const LANE_BORDER = { before: 'border-t-true', during: 'border-t-now', after: 'border-t-stroke-dim' };

export default function Roadmap({ lanes }) {
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {lanes.map((lane) => (
        <div key={lane.id} className={`panel border-t-4 p-5 ${LANE_BORDER[lane.id] || 'border-t-line'}`}>
          <div className="text-sm text-muted">{lane.eyebrow ? `${lane.eyebrow} · ` : ''}{lane.mods.length} modules</div>
          <h3 className="mt-1 text-xl font-bold text-ink">{lane.name}</h3>
          {lane.about && <p className="text-sm text-muted">{lane.about}</p>}
          <ol className="mt-4 space-y-3">
            {lane.mods.map((m) => (
              <li key={m.n} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3">
                <span className="font-mono text-sm tabular-nums text-dim">{m.num}</span>
                <span className="min-w-0">
                  <span className="text-ink wrap-anywhere">{m.name}</span>
                  {m.status && <span className="ml-2 inline-block whitespace-nowrap rounded-full border border-now/50 bg-now-soft px-2 py-0.5 text-xs font-bold text-now-ink">{m.status}</span>}
                  <span className="block text-sm text-muted">{m.when || 'Not started'}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}
