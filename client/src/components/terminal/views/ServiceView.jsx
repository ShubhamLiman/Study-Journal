import { ArrowDown, ArrowRight, ArrowUp, Power } from 'lucide-react';
import Quiet from './Quiet.jsx';

const NAMES = { stopped: 'stopped', running: 'running', failed: 'failed', waiting: 'waits to start again' };

function stateOf(s) {
  if (s.active === 'failed') return 'failed';
  if (s.active === 'activating') return s.sub === 'auto-restart' ? 'waiting' : 'stopped';
  if (s.active === 'inactive') return 'stopped';
  return 'running';
}

/** What the four plates cannot say. */
function extra(s) {
  if (s.active === 'activating' && s.sub !== 'auto-restart') return 'It is starting now.';
  if (s.active === 'deactivating') return 'It is stopping now.';
  if (s.active === 'active' && s.sub === 'exited') return 'Its program has finished. The service still counts as active.';
  if (s.result === 'signal') return `Its program was ended by signal ${s.code}.`;
  if (s.result === 'exit-code') return `Its program ended with exit code ${s.code}.`;
  return '';
}

const enabledText = (s) => `starts with the computer: ${s.enabled ? 'yes' : 'no'}`;
const restartText = (n) => `started again: ${n} ${n === 1 ? 'time' : 'times'}`;

function Plate({ id, now, was, mark }) {
  const on = id === now;
  const old = id === was;
  return (
    <div
      data-now={on && was ? mark() : on ? 'here' : undefined}
      aria-current={on || undefined}
      className={`min-w-0 rounded-xl border-2 px-2 py-1 text-center ${on ? 'border-now bg-now-soft' : old ? 'border-dashed border-stroke' : 'border-line'}`}
    >
      <span className={`block font-bold ${on ? 'text-now-ink' : old ? 'text-ink' : 'text-muted'}`}>{NAMES[id]}</span>
      {(on || old) && <span className={`block text-sm font-bold ${on ? 'text-now-ink' : 'text-muted'}`}>{on ? '● now' : 'was'}</span>}
    </div>
  );
}

const Way = ({ Icon, children }) => (
  <span className="flex items-center justify-center gap-1 text-center text-sm text-muted">
    <Icon size={18} className="flex-none" aria-hidden /> {children}
  </span>
);

function Fact({ changed, mark, children }) {
  return (
    <li data-now={changed ? mark() : undefined} className={`min-w-0 rounded-lg border-2 px-2 py-1 text-sm font-bold text-ink ${changed ? 'border-now bg-now-soft' : 'border-line'}`}>
      {children}{changed && <span className="text-now-ink"> (changed)</span>}
    </li>
  );
}

function Big({ name, s, old, mark }) {
  const now = stateOf(s);
  const before = old ? stateOf(old) : now;
  const was = before === now ? undefined : before;
  const plate = { now, was, mark };
  const note = extra(s);
  return (
    <section className="@container min-w-0 space-y-2" aria-label={`Service ${name}`}>
      <h4 className="m-0 text-sm font-bold text-muted">
        Service <code className="font-mono text-ink wrap-anywhere">{name}</code>
        {old === null && <span className="text-now-ink"> new</span>}
      </h4>
      <div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1">
          <Plate id="stopped" {...plate} />
          <Way Icon={ArrowRight}><span className="sr-only">can become</span></Way>
          <Plate id="running" {...plate} />
        </div>
        <div className="flex flex-wrap justify-center gap-x-6 py-1">
          <Way Icon={ArrowDown}>it breaks</Way>
          <Way Icon={ArrowUp}>it starts again</Way>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-stretch gap-2">
          <Plate id="waiting" {...plate} />
          <Plate id="failed" {...plate} />
        </div>
      </div>
      {note && <p className="m-0 text-sm text-ink">{note}</p>}
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        <Fact changed={Boolean(old) && old.enabled !== s.enabled} mark={mark}>
          <Power size={15} className="mr-1 inline align-[-2px]" aria-hidden />{enabledText(s)}
        </Fact>
        {(s.pid > 0 || old?.pid > 0) && (
          <Fact changed={Boolean(old) && old.pid !== s.pid} mark={mark}>{s.pid > 0 ? `process ${s.pid}` : 'no process now'}</Fact>
        )}
        <Fact changed={Boolean(old) && old.restarts !== s.restarts} mark={mark}>{restartText(s.restarts ?? 0)}</Fact>
      </ul>
    </section>
  );
}

function Line({ name, s, old, mark }) {
  const changed = old === null || (old && (stateOf(old) !== stateOf(s) || old.enabled !== s.enabled || old.pid !== s.pid || old.restarts !== s.restarts));
  return (
    <p data-now={changed ? mark() : undefined} className={`m-0 min-w-0 rounded-lg border-2 px-2 py-1 text-sm text-ink wrap-anywhere ${changed ? 'border-now bg-now-soft' : 'border-line'}`}>
      <code className="font-mono font-bold">{name}</code>: {NAMES[stateOf(s)]}, {enabledText(s)}
      {changed && <span className="font-bold text-now-ink"> ({old === null ? 'new' : 'changed'})</span>}
    </p>
  );
}

/** A service as the states it can be in, with the one it is in now. */
export default function ServiceView({ before, after }) {
  const scene = after?.scene;
  const services = scene && !Array.isArray(scene) ? Object.entries(scene) : [];
  if (!services.length) return <Quiet>The service will show here.</Quiet>;
  const was = before?.scene ?? scene;

  let marked = false;
  const mark = () => {
    if (marked) return 'here';
    marked = true;
    return 'change';
  };

  return (
    <div className="min-w-0 space-y-3">
      {services.map(([name, s], i) => {
        const old = was[name];
        if (!s) {
          return (
            <Quiet key={name}>
              <code className="font-mono font-bold wrap-anywhere">{name}</code>: no service with this name yet
              {old && <span data-now={mark()} className="font-bold text-now-ink"> (gone)</span>}
            </Quiet>
          );
        }
        const Part = i === 0 ? Big : Line;
        return <Part key={name} name={name} s={s} old={old} mark={mark} />;
      })}
    </div>
  );
}
