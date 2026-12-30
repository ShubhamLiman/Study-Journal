import { arr } from '../../course/Parts.jsx';
import Quiet from './Quiet.jsx';

const STATES = { R: 'running', S: 'running', T: 'stopped', Z: 'ended, not cleaned up', D: 'waiting for the disk' };
const SIGNALS = {
  9: 'KILL', KILL: 'KILL', 15: 'TERM', TERM: 'TERM', 19: 'STOP', STOP: 'STOP', TSTP: 'STOP',
  18: 'CONT', CONT: 'CONT', 1: 'HUP', HUP: 'HUP', 2: 'INT', INT: 'INT',
};
const MEANS = { KILL: 'power cut', TERM: 'please stop', STOP: 'please pause', CONT: 'go on', HUP: 'the terminal closed', INT: 'please stop' };

/** What this step sends: { text, targets: ["132", "%1"] } or null. */
function signalOf(step) {
  if (step?.stop) return { text: 'Ctrl+C: please stop', targets: [] };
  const found = /(?:^|[;&|]\s*)kill\s+([^;&|<>]+)/.exec(step?.run ?? '');
  if (!found) return null;
  const words = found[1].trim().split(/\s+/);
  let name = 'TERM';
  if (words[0] === '-s') name = words.splice(0, 2)[1];
  else if (words[0].startsWith('-')) name = words.shift().slice(1);
  name = String(name).toUpperCase().replace(/^SIG/, '');
  const signal = SIGNALS[name];
  return signal ? { text: `signal ${signal}: ${MEANS[signal]}`, targets: words } : null;
}

/** The pids that the signal was for, as far as the two states can tell. */
function targetsOf(signal, was, is) {
  const after = new Map(is.map((p) => [p.pid, p]));
  const touched = was.filter((p) => after.get(p.pid)?.state !== p.state);
  const all = [...was, ...is];
  if (!signal.targets.length) return touched.length === 1 ? [touched[0].pid] : [];
  // %2 is the second job: the one process that changed, else the second child of the shell
  const shell = was.find((p) => /^-?bash$/.test(p.run));
  const jobs = was.filter((p) => p.ppid === shell?.pid).sort((a, b) => a.pid - b.pid);
  return signal.targets.map((t) => {
    if (!t.startsWith('%')) return all.find((p) => String(p.pid) === t)?.pid;
    return touched.length === 1 ? touched[0].pid : jobs[Number(t.slice(1)) - 1]?.pid;
  }).filter((pid) => pid !== undefined);
}

export default function ProcessesView({ step, before, after }) {
  if (!Array.isArray(after?.scene)) return <Quiet>The running programs will show here.</Quiet>;
  const is = after.scene;
  const compare = Array.isArray(before?.scene);
  const was = arr(before?.scene);
  const old = new Map(was.map((p) => [p.pid, p]));
  const gone = was.filter((p) => !is.some((q) => q.pid === p.pid)).map((p) => ({ ...p, gone: true }));
  const all = [...is, ...gone].sort((a, b) => a.pid - b.pid);
  if (!all.length) return <Quiet>No programs are running.</Quiet>;

  const signal = signalOf(step);
  const targets = new Set(signal ? targetsOf(signal, was, is) : []);
  const pids = new Set(all.map((p) => p.pid));
  const roots = all.filter((p) => !pids.has(p.ppid));
  const yours = roots.find((p) => /^-?bash$/.test(p.run));
  let marks = 0;
  const now = () => (marks++ ? 'here' : 'change');

  const label = <span className="block text-sm font-bold text-now-ink">{signal?.text}</span>;

  // a function, not a component: the marks are counted in reading order
  const node = (p) => {
    const fresh = compare && !old.has(p.pid);
    const changed = !p.gone && old.has(p.pid) && old.get(p.pid).state !== p.state;
    const aimed = targets.has(p.pid);
    const mark = p.gone || fresh || changed || aimed;
    const word = p.gone ? 'gone' : fresh ? 'new' : changed ? 'changed' : '';
    const kids = all.filter((q) => q.ppid === p.pid && q.pid !== p.pid);
    return (
      <li key={p.pid} className="min-w-0">
        <div
          data-now={mark ? now() : undefined}
          className={`min-w-0 rounded-xl border-2 px-2 py-1 ${p.gone ? 'border-dashed border-now bg-now-soft' : mark ? 'border-now bg-now-soft' : 'border-stroke'}`}
        >
          {aimed && label}
          <div className="flex min-w-0 items-baseline gap-x-2">
            <span className="flex-none font-mono text-sm text-muted"><span className="sr-only">process </span>{p.pid}</span>
            <code className={`min-w-0 flex-1 truncate font-mono font-bold text-ink ${p.gone ? 'line-through' : ''}`} title={p.run}>{p.run}</code>
            {word && <span className="flex-none text-sm font-bold text-now-ink">{word}</span>}
          </div>
          <div className="flex flex-wrap gap-x-3 text-sm text-muted">
            {!p.gone && <span className={p.state === 'T' || p.state === 'Z' ? 'font-bold text-ink' : ''}>{STATES[p.state] ?? `state ${p.state}`}</span>}
            {p.user && p.user !== 'asha' && <span>user {p.user}</span>}
            {p === yours && <span>your shell</span>}
          </div>
        </div>
        {kids.length > 0 && <ul className="m-0 ml-3 list-none space-y-1.5 border-l-4 border-stroke-dim pl-3 pt-1.5">{kids.map(node)}</ul>}
      </li>
    );
  };

  return (
    <div className="min-w-0 space-y-2">
      {signal && !targets.size && <p data-now={now()} className="m-0 rounded-xl border-2 border-now bg-now-soft px-2 py-1">{label}</p>}
      <ul className="m-0 list-none space-y-1.5 p-0" aria-label="Running programs as a family tree">{roots.map(node)}</ul>
    </div>
  );
}
