import { useEffect, useRef } from 'react';
import { fmt } from '../notes.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const arr = (v) => (Array.isArray(v) ? v : []);
const inList = (list, v) => arr(list).some((x) => same(x, v));

// .hand lives in the components layer, so these utilities override its border.
const HL_BORDER = 'border-now border-[3px]';

function Title({ name, kind, desc }) {
  return (
    <div className="mb-2 flex flex-wrap items-baseline gap-x-2">
      <span className="font-hand text-lg font-bold text-ink">{name || kind}</span>
      {desc && <span className="text-sm text-dim">{desc}</span>}
    </div>
  );
}

function PointerArrow() {
  return (
    <svg width="14" height="16" viewBox="0 0 14 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 1.5 C6.6 5 7.4 8.5 7 13" />
      <path d="M2.5 9.5 L7 14 L11.5 9.5" />
    </svg>
  );
}

const cell = (hl, changed, compact) =>
  `hand grid ${compact ? 'h-9 min-w-9 px-1.5 text-sm' : 'h-12 min-w-12 px-2'} place-items-center font-mono tabular-nums transition-colors duration-200 ${
    hl ? `${HL_BORDER} bg-now-soft font-bold text-now-ink` : 'text-ink'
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
    const left = el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2;
    box.scrollTo({ left: Math.max(0, left), behavior: reduce ? 'auto' : 'smooth' });
  }, [stepKey, target]);
  return (
    <div className="min-w-0 max-w-full">
      <Title name={s.name} kind="array" desc={`${values.length} ${values.length === 1 ? 'value' : 'values'}`} />
      {values.length === 0 ? (
        <div className="font-mono text-sm text-dim">empty</div>
      ) : (
        <div ref={boxRef} className="relative flex flex-nowrap gap-2 overflow-x-auto px-1 pb-1 pt-1">
          {values.map((v, i) => {
            const hl = inList(s.highlight, i);
            const changed = pv && (i >= pv.length || !same(pv[i], v));
            return (
              <div key={`${i}-${changed ? stepKey : 'x'}`} data-idx={i} className="flex shrink-0 flex-col items-center">
                <div className="flex h-10 flex-col items-center justify-end">
                  {(byIndex[i] || []).map((n) => (
                    <span key={n} className="flex flex-col items-center font-hand text-base font-bold leading-none text-now">
                      {n}
                      <PointerArrow />
                    </span>
                  ))}
                </div>
                <div className={cell(hl, changed, compact)} data-now={hl ? 'true' : undefined}>{fmt(v)}</div>
                <div className="mt-1 font-mono text-xs tabular-nums text-dim">{i}</div>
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
    <div className="min-w-0 max-w-full">
      <Title name={s.name} kind="set" desc={values.length === 0 ? 'empty set' : `set of ${values.length}`} />
      <div className="hand-loop inline-flex min-h-16 min-w-32 max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-2 px-6 py-3">
        {values.length === 0 ? (
          <span className="text-dim">empty</span>
        ) : (
          values.map((v) => {
            const hl = inList(s.highlight, v);
            const changed = prev && !inList(prev.values, v);
            return (
              <span
                key={`${fmt(v)}-${changed ? stepKey : 'x'}`}
                data-now={hl ? 'true' : undefined}
                className={`font-mono tabular-nums transition-colors duration-200 ${
                  hl ? 'rounded-full bg-now-soft px-2 font-bold text-now-ink ring-2 ring-now' : 'px-2 text-ink'
                } ${changed ? 'changed' : ''}`}
              >
                {fmt(v)}
              </span>
            );
          })
        )}
      </div>
    </div>
  );
}

function MapView({ s, prev, stepKey }) {
  const entries = arr(s.entries).filter((e) => Array.isArray(e));
  const pm = prev ? new Map(arr(prev.entries).filter(Array.isArray).map(([k, v]) => [JSON.stringify(k), v])) : null;
  return (
    <div className="min-w-0 max-w-full">
      <Title name={s.name} kind="map" desc={`${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`} />
      <div className="hand inline-block min-w-40 max-w-full p-2 font-mono text-sm">
        {entries.length === 0 ? (
          <div className="px-2 py-1 text-dim">empty</div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-x-6 px-2 pb-1 font-sans text-sm text-dim">
              <span>key</span>
              <span>value</span>
            </div>
            {entries.map(([k, v]) => {
              const hl = inList(s.highlight, k);
              const changed = pm && (!pm.has(JSON.stringify(k)) || !same(pm.get(JSON.stringify(k)), v));
              return (
                <div
                  key={`${fmt(k)}-${changed ? stepKey : 'x'}`}
                  data-now={hl ? 'true' : undefined}
                  className={`grid grid-cols-2 gap-x-6 border-t border-line px-2 py-1 tabular-nums transition-colors duration-200 ${
                    hl ? 'bg-now-soft font-bold text-now-ink' : 'text-ink'
                  } ${changed ? 'changed' : ''}`}
                >
                  <span>{fmt(k)}</span>
                  <span>{fmt(v)}</span>
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}

function StackView({ s, prev, stepKey }) {
  const values = arr(s.values);
  const pv = prev ? arr(prev.values) : null;
  const top = [...values].map((v, i) => ({ v, i })).reverse(); // top first
  return (
    <div className="min-w-0 max-w-full">
      <Title name={s.name} kind="stack" desc={`${values.length} ${values.length === 1 ? 'item' : 'items'}`} />
      {values.length === 0 ? (
        <div className="font-mono text-sm text-dim">empty</div>
      ) : (
        <div className="inline-flex min-w-28 flex-col gap-1.5 rounded-b-xl border-x-2 border-b-2 border-stroke p-2">
          {top.map(({ v, i }) => {
            const hl = inList(s.highlight, v);
            const changed = pv && (i >= pv.length || !same(pv[i], v));
            return (
              <div key={`${i}-${changed ? stepKey : 'x'}`} className="flex items-center gap-3">
                <div className={`${cell(hl, changed)} min-w-24 flex-1`} data-now={hl ? 'true' : undefined}>{fmt(v)}</div>
                {i === values.length - 1 && <span className="font-hand text-now">top</span>}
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
      <pre className="overflow-auto rounded-lg bg-ghost p-3 font-mono text-xs text-muted">{JSON.stringify(s, null, 2)}</pre>
    </div>
  );
}

const RENDERERS = { array: ArrayView, set: SetView, map: MapView, stack: StackView };

export default function StructureCard({ s, prev, stepKey }) {
  if (!s || typeof s !== 'object') return null;
  const R = RENDERERS[s.kind] || Fallback;
  const p = prev && prev.kind === s.kind && prev.name === s.name ? prev : null;
  return (
    <div className="min-w-0 max-w-full">
      <R s={s} prev={p} stepKey={stepKey} />
    </div>
  );
}
