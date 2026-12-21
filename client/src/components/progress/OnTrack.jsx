import { Pill, langBorder, langText } from './Parts.jsx';

const TONE_CARD = {
  good: 'border-true/60',
  warn: 'border-medium/70',
  bad: 'border-false/60',
};
const TONE_TEXT = { good: 'text-true', warn: 'text-medium', bad: 'text-false' };
const SEG_ON = { bad: 'bg-false text-board', mid: 'bg-now text-on-now', good: 'bg-true text-board' };
const SEG_TONES = ['bad', 'mid', 'good'];

function Tiles({ tiles }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.label} className={`panel p-5 ${t.accent ? 'border-now' : ''}`}>
          <div className="text-sm text-muted">{t.label}</div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2 text-4xl font-bold tabular-nums text-ink">
            {t.num}
            {t.unit && <span className="text-lg font-normal text-muted">{t.unit}</span>}
          </div>
          <div className="mt-1 text-sm text-muted">{t.sub}</div>
        </div>
      ))}
    </div>
  );
}

function Meter({ title, meter }) {
  const on = meter.keys.map((k, i) => (meter.on.includes(k) ? meter.labels[i] : null)).filter(Boolean);
  return (
    <div>
      <div className="mb-1.5 text-sm text-muted">{title}</div>
      <div role="img" aria-label={`${title}: ${on.join(' and ') || 'none'}`} className="grid grid-cols-3 overflow-hidden rounded-lg border border-line text-center text-sm">
        {meter.labels.map((l, i) => (
          <span key={l} aria-hidden className={`px-1 py-2 ${meter.on.includes(meter.keys[i]) ? `font-bold ${SEG_ON[SEG_TONES[i]]}` : 'bg-ghost text-dim'}`}>{l}</span>
        ))}
      </div>
    </div>
  );
}

function Verdict({ v }) {
  return (
    <div className={`panel grid gap-6 border-2 p-6 lg:grid-cols-[1fr_20rem] ${TONE_CARD[v.tone] || ''}`}>
      <div>
        <div className="text-sm text-muted">{v.title}</div>
        <h3 className={`mt-1 text-2xl font-bold ${TONE_TEXT[v.tone] || 'text-ink'}`}>{v.headline}</h3>
        {v.why && <p className="mt-2 text-ink">{v.why}</p>}
        {v.waiting && <p className="mt-2 text-sm text-muted">{v.waiting}</p>}
        {v.infoOnly && <p className="mt-2 text-sm text-muted">{v.infoOnly}</p>}
        {v.early && <p className="mt-2 text-sm text-muted">{v.early}</p>}
      </div>
      <div className="space-y-4">
        <Meter title="Schedule" meter={v.scheduleMeter} />
        <Meter title="Pace" meter={v.paceMeter} />
      </div>
    </div>
  );
}

const STRIP_CLS = { done: 'bg-true', overdue: 'bg-false', '': 'bg-line' };

function Detail({ d }) {
  return (
    <div className="min-w-0 space-y-2">
      {d.bar && (
        <div role="img" aria-label={d.bar.label} className="relative h-3 rounded-full bg-ghost ring-1 ring-line">
          <i className="absolute inset-y-0 left-0 rounded-full bg-now" style={{ width: `${d.bar.fill}%` }} />
          <b className="absolute -inset-y-1 w-0.5 bg-ink" style={{ left: `${d.bar.tick}%` }} title="Expected by today" />
        </div>
      )}
      {d.emptyBar && <div className="h-3 rounded-full bg-ghost ring-1 ring-line" />}
      {d.strip && (
        <div role="img" aria-label={d.strip.label} className="flex h-3 gap-0.5">
          {d.strip.items.map((it, i) => (
            <i key={i} title={it.tip} className={`block rounded-sm ${STRIP_CLS[it.cls]}`} style={{ flex: it.size }} />
          ))}
        </div>
      )}
      {d.lines.map((l, i) => (
        <p key={i} className="text-sm text-muted wrap-anywhere">
          {l}
          {i === 0 && d.proposedMark && <span className="font-bold text-medium" aria-label="proposed date">*</span>}
        </p>
      ))}
      {d.projection && <p className="text-sm text-muted">{d.projection}</p>}
    </div>
  );
}

function Pills({ p }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <Pill tone={p.tone}>{p.text}</Pill>
      {p.sub && <span className="text-sm tabular-nums text-muted">{p.sub}</span>}
    </div>
  );
}

function Tracks({ tracks }) {
  return (
    <ul className="panel divide-y divide-line">
      {tracks.map((t) => (
        <li key={t.name} className={`grid gap-x-6 gap-y-3 border-l-4 p-5 md:grid-cols-[minmax(0,1.3fr)_9rem_9rem] ${langBorder(t.lang)}`}>
          <div className="min-w-0">
            <strong className="block text-lg text-ink">{t.name}</strong>
            {t.sub && <span className={`text-sm ${langText(t.lang)}`}>{t.sub}</span>}
          </div>
          <div><div className="mb-1 text-sm text-dim">Schedule</div><Pills p={t.sched} /></div>
          <div><div className="mb-1 text-sm text-dim">Pace</div><Pills p={t.pace} /></div>
          <div className="md:col-span-3"><Detail d={t.detail} /></div>
        </li>
      ))}
    </ul>
  );
}

export default function OnTrack({ tiles, schedule }) {
  return (
    <div className="space-y-6">
      <Tiles tiles={tiles} />
      {schedule && (
        <>
          <Verdict v={schedule.verdict} />
          <Tracks tracks={schedule.tracks} />
          <p className="text-sm text-muted">
            {schedule.footnote}
            {schedule.proposedNote && <> <span className="font-bold text-medium">*</span> {schedule.proposedNote}</>}
          </p>
        </>
      )}
    </div>
  );
}
