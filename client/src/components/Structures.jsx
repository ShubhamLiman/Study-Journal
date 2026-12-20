import { useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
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

/** Pointer names grouped by the index they point at: { 2: ['i'] }. */
function pointersByIndex(s) {
  const pointers = s.pointers && typeof s.pointers === 'object' ? s.pointers : {};
  const byIndex = {};
  for (const [name, idx] of Object.entries(pointers)) {
    if (typeof idx === 'number') (byIndex[idx] ||= []).push(name);
  }
  return byIndex;
}

/** One arrow per cell; two pointers at the same cell share it, as "i, j". */
function PointerNames({ names }) {
  if (!names?.length) return null;
  return (
    <span className="flex flex-col items-center whitespace-nowrap font-hand text-base font-bold leading-none text-now">
      {names.join(', ')}
      <PointerArrow />
    </span>
  );
}

/** Ref for a row of [data-idx] cells that scrolls sideways to keep the pointed-at cell(s) in view. */
function useFollowPointer(s, length, byIndex, stepKey) {
  const boxRef = useRef(null);
  const pointed = Object.keys(byIndex).map(Number).filter((i) => i >= 0 && i < length).sort((a, b) => a - b);
  const first = pointed[0] ?? Array.from({ length }).findIndex((_, i) => inList(s.highlight, i));
  const target = first;
  // with two or more pointers, the leftmost and rightmost ones
  const other = pointed.length > 1 ? pointed[pointed.length - 1] : -1;
  useEffect(() => {
    const box = boxRef.current;
    if (!box || target < 0) return;
    const el = box.querySelector(`[data-idx="${target}"]`);
    if (!el) return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let left = el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2;
    const el2 = other >= 0 ? box.querySelector(`[data-idx="${other}"]`) : null;
    if (el2) {
      const lo = el.offsetLeft;
      const hi = el2.offsetLeft + el2.offsetWidth;
      // both fit: centre the pair; otherwise follow the one further to the right
      left = hi - lo <= box.clientWidth ? (lo + hi - box.clientWidth) / 2 : el2.offsetLeft - (box.clientWidth - el2.offsetWidth) / 2;
    }
    box.scrollTo({ left: Math.max(0, left), behavior: reduce ? 'auto' : 'smooth' });
  }, [stepKey, target, other]);
  return boxRef;
}

function ArrayView({ s, prev, stepKey }) {
  const values = arr(s.values);
  const pv = prev ? arr(prev.values) : null;
  const byIndex = pointersByIndex(s);
  const compact = values.length > 10;
  const boxRef = useFollowPointer(s, values.length, byIndex, stepKey);
  return (
    <div className="min-w-0 max-w-full">
      <Title name={s.name} kind="array"desc={`${values.length} ${values.length === 1 ? 'value' : 'values'}`} />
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
                  <PointerNames names={byIndex[i]} />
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

/**
 * A word: its name on the left, then one joined strip of letters. Takes a full row.
 * A long text gets narrower cells, so that two pointers at opposite ends are both in view;
 * then only every fifth index is written, and those under a pointer.
 */
function StringView({ s, stepKey }) {
  const letters = [...String(s.value ?? '')];
  const byIndex = pointersByIndex(s);
  const long = letters.length > 12;
  const showIndex = (i) => !long || !!byIndex[i] || (i % 5 === 0 && !byIndex[i - 1] && !byIndex[i + 1]);
  const boxRef = useFollowPointer(s, letters.length, byIndex, stepKey);
  return (
    <div className="flex min-w-0 items-start gap-2">
      <span className="mt-9 flex h-9 min-w-5 flex-none items-center font-hand text-lg font-bold text-ink">{s.name}</span>
      {letters.length === 0 ? (
        <span className="mb-5 mt-9 flex h-9 items-center text-sm text-dim">empty</span>
      ) : (
        <div ref={boxRef} className={`relative flex min-w-0 flex-nowrap overflow-x-auto px-1 ${long ? 'flex-1' : ''}`}>
          {letters.map((ch, i) => {
            const hl = inList(s.highlight, i);
            return (
              <div key={i} data-idx={i} className={`-ml-0.5 flex flex-col items-center first:ml-0 ${long ? 'min-w-4 max-w-9 flex-1' : 'shrink-0'}`}>
                <div className="flex h-9 flex-col items-center justify-end">
                  <PointerNames names={byIndex[i]} />
                </div>
                <div
                  data-now={hl ? 'true' : undefined}
                  className={`grid h-9 ${long ? 'w-full text-sm' : 'w-9'} place-items-center border-2 font-mono transition-colors duration-200 ${
                    hl ? 'relative z-10 border-now bg-now-soft font-bold text-now-ink' : 'border-stroke text-ink'
                  } ${i === 0 ? 'rounded-l-lg' : ''} ${i === letters.length - 1 ? 'rounded-r-lg' : ''}`}
                >
                  {ch === ' ' ? <span className="text-dim" role="img" aria-label="space">␣</span> : ch}
                </div>
                <div className="mt-0.5 h-5 font-mono text-xs tabular-nums text-dim">{showIndex(i) ? i : ''}</div>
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

// A single letter or sign reads better without quotes when it stands alone in a small box. A digit keeps them.
const bare = (v) => (typeof v === 'string' && /^[^\s\d]$/.test(v) ? v : fmt(v));
const SHORT = 4;

/** A small box with the key on top and the value below (maps, and the 26 counters). */
function SmallBox({ k, v, hl, changed, tight }) {
  return (
    <div
      data-now={hl ? 'true' : undefined}
      className={`h-14 ${tight ? 'min-w-7' : 'min-w-8'} rounded-lg border-2 text-center font-mono tabular-nums transition-colors duration-200 ${
        hl ? 'border-now bg-now-soft text-now-ink' : 'border-stroke text-ink'
      } ${changed ? 'changed' : ''}`}
    >
      <div className={`border-b px-1 text-sm leading-6 ${hl ? 'border-now' : 'border-line text-muted'}`}>{bare(k)}</div>
      <div className="px-1 font-bold leading-[1.6875rem]">{bare(v)}</div>
    </div>
  );
}

function MapView({ s, prev, stepKey }) {
  const entries = arr(s.entries).filter((e) => Array.isArray(e));
  const pm = prev ? new Map(arr(prev.entries).filter(Array.isArray).map(([k, v]) => [JSON.stringify(k), v])) : null;

  // Short keys and values: small boxes side by side, key on top and value below (much less height).
  if (entries.every(([k, v]) => bare(k).length <= SHORT && bare(v).length <= SHORT)) {
    return (
      <div className="min-w-0 max-w-full">
        <Title name={s.name} kind="map" desc={entries.length === 0 ? 'empty map' : `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`} />
        <div className="flex min-h-14 min-w-28 flex-wrap items-start gap-1">
          {entries.length === 0 && (
            <span className="grid h-14 w-28 place-items-center rounded-lg border-2 border-dashed border-stroke-dim text-sm text-dim">empty</span>
          )}
          {entries.map(([k, v]) => {
            const hl = inList(s.highlight, k);
            const changed = pm && (!pm.has(JSON.stringify(k)) || !same(pm.get(JSON.stringify(k)), v));
            return (
              <SmallBox key={`${fmt(k)}-${changed ? stepKey : 'x'}`} k={k} v={v} hl={hl} changed={changed} tight={entries.length > 6} />
            );
          })}
        </div>
      </div>
    );
  }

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

const countOf = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** The words of the input in one row: the name, then one box per word. Words already handled are dimmed. */
function WordsView({ s }) {
  const values = arr(s.values).map((v) => String(v ?? ''));
  const done = Number.isInteger(s.done) ? s.done : 0;
  return (
    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-2 gap-y-1">
      <span className="font-hand text-lg font-bold text-ink">{s.name || 'words'}</span>
      {values.map((v, i) => {
        const hl = inList(s.highlight, i);
        return (
          <span
            key={i}
            data-now={hl ? 'true' : undefined}
            aria-current={hl ? 'true' : undefined}
            className={`grid h-9 min-w-9 place-items-center rounded-lg border-2 px-2 font-mono text-sm transition-colors duration-200 ${
              hl ? 'border-now bg-now-soft font-bold text-now-ink' : i < done ? 'border-stroke-dim text-dim' : 'border-stroke text-ink'
            }`}
          >
            {v === '' ? '""' : v}
          </span>
        );
      })}
    </div>
  );
}

/** The 26 counters of a word: only the letters above 0 are drawn. */
function CountsView({ s, prev, stepKey }) {
  const entries = arr(s.entries).filter((e) => Array.isArray(e));
  const pm = prev ? new Map(arr(prev.entries).filter(Array.isArray).map(([k, v]) => [k, v])) : null;
  return (
    <div className="min-w-0 max-w-full">
      <Title name={s.name} kind="counts" desc={entries.length === 0 ? '26 counters, all 0' : '26 counters, the rest are 0'} />
      <div className="flex min-h-14 flex-wrap items-start gap-1">
        {entries.length === 0 && (
          <span className="grid h-14 w-16 place-items-center rounded-lg border-2 border-dashed border-stroke-dim text-sm text-dim">empty</span>
        )}
        {entries.map(([k, v]) => {
          const changed = pm && pm.get(k) !== v;
          return <SmallBox key={`${k}-${changed ? stepKey : 'x'}`} k={k} v={v} hl={inList(s.highlight, k)} changed={changed} tight={entries.length > 6} />;
        })}
      </div>
    </div>
  );
}

/** The letter counts of a key as a compact line: a1 e1 t1. */
function KeyPairs({ pairs }) {
  const list = arr(pairs).filter((p) => Array.isArray(p));
  if (list.length === 0) return <span className="font-mono text-xs text-dim">all 0</span>;
  return (
    <span className="flex flex-wrap gap-0.5" role="img" aria-label={list.map(([l, n]) => `${l} ${n}`).join(', ')}>
      {list.map(([l, n]) => (
        <span key={l} aria-hidden="true" className="rounded border border-stroke-dim px-1 font-mono text-xs leading-5 text-ink">
          {l}
          <b>{n}</b>
        </span>
      ))}
    </span>
  );
}

/** Groups of words, one row each: the key (letter counts) and an arrow, or the index when there is no key. */
function GroupsView({ s, prev, stepKey }) {
  const entries = arr(s.entries).filter((e) => e && typeof e === 'object');
  const prevEntries = prev ? arr(prev.entries).filter((e) => e && typeof e === 'object') : null;
  // A row flashes when it is new or has more words than before; rows are matched by key, or by index without keys.
  const before = (e, i) => (e.key ? prevEntries.find((p) => same(p.key, e.key)) : prevEntries[i]);
  return (
    <div className="min-w-0 max-w-full">
      <Title name={s.name} kind="groups" desc={entries.length === 0 ? 'no groups yet' : countOf(entries.length, 'group', 'groups')} />
      <div className="flex flex-col gap-1">
        {entries.length === 0 && (
          <span className="grid h-9 w-28 place-items-center rounded-lg border-2 border-dashed border-stroke-dim text-sm text-dim">empty</span>
        )}
        {entries.map((e, i) => {
          const hl = inList(s.highlight, i);
          const words = arr(e.words).map((w) => String(w ?? ''));
          const old = prevEntries ? before(e, i) : null;
          const changed = prevEntries && (!old || arr(old.words).length < words.length);
          return (
            <div
              key={`${e.key ? JSON.stringify(e.key) : i}-${changed ? stepKey : 'x'}`}
              data-now={hl ? 'true' : undefined}
              aria-current={hl ? 'true' : undefined}
              className={`flex min-h-9 flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border-2 px-1.5 transition-colors duration-200 ${
                hl ? 'border-now bg-now-soft text-now-ink' : 'border-transparent text-ink'
              } ${changed ? 'changed' : ''}`}
            >
              {e.key ? (
                <>
                  <KeyPairs pairs={e.key} />
                  <ArrowRight size={14} className="flex-none text-dim" aria-hidden="true" />
                </>
              ) : (
                <span className="w-4 font-mono text-xs tabular-nums text-dim">{i}</span>
              )}
              {words.map((w, wi) => (
                <span key={wi} className={`grid h-6 min-w-6 place-items-center rounded-md border-2 px-1.5 font-mono text-sm ${hl ? 'border-now' : 'border-stroke'}`}>
                  {w === '' ? '""' : w}
                </span>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const BAR_TOP = 7; // rem: the height of the tallest bar
const CHART_H = BAR_TOP + 1.5; // with room above it for the difference

/**
 * One bar per value (0 or more), with the value and its index below: a price chart.
 * compare [a, b] draws a dashed line from the top of bar a across to bar b. When b is higher,
 * the part above the line is marked with the difference.
 */
function BarsView({ s, stepKey }) {
  const values = arr(s.values);
  const byIndex = pointersByIndex(s);
  const top = Math.max(1, ...values);
  const height = (v) => `${(v / top) * BAR_TOP}rem`;
  const [from, to] = Array.isArray(s.compare) ? s.compare : [-1, -1];
  const level = values[from] ?? 0;
  const gain = (values[to] ?? 0) - level;
  // More than 10 bars: smaller text and narrower bars, so that 20 of them with short values fit without scrolling.
  const dense = values.length > 10;
  const digits = Math.max(...values.map((v) => fmt(v).length));
  const minWidth = `${dense ? Math.max(1.3, digits * 0.5 + 0.35) : digits * 0.66 + 0.8}rem`;
  const boxRef = useFollowPointer(s, values.length, byIndex, stepKey);
  const { value: valueLabel = 'value', index: indexLabel = 'index' } = s.labels ?? {};
  return (
    <div className="min-w-0 max-w-full">
      <Title name={s.name} kind="bars" desc={countOf(values.length, indexLabel, `${indexLabel}s`)} />
      <div className="flex min-w-0">
        <div className="flex-none text-sm text-dim" style={{ paddingTop: `${CHART_H}rem` }} aria-hidden="true">
          <span className="flex h-8 items-center justify-end">{valueLabel}</span>
          <span className="flex h-5 items-center justify-end">{indexLabel}</span>
        </div>
        <div ref={boxRef} className="relative flex min-w-0 flex-1 overflow-x-auto px-3">
          {values.map((v, i) => {
            const hl = inList(s.highlight, i);
            return (
              <div key={i} data-idx={i} className="flex max-w-16 flex-1 flex-col items-center" style={{ minWidth }}>
                <div className="relative flex w-full flex-col items-center justify-end" style={{ height: `${CHART_H}rem` }} aria-hidden="true">
                  {i === to && gain > 0 && <span className="whitespace-nowrap font-hand text-lg font-bold leading-6 text-true">+{gain}</span>}
                  <div
                    className={`relative w-[72%] flex-none rounded-t-md border-2 border-b-0 transition-colors duration-200 ${hl ? 'border-now bg-now-soft' : 'border-stroke-dim bg-ghost'}`}
                    style={{ height: height(v) }}
                  >
                    {i === to && gain > 0 && (
                      <div className="absolute -inset-x-0.5 -top-0.5 rounded-t-md border-2 border-true bg-true/20" style={{ height: height(gain) }} />
                    )}
                  </div>
                  {/* the level of bar a: from its right edge to the far side of bar b */}
                  {i >= from && i <= to && (
                    <div className={`absolute right-0 border-t-2 border-dashed border-now ${i === from ? 'w-[14%]' : 'w-full'}`} style={{ bottom: `calc(${height(level)} - 2px)` }} />
                  )}
                </div>
                <div
                  data-now={hl ? 'true' : undefined}
                  className={`grid h-8 w-full place-items-center border-t-2 border-stroke font-mono tabular-nums ${dense ? 'text-xs' : ''} ${hl ? 'font-bold text-now-ink' : 'text-ink'}`}
                >
                  {fmt(v)}
                </div>
                <div className="h-5 font-mono text-xs leading-5 tabular-nums text-dim">{i}</div>
                <div className={`flex h-10 flex-col items-center whitespace-nowrap font-hand font-bold leading-none text-now ${dense ? 'text-xs' : 'text-base'}`}>
                  {byIndex[i] && (
                    <>
                      <span className="rotate-180"><PointerArrow /></span>
                      {byIndex[i].join(', ')}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// a run with more rounds gets lower bars, so that the whole drawing fits the column
const roundSize = (rows) => (rows <= 3 ? { bar: 1.375, gap: 0.25 } : rows === 4 ? { bar: 1.125, gap: 0.1875 } : { bar: 1, gap: 0.125 });

/**
 * A sorted list that is searched by halving. `ends` are the two pointers around the part that is still
 * possible (drawn below, and they may stand one place outside the list); everything outside them fades.
 * `pointers` (mid) are drawn above. Under it one bar per round: the part that was possible at its start.
 * `size` is the number of rounds of the whole run, so room for all bars is free from the start.
 * `target` (optional) is the value that is looked for, named in the title.
 */
function RangeView({ s, stepKey }) {
  const values = arr(s.values);
  const n = values.length;
  const above = pointersByIndex(s);
  const below = pointersByIndex({ pointers: s.ends });
  const at = Object.values(s.ends && typeof s.ends === 'object' ? s.ends : {});
  // only with both ends there is a part to search
  const [lo, hi] = at.length === 2 ? at : [0, n - 1];
  const inside = (i) => i >= lo && i <= hi;
  const rounds = arr(s.rounds).filter((r) => Array.isArray(r) && r.length === 2);
  const rows = Math.max(1, rounds.length, Number.isInteger(s.size) ? s.size : 0);
  const { bar, gap } = roundSize(rows);
  const left = Math.max(0, hi - lo + 1);
  // follow the middle; before there is one, the two ends
  const boxRef = useFollowPointer(s, n, Object.keys(above).length ? above : below, stepKey);
  const dense = n > 10;
  // one narrow column before and after the values, for an end that has left the list
  const columns = { gridTemplateColumns: `1.5rem repeat(${n}, minmax(1.625rem, 3rem)) 1.5rem` };
  return (
    <div className="min-w-0 max-w-full">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-2 text-sm text-dim">
        <span className="font-hand text-lg font-bold text-ink">{s.name}</span>
        {s.target !== undefined && <span>looking for <span className="font-mono text-base font-bold tabular-nums text-ink">{fmt(s.target)}</span>,</span>}
        <span>{at.length === 2 ? `${left} of ${countOf(n, 'value', 'values')} still possible` : countOf(n, 'value', 'values')}</span>
      </div>
      <div ref={boxRef} className="relative overflow-x-auto pb-1">
        <div className="grid" style={columns}>
          {values.map((v, i) => {
            const hl = inList(s.highlight, i);
            const look = hl
              ? 'border-[3px] border-now bg-now-soft font-bold text-now-ink'
              : inside(i) ? 'border-2 border-stroke text-ink' : 'border-2 border-dashed border-line bg-ghost text-dim';
            return (
              <div key={i} data-idx={i} className="flex min-w-0 flex-col items-center" style={{ gridColumn: i + 2, gridRow: 1 }} title={inside(i) ? undefined : 'ruled out'}>
                <div className="flex h-8.5 flex-col items-center justify-end">
                  <PointerNames names={above[i]} />
                </div>
                <div
                  data-now={hl ? 'true' : undefined}
                  className={`grid w-[calc(100%-0.25rem)] place-items-center rounded-lg font-mono tabular-nums transition-colors duration-200 ${dense ? 'h-8 text-xs' : 'h-9 text-base'} ${look}`}
                >
                  {fmt(v)}
                </div>
                <div className="mt-0.5 h-5 font-mono text-xs leading-5 tabular-nums text-dim">{i}</div>
              </div>
            );
          })}
          {Object.keys(below).map((k) => (
            <div key={k} data-end={k} className="flex h-8.5 flex-col items-center whitespace-nowrap font-hand text-base font-bold leading-none text-now" style={{ gridColumn: Number(k) + 2, gridRow: 2 }}>
              <span className="rotate-180"><PointerArrow /></span>
              {below[k].join(', ')}
            </div>
          ))}
          {/* keeps the row of the ends as high when there are none yet */}
          <div className="h-8.5" style={{ gridColumn: 1, gridRow: 2 }} aria-hidden />
        </div>

        <div className="mt-1 text-sm leading-snug text-dim">Still possible, round by round</div>
        <div className="mt-0.5 flex flex-col" style={{ height: `${rows * bar + (rows - 1) * gap}rem`, gap: `${gap}rem` }}>
          {rounds.map(([a, b], i) => {
            const now = i === rounds.length - 1;
            const count = b - a + 1;
            const text = countOf(count, 'value', 'values');
            const fits = count >= 3;
            // a shorter bar has its text beside it, on the side with more room (a short list has free room on its right)
            const onRight = n <= 4 || a + b < n - 1;
            const label = <span className={`whitespace-nowrap font-hand font-bold leading-none ${rows > 3 ? 'text-sm' : 'text-base'}`}>{text}</span>;
            const tone = now ? 'text-now-ink' : 'text-muted';
            return (
              <div key={i} className="grid items-stretch" style={{ ...columns, height: `${bar}rem` }}>
                <div
                  className={`relative mx-0.5 grid place-items-center rounded-md border-2 ${now ? 'border-now bg-now-soft' : 'border-stroke-dim bg-ghost'} ${tone}`}
                  style={{ gridColumn: `${a + 2} / ${b + 3}` }}
                  aria-label={`Round ${i + 1}: ${text}, index ${a} to ${b}`}
                  role="img"
                >
                  {fits ? label : (
                    <span className={`absolute top-1/2 -translate-y-1/2 ${onRight ? 'left-full ml-2.5' : 'right-full mr-2.5'}`}>{label}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Two arrows between neighbours a and b: the top one for a -> b, the bottom one for b -> a. */
function Link({ right, left, compact }) {
  const w = compact ? 'w-5' : 'w-7';
  return (
    <div className={`relative flex h-10 flex-none flex-col justify-center gap-1 ${w}`} aria-hidden>
      <svg viewBox="0 0 28 8" className={`h-2 w-full ${right ? 'text-stroke' : 'invisible'}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" preserveAspectRatio="none">
        <path d="M1 4 H26 M21 1 L26 4 L21 7" />
      </svg>
      <svg viewBox="0 0 28 8" className={`h-2 w-full ${left ? 'text-now' : 'invisible'}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" preserveAspectRatio="none">
        <path d="M27 4 H2 M7 1 L2 4 L7 7" />
      </svg>
    </div>
  );
}

/**
 * A linked list. The nodes stay where they were in the input; only their arrows change, so a reversal
 * shows as arrows that turn around one by one. A node is [value | next]; a slash in next means nil.
 * Pointers (head, p, ...) stand above their node; a pointer that is nil points to the nil box at the end.
 * `next` may only be a neighbour (or null), so every arrow can be drawn between two neighbours.
 */
function ListView({ s, prev, stepKey }) {
  const nodes = arr(s.nodes).filter((n) => n && Number.isInteger(n.id));
  const index = new Map(nodes.map((n, i) => [n.id, i]));
  const pointers = s.pointers && typeof s.pointers === 'object' ? s.pointers : {};
  const at = {}; // index (or 'nil') -> names
  for (const [k, id] of Object.entries(pointers)) {
    const key = id === null ? 'nil' : index.get(id);
    if (key !== undefined) (at[key] ||= []).push(k);
  }
  const compact = nodes.length > 4;
  const pn = prev ? new Map(arr(prev.nodes).map((n) => [n?.id, n?.next])) : null;
  const boxRef = useFollowPointer({ highlight: arr(s.highlight).map((id) => index.get(id)) }, nodes.length, {}, stepKey);
  const cell = compact ? 'w-8 text-sm' : 'w-10';
  return (
    <div className="min-w-0 max-w-full">
      <Title name={s.name} kind="list" desc={nodes.length === 0 ? 'no nodes' : countOf(nodes.length, 'node', 'nodes')} />
      <div ref={boxRef} className="relative flex flex-nowrap items-start overflow-x-auto px-1 pb-1">
        {nodes.map((n, i) => {
          const hl = inList(s.highlight, n.id);
          const changed = pn && pn.get(n.id) !== n.next;
          const after = nodes[i + 1];
          return (
            <div key={n.id} className="flex flex-none items-start">
              <div data-idx={i} className="flex flex-col items-center">
                <div className="flex h-10 flex-col items-center justify-end"><PointerNames names={at[i]} /></div>
                <div
                  data-now={hl ? 'true' : undefined}
                  className={`flex h-10 overflow-hidden rounded-lg font-mono tabular-nums transition-colors duration-200 ${hl ? 'border-[3px] border-now bg-now-soft font-bold text-now-ink' : 'border-2 border-stroke text-ink'} ${changed ? 'changed' : ''}`}
                  title={n.next === null ? `${fmt(n.val)}, next is nil` : undefined}
                >
                  <span className={`grid place-items-center ${cell}`}>{fmt(n.val)}</span>
                  <span className={`relative w-4 border-l-2 ${hl ? 'border-now' : 'border-stroke'}`}>
                    {n.next === null
                      ? <svg viewBox="0 0 10 10" className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden><path d="M0 10 L10 0" stroke="currentColor" strokeWidth="1.5" /></svg>
                      : <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current" aria-hidden />}
                  </span>
                </div>
              </div>
              {after && (
                <div className="mt-10">
                  <Link right={n.next === after.id} left={after.next === n.id} compact={compact} />
                </div>
              )}
            </div>
          );
        })}
        {/* where the pointers that are nil point */}
        <div className="ml-3 flex flex-none flex-col items-center">
          <div className="flex h-10 flex-col items-center justify-end"><PointerNames names={at.nil} /></div>
          <div className="grid h-10 place-items-center rounded-lg border-2 border-dashed border-stroke-dim px-1.5 font-mono text-sm text-muted">nil</div>
        </div>
      </div>
    </div>
  );
}

const STACK_ROWS = 6; // a higher pile shows its top 5 and how many are below them
const STACK_GAP_REM = 0.25;

/**
 * A pile in an open box: the last value is on top. `size` is the highest it gets in this run; that much
 * room is kept free from the start, so the floor never moves and the pile grows upwards.
 * `plain: true` writes text values as they are, without quotes (for labels such as "head = 4").
 */
function StackView({ s, prev, stepKey }) {
  const values = arr(s.values);
  const pv = prev ? arr(prev.values) : null;
  const size = Math.max(1, values.length, Number.isInteger(s.size) ? s.size : 0);
  const rows = Math.min(size, STACK_ROWS);
  const rowRem = rows <= 3 ? 2.75 : rows === 4 ? 2 : 1.375;
  const below = values.length > STACK_ROWS ? values.length - (STACK_ROWS - 1) : 0;
  const shown = values.map((v, i) => ({ v, i })).slice(below).reverse(); // top first
  return (
    <div className="min-w-0 max-w-full pr-14">
      <Title name={s.name} kind="stack" desc={values.length === 0 ? 'empty' : countOf(values.length, 'item', 'items')} />
      <div className={`box-content flex ${s.plain ? 'w-28' : 'w-24'} flex-col justify-end rounded-b-xl border-x-2 border-b-2 border-stroke p-1.5`} style={{ height: `${rows * rowRem + (rows - 1) * STACK_GAP_REM}rem`, gap: `${STACK_GAP_REM}rem` }}>
        {shown.map(({ v, i }) => {
          const hl = inList(s.highlight, i);
          const changed = pv && (i >= pv.length || !same(pv[i], v));
          return (
            <div key={`${i}-${changed ? stepKey : 'x'}`} className="relative flex-none" style={{ height: `${rowRem}rem` }}>
              <div
                data-now={hl ? 'true' : undefined}
                className={`hand grid h-full w-full place-items-center whitespace-nowrap font-mono leading-none ${rowRem < 2 || s.plain ? 'text-sm' : ''} ${hl ? `${HL_BORDER} bg-now-soft font-bold text-now-ink` : 'text-ink'} ${changed ? 'changed' : ''}`}
              >
                {s.plain && typeof v === 'string' ? v : bare(v)}
              </div>
              {i === values.length - 1 && (
                <span className="absolute left-full top-1/2 ml-4 -translate-y-1/2 whitespace-nowrap font-hand text-base font-bold leading-none text-now">← top</span>
              )}
            </div>
          );
        })}
        {below > 0 && <div className="grid flex-none place-items-center text-xs text-dim" style={{ height: `${rowRem}rem` }}>{below} more below</div>}
      </div>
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

const RENDERERS = { array: ArrayView, range: RangeView, list: ListView, bars: BarsView, string: StringView, set: SetView, map: MapView, stack: StackView, words: WordsView, counts: CountsView, groups: GroupsView };

// Words, plain strings, ranges, bars and the main list of groups take a whole row; an inline string shares it.
const wholeRow = (s) => (s.kind === 'string' && !s.inline) || s.kind === 'words' || s.kind === 'range' || s.kind === 'list' || s.kind === 'bars' || (s.kind === 'groups' && arr(s.entries).some((e) => e?.key));

/** half: take at most half the row, so two maps always sit side by side. */
export default function StructureCard({ s, prev, stepKey, half = false }) {
  if (!s || typeof s !== 'object') return null;
  const R = RENDERERS[s.kind] || Fallback;
  const p = prev && prev.kind === s.kind && prev.name === s.name ? prev : null;
  return (
    <div className={`min-w-0 ${half ? 'max-w-[calc(50%-1rem)]' : 'max-w-full'} ${wholeRow(s) ? 'w-full' : ''}`}>
      <R s={s} prev={p} stepKey={stepKey} />
    </div>
  );
}
