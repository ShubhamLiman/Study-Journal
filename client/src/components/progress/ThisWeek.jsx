import { Chip, RichText, Sub, langBorder, langText } from './Parts.jsx';

const SERIES_BG = { dsa: 'bg-dsa', concepts: 'bg-eng', go: 'bg-go', rust: 'bg-rust' };
const SCALE = 25; // px per hour
const TICKS = [0, 2, 4, 6];

function LangCard({ lang, when, title, steps, extraTitle, extra }) {
  return (
    <article className={`panel border-l-4 p-6 ${langBorder(lang)}`}>
      <div className={`text-sm font-bold ${langText(lang)}`}>{when}</div>
      <h3 className="mt-1 text-xl font-bold text-ink">{title}</h3>
      {steps?.length > 0 && (
        <ol className="mt-3 list-decimal space-y-2 pl-6 text-ink marker:text-dim">
          {steps.map((s, i) => <li key={i} className="pl-1 wrap-anywhere"><RichText text={s} /></li>)}
        </ol>
      )}
      {extra}
    </article>
  );
}

function WeekChart({ w }) {
  const plotH = 6 * SCALE;
  return (
    <div className="panel p-6">
      <div className="text-sm text-muted">Weekly routine</div>
      <h3 className="text-xl font-bold text-ink">{w.title}</h3>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink">
        {w.series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5"><i className={`block h-3 w-3 rounded-sm ${SERIES_BG[s.key]}`} />{s.name}</span>
        ))}
      </div>
      {/* room above the plot inside the scroll box, which clips: the totals of 6 h bars and the 6h label */}
      <div className="mt-3 overflow-x-auto pt-8">
        <div className="min-w-[420px]">
          <div className="flex">
            <div aria-hidden className="relative w-9 flex-none" style={{ height: plotH }}>
              {TICKS.map((h) => (
                <span key={h} className="absolute right-1 translate-y-1/2 text-xs tabular-nums text-dim" style={{ bottom: h * SCALE }}>{h}h</span>
              ))}
            </div>
            <div className="relative flex-1" style={{ height: plotH }}>
              {TICKS.map((h) => (
                <span key={h} aria-hidden className={`absolute inset-x-0 border-t ${h === 0 ? 'border-stroke-dim' : 'border-dashed border-line'}`} style={{ bottom: h * SCALE }} />
              ))}
              <div className="absolute inset-0 flex items-end justify-around gap-2 px-2">
                {w.bars.map((b) => (
                  <div key={b.day} role="img" aria-label={b.label} title={b.label} className="relative flex w-full max-w-12 flex-col-reverse">
                    {b.parts.map((p, i) => (
                      <i key={i} className={`block w-full border-t border-board ${SERIES_BG[p.key]}`} style={{ height: p.h * SCALE }} />
                    ))}
                    <span className="absolute -top-6 left-0 w-full text-center text-xs font-bold tabular-nums text-ink">{b.total}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div aria-hidden className="ml-9 mt-1 flex justify-around gap-2 px-2 text-sm text-muted">
            {w.bars.map((b) => <span key={b.day} className="w-full max-w-12 text-center">{b.day}</span>)}
          </div>
        </div>
      </div>
      <p className="mt-4 text-sm text-muted">{w.summary}</p>
    </div>
  );
}

function Project({ p }) {
  return (
    <div className="panel p-6">
      <div className="text-sm text-muted">Main portfolio project{p.when ? ` · ${p.when}` : ''}</div>
      <h3 className="text-xl font-bold text-ink">{p.name}</h3>
      {p.about && <p className="mt-2 text-ink">{p.about}</p>}
      {p.groups?.length > 0 && (
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {p.groups.map(([g, items]) => (
            <div key={g}>
              <Sub>{g}</Sub>
              <div className="flex flex-wrap gap-2">{items.map((i) => <Chip key={i}>{i}</Chip>)}</div>
            </div>
          ))}
        </div>
      )}
      {p.note && <p className="mt-4 text-sm text-muted">{p.note}</p>}
    </div>
  );
}

export default function ThisWeek({ data, week }) {
  const G = data.next?.go;
  const R = data.next?.rust;
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        {G && (
          <LangCard
            lang="go" when={G.when} title={G.title} steps={G.steps}
            extra={G.also?.length > 0 && (
              <div className="mt-5 border-t border-line pt-4">
                <Sub>Also this week</Sub>
                <ul className="list-disc space-y-2 pl-6 text-sm text-ink marker:text-dim">
                  {G.also.map((s, i) => <li key={i} className="pl-1 wrap-anywhere">{s}</li>)}
                </ul>
              </div>
            )}
          />
        )}
        {R && (
          <LangCard
            lang="rust" when={R.when} title={R.title} steps={R.steps}
            extra={R.weak?.length > 0 && (
              <div className="mt-5 border-t border-line pt-4">
                <Sub>Weak points to recheck</Sub>
                <div className="flex flex-wrap gap-2">{R.weak.map((x) => <Chip key={x}>{x}</Chip>)}</div>
              </div>
            )}
          />
        )}
      </div>
      {week && <WeekChart w={week} />}
      {data.project && <Project p={data.project} />}
    </div>
  );
}
