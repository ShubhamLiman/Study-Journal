import { Card, Chip } from './Parts.jsx';

/** The main portfolio project. */
export default function Project({ p }) {
  return (
    <Card title={p.name} sub={`Main portfolio project${p.when ? ` · ${p.when}` : ''}`}>
      {p.about && <p className="text-sm text-ink wrap-anywhere">{p.about}</p>}
      {p.groups?.length > 0 && (
        <dl className="mt-3 divide-y divide-line">
          {p.groups.map(([g, items]) => (
            <div key={g} className="grid gap-x-4 gap-y-2 py-3 sm:grid-cols-[7rem_minmax(0,1fr)]">
              <dt className="text-sm font-bold text-muted">{g}</dt>
              <dd className="flex min-w-0 flex-wrap gap-2">{items.map((i) => <Chip key={i}>{i}</Chip>)}</dd>
            </div>
          ))}
        </dl>
      )}
      {p.note && <p className="mt-3 text-sm text-muted wrap-anywhere">{p.note}</p>}
    </Card>
  );
}
