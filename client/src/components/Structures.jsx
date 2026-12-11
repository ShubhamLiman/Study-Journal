import { useEffect, useRef } from 'react';
import { ArrowDown } from 'lucide-react';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const fmt = (v) => (typeof v === 'string' ? JSON.stringify(v) : v === null || v === undefined ? 'null' : typeof v === 'object' ? JSON.stringify(v) : String(v));
const arr = (v) => (Array.isArray(v) ? v : []);
const inList = (list, v) => arr(list).some((x) => same(x, v));

function Title({ name, kind, extra }) {
  return (
    <div className="mb-3 flex items-baseline gap-2">
      <span className="font-mono text-sm font-semibold text-fg">{name || kind}</span>
      <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-dim">{kind}</span>
      {extra && <span className="ml-auto font-mono text-xs text-dim">{extra}</span>}
    </div>
  );
}

const cell = (hl, changed, compact) =>
  `grid ${compact ? 'min-w-8 px-1.5 py-1.5 text-xs' : 'min-w-11 px-2.5 py-2 text-sm'} place-items-center rounded-lg border font-mono tabular-nums transition-colors duration-200 ${
    hl ? 'border-accent bg-accent/20 text-accent-soft shadow-[0_0_0_3px_rgba(34,211,238,0.12)]' : 'border-white/10 bg-white/[0.04] text-fg'
  } ${changed ? 'changed' : ''}`;

function ArrayView({ s, prev, stepKey }) {
  const values = arr(s.values);
  const pv = prev ? arr(prev.values) : null;
  const pointers = s.pointers && typeof s.pointers === 'object' ? s.pointers : {};
  const byIndex = {};
  for (const [name, idx] of Object.entries(pointers)) {
    if (typeof idx === 'number') (byIndex[idx] ||= []).push(name);
  }
  const compact = values.length > 10;
  const boxRef = useRef(null);
  const target = (() => {
    const p = Object.keys(byIndex).map(Number).filter((i) => i >= 0 && i < values.length).sort((a, b) => a - b)[0];
    if (p !== undefined) return p;
    return values.findIndex((_, i) => inList(s.highlight, i));
  })();
  useEffect(() => {
    const box = boxRef.current;
    if (!box || target < 0) return;
    const el = box.querySelector(`[data-idx="${target}"]`);
    if (!el) return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const left = el.offsetLeft -(box.clientWidth - el.offsetWidth) / 2;
    box.scrollTo({ left: Math.max(0, left), behavior: reduce ? 'auto' : 'smooth' });
  }, [stepKey, target]);
  return (
    <div>
      <Title name={s.name} kind="array" extra={`len ${values.length}`} />
      {values.length === 0 ? (
        <div className="font-mono text-sm text-dim">[ ] empty</div>
      ) : (
        <div ref={boxRef} className="relative flex flex-nowrap gap-1.5 overflow-x-auto pb-2">
          {values.map((v, i) => {
            const hl = inList(s.highlight, i);
            const changed = pv && (i >= pv.length || !same(pv[i], v));
            return (
              <div key={`${i}-${changed ? stepKey : 'x'}`} data-idx={i} className="flex shrink-0 flex-col items-center">
                <div className="flex h-9 flex-col items-center justify-end">
                  {(byIndex[i] || []).map((n) => (
                    <span key={n} className="flex flex-col items-center font-mono text-[11px] font-semibold leading-none text-accent">
                      {n}
                      <ArrowDown size={12} strokeWidth={3} aria-hidden />
                    </span>
                  ))}
                </div>
                <div className={cell(hl, changed, compact)}>{fmt(v)}</div>
                <div className="mt-1 font-mono text-[11px] tabular-nums text-dim">{i}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SetView({ s, prev, stepKey }) {
  const values = arr(s.values);
  return (
    <div>
      <Title name={s.name} kind="set" extra={`size ${values.length}`} />
      {values.length === 0 ? (
        <div className="font-mono text-sm text-dim">{'{ }'} empty</div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {values.map((v) => {
            const hl = inList(s.highlight, v);
            const changed = prev && !inList(prev.values, v);
            return (
              <span
                key={`${fmt(v)}-${changed ? stepKey : 'x'}`}
                className={`rounded-full border px-3 py-1 font-mono text-sm tabular-nums transition-colors duration-200 ${
                  hl ? 'border-accent bg-accent/20 text-accent-soft' : 'border-white/10 bg-white/[0.05] text-fg'
                } ${changed ? 'changed' : ''}`}
              >
                {fmt(v)}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

function MapView({ s, prev, stepKey }) {
  const entries = arr(s.entries).filter((e) => Array.isArray(e));
  const pm = prev ? new Map(arr(prev.entries).filter(Array.isArray).map(([k, v]) => [JSON.stringify(k), v])) : null;
  return (
    <div>
      <Title name={s.name} kind="map" extra={`${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`} />
      {entries.length === 0 ? (
        <div className="font-mono text-sm text-dim">{'{ }'} empty</div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-white/10">
          <table className="w-full border-collapse font-mono text-sm">
            <thead>
              <tr className="bg-white/[0.04] text-left text-[11px] uppercase tracking-wider text-dim">
                <th className="px-3 py-1.5 font-medium">key</th>
                <th className="px-3 py-1.5 font-medium">value</th>
              </tr>
            </thead>
            <tbody>
              {entries.map(([k, v]) => {
                const hl = inList(s.highlight, k);
                const changed = pm && (!pm.has(JSON.stringify(k)) || !same(pm.get(JSON.stringify(k)), v));
                return (
                  <tr
                    key={`${fmt(k)}-${changed ? stepKey : 'x'}`}
                    className={`border-t border-white/[0.06] tabular-nums transition-colors duration-200 ${hl ? 'bg-accent/15 text-accent-soft' : ''} ${changed ? 'changed' : ''}`}
                  >
                    <td className="px-3 py-1.5">{fmt(k)}</td>
                    <td className="px-3 py-1.5">{fmt(v)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function StackView({ s, prev, stepKey }) {
  const values = arr(s.values);
  const pv = prev ? arr(prev.values) : null;
  const top = [...values].map((v, i) => ({ v, i })).reverse(); // top first
  return (
    <div>
      <Title name={s.name} kind="stack" extra={`depth ${values.length}`} />
      {values.length === 0 ? (
        <div className="font-mono text-sm text-dim">empty</div>
      ) : (
        <div className="inline-flex min-w-28 flex-col gap-1 rounded-lg border-x-2 border-b-2 border-white/15 p-1.5">
          {top.map(({ v, i }) => {
            const hl = inList(s.highlight, v);
            const changed = pv && (i >= pv.length || !same(pv[i], v));
            return (
              <div key={`${i}-${changed ? stepKey : 'x'}`} className={`${cell(hl, changed)} relative`}>
                {fmt(v)}
                {i === values.length - 1 && (
                  <span className="absolute -right-12 font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">← top</span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Fallback({ s }) {
  return (
    <div>
      <Title name={s?.name} kind={String(s?.kind ?? 'data')} />
      <pre className="overflow-auto rounded-lg bg-black/30 p-3 font-mono text-xs text-muted">{JSON.stringify(s, null, 2)}</pre>
    </div>
  );
}

const RENDERERS = { array: ArrayView, set: SetView, map: MapView, stack: StackView };

export default function StructureCard({ s, prev, stepKey }) {
  if (!s || typeof s !== 'object') return null;
  const R = RENDERERS[s.kind] || Fallback;
  const p = prev && prev.kind === s.kind && prev.name === s.name ? prev : null;
  return (
    <div className="card p-4">
      <R s={s} prev={p} stepKey={stepKey} />
    </div>
  );
}
