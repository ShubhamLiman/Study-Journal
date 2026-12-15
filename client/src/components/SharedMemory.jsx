import { AlertTriangle, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Lock, LockOpen, Users } from 'lucide-react';
import { Chip, SectionTitle, Waiters } from './Goroutines.jsx';
import { accessWords, mapEntries, waitingForGroup, waitingForLock } from './goroutineHelpers.js';

const arr = (v) => (Array.isArray(v) ? v : []);

// Fixed height for the whole trace (the same as one channel row), so nothing moves between steps.
const BOX_REM = 6.5;
const ROW_GAP_REM = 0.25;

/** Arrow between the cell and the chip: a write goes into the cell, a read goes away from it. */
function Arrow({ write, side }) {
  const Icon = side ? (write ? ArrowLeft : ArrowRight) : write ? ArrowUp : ArrowDown;
  return <Icon size={16} aria-hidden className="flex-none text-now" />;
}

/** Who is using the variable now, in words and a chip. `stack` puts the parts in two short lines; `noName` leaves out the chip. */
function Access({ access, side, stack, noName }) {
  if (!access) return <span className="text-sm text-dim">{noName ? 'not used in this step' : 'nobody is using it'}</span>;
  const write = access.op === 'write';
  const lost = access.lost === true;
  const words = accessWords(access);
  if (access.clash) {
    const verb = write ? 'writes while' : 'reads while';
    return (
      <div className="flex flex-col gap-0 text-false">
        <div className="flex items-center gap-1.5 whitespace-nowrap text-sm font-bold">
          <Chip tone="now">{access.by}</Chip>
          {verb}
        </div>
        <div className="flex items-center gap-1.5 whitespace-nowrap text-sm font-bold">
          <AlertTriangle size={14} aria-hidden className="flex-none" />
          <Chip>{access.clash}</Chip>
          is writing
        </div>
      </div>
    );
  }
  if (lost) {
    return (
      <div className={stack ? 'flex flex-col' : 'flex items-center gap-2'}>
        <div className="flex items-center gap-1.5 whitespace-nowrap text-sm font-bold text-false">
          <Chip tone="now">{access.by}</Chip>
          <Arrow write side={side} />
          {words}{stack ? '' : ':'}
        </div>
        <div className="flex items-center gap-1.5 whitespace-nowrap text-sm font-bold text-false">
          <AlertTriangle size={14} aria-hidden className="flex-none" />
          an update is lost
        </div>
      </div>
    );
  }
  if (stack && typeof access.key === 'string' && typeof access.value === 'string') {
    // a key and its value are too long for one line in a half-width box
    return (
      <div className="flex flex-col whitespace-nowrap text-sm font-bold text-now-ink">
        <span className="flex items-center gap-1.5">
          <Chip tone="now">{access.by}</Chip>
          <Arrow write={write} side={side} />
          {write ? 'sets' : 'reads'} [&quot;{access.key}&quot;]
        </span>
        <span>{write ? 'to' : 'and gets'} {access.value}</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1.5 whitespace-nowrap text-sm font-bold text-now-ink">
      {!noName && <Chip tone="now">{access.by}</Chip>}
      <Arrow write={write} side={side} />
      {words}
    </div>
  );
}

/** The value in a hand-drawn cell. A write replays the `changed` flash (new key, as in Structures). */
function Cell({ m, big, stepKey }) {
  const wrote = m?.access?.op === 'write';
  const lost = m?.access?.lost === true;
  const size = big ? 'h-12 px-3 text-xl' : 'h-9 px-2 text-base';
  return (
    <span
      key={wrote ? stepKey : 'x'}
      data-cell
      title={m?.value}
      className={`hand grid max-w-full ${size} place-items-center truncate whitespace-nowrap font-mono font-bold tabular-nums text-ink ${lost ? 'border-false' : ''} ${wrote ? 'changed' : ''}`}
    >
      {m?.value}
    </span>
  );
}

/** The keys of a map[string]bool as chips: the key in use is blue, a key just set flashes. */
function KeyChips({ m, stepKey, tight }) {
  const keys = mapEntries(m?.value).map((e) => e.key);
  const a = m?.access;
  const wrote = a?.op === 'write';
  if (!keys.length) return <span className="text-sm text-dim">empty</span>;
  return (
    <>
      {keys.map((k) => {
        const now = typeof a?.key === 'string' && a.key === k;
        return (
          <span
            key={now && wrote ? `${k}-${stepKey}` : k}
            data-key={k}
            data-now={now ? 'true' : undefined}
            className={`inline-block h-7 max-w-full truncate whitespace-nowrap rounded-full border-2 ${tight ? 'px-1.5' : 'px-2.5'} font-mono text-sm font-bold leading-6 ${
              now ? 'border-solid border-now bg-now text-on-now' : 'border-solid border-stroke-dim bg-board text-ink'
            } ${now && wrote ? 'changed' : ''}`}
          >
            {k}
          </span>
        );
      })}
    </>
  );
}

function Empty({ children }) {
  return <div className="grid h-full place-items-center text-sm text-dim">{children}</div>;
}

function VariableBox({ m, wide, stepKey, byCall }) {
  const name = m?.name;
  const a = m?.access;
  const frame = 'rounded-xl border-2 border-line bg-board px-3';
  const style = { height: `${BOX_REM}rem` };
  if (!m) return <div className={`${frame} py-1.5`} style={style}><Empty>nothing is shared yet</Empty></div>;
  const desc = `${name} ${m.type || ''}`;
  if (wide && m.type === 'map[string]bool') {
    // a set of seen keys: the keys are what matters, so they get their own row
    return (
      <div data-memory={name} className={`${frame} flex h-[8.5rem] flex-col overflow-hidden py-1.5 sm:h-[6.5rem]`}>
        <div className="flex h-9 flex-none items-center gap-3 whitespace-nowrap" title={`${desc}: ${m.value}`}>
          <span className="font-hand text-lg font-bold text-ink">{name}</span>
          <span className="hidden truncate font-mono text-sm text-muted sm:inline">{m.type}</span>
          {/* with open calls only main runs, so its name would say nothing */}
          <div className="ml-auto min-w-0 overflow-hidden"><Access access={a} side noName={byCall} /></div>
        </div>
        <div className="mt-1 flex min-h-0 flex-1 flex-wrap content-start items-start gap-1.5 overflow-y-auto" role="group" aria-label={`keys of ${name}`}>
          <KeyChips m={m} stepKey={stepKey} />
        </div>
      </div>
    );
  }
  if (wide) {
    // plenty of room: name and type, the value, then who is using it, in one row
    return (
      <div data-memory={name} className={`${frame} flex items-center gap-4 overflow-hidden py-1.5`} style={style}>
        <div className="flex min-w-0 flex-col" title={desc}>
          <span className="font-hand text-lg font-bold leading-tight text-ink">{name}</span>
          <span className="truncate font-mono text-sm text-muted">{m.type}</span>
        </div>
        <Cell m={m} big stepKey={stepKey} />
        <div className="min-w-0"><Access access={a} side /></div>
      </div>
    );
  }
  // half width: name and value on top, then room for two lines, so the value stays in place in every step.
  // A map's type is left out (its value already says map); the tooltip has it.
  const isMap = String(m.type || '').startsWith('map[');
  if (m.type === 'map[string]bool') {
    return (
      <div data-memory={name} className={`${frame} flex flex-col overflow-hidden py-1`} style={style}>
        <div className="flex h-9 flex-none items-center gap-1 overflow-x-auto overflow-y-hidden whitespace-nowrap" title={`${desc}: ${m.value}`} role="group" aria-label={`keys of ${name}`}>
          <span className="mr-1 flex-none font-hand text-lg font-bold text-ink">{name}</span>
          <KeyChips m={m} stepKey={stepKey} tight />
        </div>
        <div className="mt-1"><Access access={a} stack /></div>
      </div>
    );
  }
  return (
    <div data-memory={name} className={`${frame} flex flex-col overflow-hidden py-1`} style={style}>
      <div className="flex h-9 flex-none items-center gap-2 whitespace-nowrap" title={desc}>
        <span className="flex-none font-hand text-lg font-bold text-ink">{name}</span>
        {!isMap && <span className="truncate font-mono text-sm text-muted">{m.type}</span>}
        <Cell m={m} stepKey={stepKey} />
      </div>
      <div className="mt-1"><Access access={a} stack /></div>
    </div>
  );
}

/** Thin rows for two or more variables. */
function MemoryRows({ list, reserve, stepKey }) {
  return (
    <div className="grid" style={{ height: `${BOX_REM}rem`, gridTemplateRows: `repeat(${reserve}, minmax(0, 1fr))`, gap: `${ROW_GAP_REM}rem` }}>
      {Array.from({ length: reserve }, (_, i) => {
        const m = list[i];
        if (!m) return <div key={i} />;
        return (
          <div key={m.name} data-memory={m.name} className="flex min-w-0 items-center gap-2 overflow-hidden whitespace-nowrap rounded-lg border-2 border-line bg-board px-2 text-sm">
            <span className="font-hand text-base font-bold text-ink">{m.name}</span>
            <span className="truncate font-mono text-muted">{m.type}</span>
            <span className="ml-auto flex-none font-mono font-bold text-ink" title={m.value}>{m.value}</span>
            <Access access={m.access} side />
          </div>
        );
      })}
    </div>
  );
}

function LockBox({ mu, goroutines, half }) {
  const frame = 'rounded-xl border-2 bg-board px-3 py-1.5';
  const style = { height: `${BOX_REM}rem` };
  if (!mu) return <div className={`${frame} border-line`} style={style}><Empty>no lock yet</Empty></div>;
  const held = mu.heldBy || '';
  const Icon = held ? Lock : LockOpen;
  const waiting = waitingForLock(goroutines, mu.name);
  return (
    <div data-mutex={mu.name} data-held={held} className={`${frame} flex flex-col overflow-hidden ${held ? 'border-now' : 'border-line'}`} style={style}>
      <div className="flex h-7 items-center gap-2 whitespace-nowrap">
        <Icon size={18} aria-hidden className={`flex-none ${held ? 'text-now' : 'text-muted'}`} />
        <span className="font-hand text-lg font-bold text-ink">{mu.name}</span>
        <span className={`text-sm ${held ? 'font-bold text-now-ink' : 'text-muted'}`}>{held ? 'locked' : 'unlocked'}</span>
        {mu.note && <span className="truncate text-sm text-muted">{mu.note}</span>}
      </div>
      <div className={`mt-auto flex h-14 items-center overflow-hidden ${half ? 'gap-3' : 'gap-8'}`}>
        <div className="flex-none">
          <div className="whitespace-nowrap text-xs leading-4 text-dim">holds the lock</div>
          <div className="mt-0.5 flex min-h-6 items-center">{held ? <Chip tone="now">{held}</Chip> : <span className="text-sm text-dim">nobody</span>}</div>
        </div>
        <Waiters names={waiting} label="waiting for it" />
      </div>
    </div>
  );
}

/** A WaitGroup as a thin row: who waits for it, and how many goroutines are not finished yet. */
function GroupRow({ w, goroutines }) {
  const waiting = waitingForGroup(goroutines, w.name);
  return (
    <div data-waitgroup={w.name} data-count={w.count} className={`flex min-w-0 items-center gap-2 overflow-hidden whitespace-nowrap rounded-lg border-2 bg-board px-2 text-sm ${w.count > 0 ? 'border-now' : 'border-line'}`}>
      <Users size={16} aria-hidden className={`flex-none ${w.count > 0 ? 'text-now' : 'text-muted'}`} />
      <span className="font-hand text-base font-bold leading-none text-ink">{w.name}</span>
      {waiting.map((n) => <Chip key={n} tight>{n}</Chip>)}
      <span className={`ml-auto flex-none ${w.count > 0 ? 'text-now-ink' : 'text-muted'}`}><b className="font-mono tabular-nums">{w.count}</b> not finished</span>
    </div>
  );
}

/** Two or three locks and WaitGroups as thin rows that together fill the same height. */
function LockRows({ list, groups, reserve, reserveGroups, goroutines }) {
  return (
    <div className="grid" style={{ height: `${BOX_REM}rem`, gridTemplateRows: `repeat(${reserve + reserveGroups}, minmax(0, 1fr))`, gap: `${ROW_GAP_REM}rem` }}>
      {Array.from({ length: reserve }, (_, i) => {
        const mu = list[i];
        if (!mu) return <div key={i} />;
        const held = mu.heldBy || '';
        const Icon = held ? Lock : LockOpen;
        const waiting = waitingForLock(goroutines, mu.name);
        return (
          <div
            key={mu.name}
            data-mutex={mu.name}
            data-held={held}
            className={`flex min-w-0 items-center gap-2 overflow-hidden whitespace-nowrap rounded-lg border-2 bg-board px-2 text-sm ${held ? 'border-now' : 'border-line'}`}
          >
            <Icon size={16} aria-hidden className={`flex-none ${held ? 'text-now' : 'text-muted'}`} />
            <span className="font-hand text-base font-bold leading-none text-ink">{mu.name}</span>
            {mu.note && <span className="truncate text-muted">{mu.note}</span>}
            {waiting.map((n) => <Chip key={n} tight>{n}</Chip>)}
            <span className={`ml-auto flex-none ${held ? 'font-bold text-now-ink' : 'text-muted'}`}>{held ? `held by ${held}` : 'unlocked'}</span>
          </div>
        );
      })}
      {Array.from({ length: reserveGroups }, (_, i) => (groups[i] ? <GroupRow key={groups[i].name} w={groups[i]} goroutines={goroutines} /> : <div key={`g${i}`} />))}
    </div>
  );
}

/** "Shared by all goroutines" (or "by every call"): variables on the left, locks and WaitGroups on the right. Shown only when the trace uses any. */
export default function SharedMemory({ memory, mutexes, waitGroups, goroutines, reserveMemory = 0, reserveMutexes = 0, reserveGroups = 0, stepKey, byCall = false }) {
  const reserveRight = reserveMutexes + reserveGroups;
  if (reserveMemory <= 0 && reserveRight <= 0) return null;
  const title = byCall ? 'Shared by every call' : 'Shared by all goroutines';
  const mem = arr(memory);
  const mus = arr(mutexes);
  const both = reserveMemory > 0 && reserveRight > 0;
  const variables = reserveMemory > 0 && (
    reserveMemory === 1
      ? <VariableBox m={mem[0]} wide={!both} stepKey={stepKey} byCall={byCall} />
      : <MemoryRows list={mem} reserve={reserveMemory} stepKey={stepKey} />
  );
  const locks = reserveRight > 0 && (
    reserveMutexes === 1 && reserveGroups === 0
      ? <LockBox mu={mus[0]} goroutines={goroutines} half={both} />
      : <LockRows list={mus} groups={arr(waitGroups)} reserve={reserveMutexes} reserveGroups={reserveGroups} goroutines={goroutines} />
  );
  return (
    <section aria-label={title} className="shrink-0">
      <SectionTitle>{title}</SectionTitle>
      <div className={`grid grid-cols-1 gap-3 ${both ? 'sm:grid-cols-2' : ''}`}>
        {variables}
        {locks}
      </div>
    </section>
  );
}
