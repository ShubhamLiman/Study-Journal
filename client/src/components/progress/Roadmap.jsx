import { Card } from './Parts.jsx';

/** The modules in three lanes, sorted by when they matter. */
export default function Roadmap({ lanes }) {
  return (
    <Card title="Roadmap" sub="Modules sorted by when they matter. The numbers follow CURRICULUM.md; Go fundamentals are in the phases above.">
      <div className="grid gap-6 lg:grid-cols-3">
        {lanes.map((lane) => (
          <div key={lane.id} className="min-w-0 border-t border-line pt-4 first:border-t-0 first:pt-0 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0 lg:first:border-l-0 lg:first:pl-0">
            <div className="text-sm text-muted">{lane.eyebrow ? `${lane.eyebrow} · ` : ''}{lane.mods.length} modules</div>
            <h3 className="font-bold text-ink">{lane.name}</h3>
            {lane.about && <p className="text-sm text-muted">{lane.about}</p>}
            <ol className="mt-3 divide-y divide-line">
              {lane.mods.map((m) => (
                <li key={m.n} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-2 py-2">
                  <span className="font-mono text-sm tabular-nums text-dim">{m.num}</span>
                  <span className="min-w-0 text-sm">
                    <span className="text-ink wrap-anywhere">{m.name}</span>
                    {m.status && <span className="ml-2 inline-block whitespace-nowrap rounded-full bg-now-soft px-2 py-0.5 text-xs font-bold text-now-ink">{m.status}</span>}
                    <span className="block text-muted">{m.when || 'Not started'}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </Card>
  );
}
