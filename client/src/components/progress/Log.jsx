import { useState } from 'react';
import { Card } from './Parts.jsx';
import { ExpandAll, OpenRow, toggled } from './Topics.jsx';

const day = (iso) => new Date(`${iso}T00:00:00`);
const monthTitle = (iso) => day(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const weekday = (iso) => day(iso).toLocaleDateString('en-GB', { weekday: 'short' });

function Detail({ s }) {
  return (
    <div className="space-y-2 text-sm">
      {s.book && <p className="font-mono text-dim wrap-anywhere">{s.book}</p>}
      {s.points?.length > 0 && (
        <ul className="max-w-4xl list-disc space-y-1.5 pl-5 text-ink marker:text-dim">
          {s.points.map((p, i) => <li key={i} className="wrap-anywhere">{p}</li>)}
        </ul>
      )}
    </div>
  );
}

export default function Log({ cal, timeNote }) {
  // cal.list is newest first, so the newest session starts open
  const [open, setOpen] = useState(() => new Set([0]));
  if (!cal) return null;

  const months = [];
  cal.list.forEach(({ s }, key) => {
    const title = monthTitle(s.date);
    if (months.at(-1)?.title !== title) months.push({ title, rows: [] });
    months.at(-1).rows.push({ s, key });
  });

  return (
    <div className="space-y-5">
      <Card
        title="Study log"
        sub="Budgets are what you said you had available."
        aside={(
          <div className="flex flex-wrap items-center gap-x-4">
            <span>{cal.stats}</span>
            <ExpandAll keys={cal.list.map((_, i) => i)} open={open} setOpen={setOpen} />
          </div>
        )}
      >
        <div className="space-y-4">
          {months.map((m) => (
            <div key={m.title}>
              <h3 className="rounded-lg bg-ghost px-3 py-2 font-bold text-ink">{m.title}</h3>
              <ul className="divide-y divide-line">
                {m.rows.map(({ s, key }) => (
                  <li key={key}>
                    <OpenRow id={`session-${key}`} open={open.has(key)} onToggle={() => setOpen(toggled(open, key))} detail={<Detail s={s} />}>
                      <span className="w-16 flex-none whitespace-nowrap text-sm tabular-nums text-muted">
                        <b className="font-mono text-ink">{day(s.date).getDate()}</b> {weekday(s.date)}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-x-4 sm:flex-row sm:items-center">
                        <span className="min-w-0 flex-1 text-ink wrap-anywhere">
                          {s.title}
                          {s.kind !== 'lesson' && <span className="ml-2 inline-block rounded-md border border-line bg-ghost px-2 py-0.5 text-xs font-bold text-pattern">{s.kind}</span>}
                        </span>
                        {s.budget && <span className="min-w-0 text-sm text-muted wrap-anywhere sm:max-w-md sm:text-right">{s.budget}</span>}
                      </span>
                    </OpenRow>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Card>
      {timeNote && <p className="text-sm text-muted wrap-anywhere">{timeNote}</p>}
    </div>
  );
}
