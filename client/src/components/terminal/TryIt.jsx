import { useEffect, useId, useRef, useState } from 'react';
import { Check, Circle, RotateCcw } from 'lucide-react';
import { InlineText } from '../MiniMarkdown.jsx';
import { keepInBox } from '../../follow.js';
import { PRIMARY, SECONDARY, arr } from '../course/Parts.jsx';
import FolderTree from './FolderTree.jsx';
import { HOME, absolutePath, diffTree, parentOf, promptPath, relativePath } from './tree.js';

const rowsOf = (tree) => diffTree({ tree }, { tree }, '');

/** The tree in a box of its own height, which keeps the pin in view. */
function TreeBox({ follow, ...props }) {
  const ref = useRef(null);
  useEffect(() => {
    const box = ref.current;
    if (box && follow !== undefined) keepInBox(box, [...box.querySelectorAll('[data-now]')].slice(0, 1));
  }, [follow]);
  return (
    <div ref={ref} className="panel max-h-[26rem] min-w-0 overflow-y-auto p-1">
      <FolderTree {...props} />
    </div>
  );
}

const Intro = ({ text }) => (text ? <p className="max-w-[65ch] text-ink"><InlineText text={text} /></p> : null);

/* ---------- walk: a small pretend terminal ---------- */

const HOME_PARTS = HOME.split('/').filter(Boolean);
const ABOVE = 'That is above your home folder. This practice stays inside home.';

const tokens = (line) => (line.match(/(?:[^\s"']+|"[^"]*"?|'[^']*'?)+/g) ?? [])
  .map((raw) => ({ raw, text: raw.replace(/"([^"]*)"?|'([^']*)'?/g, (_, a, b) => a ?? b) }));

/** Follows a path from cwd, one name at a time, as the system does. */
function resolve(cwd, { raw, text }, sizes) {
  let rest = text;
  let at = [...HOME_PARTS, ...cwd.split('/').filter(Boolean)];
  if (raw === '~' || raw.startsWith('~/')) {
    at = [...HOME_PARTS];
    rest = text.slice(1);
  } else if (text.startsWith('/')) at = [];
  let folder = true;
  for (const name of rest.split('/')) {
    if (!name) continue;
    if (!folder) return { error: 'Not a directory' };
    if (name === '.') continue;
    if (name === '..') { at = at.slice(0, -1); continue; }
    at = [...at, name];
    if (!HOME_PARTS.every((p, i) => at[i] === undefined || at[i] === p)) return { error: 'No such file or directory' };
    if (at.length > HOME_PARTS.length) {
      const path = at.slice(HOME_PARTS.length).join('/');
      if (!sizes.has(path)) return { error: 'No such file or directory' };
      folder = sizes.get(path) === null;
    }
  }
  if (!folder && text.endsWith('/')) return { error: 'Not a directory' };
  if (at.length < HOME_PARTS.length) return { above: true };
  return { path: at.slice(HOME_PARTS.length).join('/'), folder };
}

const quoted = (name) => (/\s/.test(name) ? `'${name}'` : name);

function runLine(line, cwd, prev, tree) {
  const sizes = new Map(tree);
  const [cmd, ...args] = tokens(line);
  const say = (...out) => ({ out });
  if (cmd.text === 'pwd') return say(absolutePath(cwd));

  if (cmd.text === 'cd') {
    if (args.length > 1) return say('bash: cd: too many arguments');
    const arg = args[0] ?? { raw: '~', text: '~' };
    if (arg.text === '-') {
      if (prev === null) return say('bash: cd: OLDPWD not set');
      return { out: [absolutePath(prev)], move: prev };
    }
    const to = resolve(cwd, arg, sizes);
    if (to.above) return { friendly: ABOVE };
    if (to.error) return say(`bash: cd: ${arg.text}: ${to.error}`);
    if (!to.folder) return say(`bash: cd: ${arg.text}: Not a directory`);
    return { out: [], move: to.path };
  }

  if (cmd.text === 'ls') {
    const flags = args.filter((a) => a.text.startsWith('-') && a.text.length > 1);
    if (flags.some((f) => !/^-(a|-all)$/.test(f.text))) return { friendly: 'This small terminal only knows ls and ls -a.' };
    const all = flags.length > 0;
    const names = args.filter((a) => !flags.includes(a));
    const targets = names.length ? names : [{ raw: '.', text: '.' }];
    const out = [];
    let friendly;
    targets.forEach((target) => {
      const to = resolve(cwd, target, sizes);
      if (to.above) { friendly = ABOVE; return; }
      if (to.error) { out.push(`ls: cannot access '${target.text}': ${to.error}`); return; }
      if (!to.folder) { out.push(target.text); return; }
      const inside = tree.map(([p]) => p).filter((p) => parentOf(p) === to.path)
        .map((p) => p.slice(p.lastIndexOf('/') + 1))
        .filter((n) => all || !n.startsWith('.'))
        .sort((a, b) => a.replace(/^\./, '').localeCompare(b.replace(/^\./, '')));
      if (targets.length > 1) out.push(`${target.text}:`);
      const list = [...(all ? ['.', '..'] : []), ...inside].map(quoted).join('  ');
      if (list) out.push(list);
    });
    return { out, friendly };
  }

  return { out: [`bash: ${cmd.text}: command not found`], friendly: 'This small terminal knows cd, ls and pwd.' };
}

function Walk({ tryit }) {
  const tree = arr(tryit.tree);
  const goals = arr(tryit.goals);
  const start = { cwd: tryit.cwd ?? '', prev: null, done: 0, log: [] };
  const [state, setState] = useState(start);
  const [line, setLine] = useState('');
  const logRef = useRef(null);
  const inputRef = useRef(null);
  const id = useId();
  const { cwd, prev, done, log } = state;

  useEffect(() => {
    const box = logRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [log]);

  const submit = (e) => {
    e.preventDefault();
    const text = line.trim();
    if (!text) return;
    const res = runLine(text, cwd, prev, tree);
    const moved = res.move !== undefined;
    const next = moved ? res.move : cwd;
    setState({
      cwd: next,
      prev: moved ? cwd : prev,
      done: done < goals.length && goals[done].at === next ? done + 1 : done,
      log: [...log, { at: cwd, run: text, out: res.out ?? [], friendly: res.friendly }],
    });
    setLine('');
  };

  return (
    <div className="space-y-3">
      <Intro text={tryit.text} />
      <ol className="space-y-1" aria-label="Goals">
        {goals.map((g, i) => (
          <li key={i} className={`flex items-start gap-2 rounded-lg px-2 py-1 ${i === done ? 'bg-now-soft text-now-ink' : 'text-ink'}`}>
            {i < done
              ? <Check size={20} strokeWidth={3} className="mt-0.5 flex-none text-true" aria-hidden />
              : <Circle size={20} className="mt-0.5 flex-none text-dim" aria-hidden />}
            <span className="min-w-0">
              <InlineText text={g.text} />{' '}
              <span className={`text-sm font-bold ${i < done ? 'text-true' : ''}`}>{i < done ? 'Done' : i === done ? 'Now' : <span className="font-normal text-muted">Later</span>}</span>
            </span>
          </li>
        ))}
      </ol>
      <p aria-live="polite" className="min-h-6 font-bold text-true">{goals.length > 0 && done === goals.length && 'You reached every goal. Well done.'}</p>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="min-w-0 overflow-hidden rounded-xl border-2 border-frame bg-ghost">
          <div ref={logRef} role="log" aria-label="Commands and answers" tabIndex={0} className="h-64 overflow-auto px-3 py-2 font-mono text-sm">
            {!log.length && <p className="font-sans text-muted">Type a command below and press Enter.</p>}
            {log.map((entry, i) => (
              <div key={i} className="pb-1">
                <div className="whitespace-pre-wrap wrap-anywhere"><span className="text-muted">{promptPath(entry.at)} $ </span><span className="font-bold text-ink">{entry.run}</span></div>
                {entry.out.map((o, k) => <div key={k} className="whitespace-pre-wrap text-ink wrap-anywhere">{o}</div>)}
                {entry.friendly && <div className="font-sans text-now-ink">Tip: {entry.friendly}</div>}
              </div>
            ))}
          </div>
          <form onSubmit={submit} className="flex flex-wrap items-center gap-2 border-t border-line bg-board px-3 py-2">
            <label htmlFor={id} className="max-w-full font-mono text-sm text-muted wrap-anywhere">{promptPath(cwd)} $<span className="sr-only"> your command</span></label>
            <input
              id={id}
              ref={inputRef}
              value={line}
              onChange={(e) => setLine(e.target.value)}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              className="min-h-11 min-w-32 flex-1 rounded-lg border-2 border-stroke bg-board px-2 font-mono text-ink"
            />
            <button type="submit" className={PRIMARY}>Run</button>
          </form>
        </div>
        <TreeBox follow={cwd} rows={rowsOf(tree)} cwd={cwd} />
      </div>
      <button type="button" className={SECONDARY} onClick={() => { setState(start); setLine(''); inputRef.current?.focus(); }}>
        <RotateCcw size={17} aria-hidden /> Start again
      </button>
    </div>
  );
}

/* ---------- paths: from one folder to anything ---------- */

/** The folders on the way from one place to another, both ends included. */
function route(from, to) {
  const a = from.split('/').filter(Boolean);
  const b = to.split('/').filter(Boolean);
  let same = 0;
  while (same < a.length && same < b.length && a[same] === b[same]) same++;
  const out = new Set();
  for (let i = same; i <= a.length; i++) out.add(a.slice(0, i).join('/'));
  for (let i = same; i <= b.length; i++) out.add(b.slice(0, i).join('/'));
  return out;
}

function Paths({ tryit }) {
  const tree = arr(tryit.tree);
  const sizes = new Map(tree);
  const [from, setFrom] = useState(tryit.cwd ?? '');
  const [to, setTo] = useState(() => tree.find(([, size]) => size !== null)?.[0] ?? '');
  const [setting, setSetting] = useState('to');
  const [warning, setWarning] = useState('');

  const pick = (path) => {
    setWarning('');
    if (setting === 'to') setTo(path);
    else if (path && sizes.get(path) !== null) setWarning('That is a file. You can only stand in a folder.');
    else setFrom(path);
  };
  const rows = rowsOf(tree).map((r) => (r.path === to ? { ...r, tag: 'go here' } : r));
  const choice = (key, title, path) => (
    <button
      type="button"
      aria-pressed={setting === key}
      onClick={() => { setSetting(key); setWarning(''); }}
      className={`min-h-11 min-w-0 flex-1 rounded-xl border-2 px-3 py-1 text-left ${setting === key ? 'border-now bg-now-soft text-now-ink' : 'border-line bg-board text-ink hover:bg-ghost'}`}
    >
      <span className="block text-sm font-bold">{setting === key ? '● ' : '○ '}{title}</span>
      <span className="block font-mono text-sm wrap-anywhere">{promptPath(path)}</span>
    </button>
  );

  return (
    <div className="space-y-3">
      <Intro text={tryit.text} />
      <p className="text-sm text-muted">Choose what to set, then click a row in the tree.</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="What a click sets">
        {choice('from', 'Stand here', from)}
        {choice('to', 'Go there', to)}
      </div>
      <p aria-live="polite" className="min-h-6 text-sm font-bold text-false">{warning && `× ${warning}`}</p>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <TreeBox rows={rows} cwd={from} highlight={route(from, to)} root={{ tag: to === '' ? 'go here' : undefined }} onPick={pick} />
        <dl className="min-w-0 space-y-3" aria-live="polite">
          <div className="panel p-3">
            <dt className="text-sm font-bold text-muted">Absolute path: starts at the top, works from anywhere</dt>
            <dd className="m-0 font-mono text-lg font-bold text-ink wrap-anywhere">{absolutePath(to)}</dd>
          </div>
          <div className="panel p-3">
            <dt className="text-sm font-bold text-muted">Relative path: starts where you stand</dt>
            <dd className="m-0 font-mono text-lg font-bold text-ink wrap-anywhere">{relativePath(from, to)}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

/* ---------- danger: what would a command delete ---------- */

function Danger({ tryit }) {
  const tree = arr(tryit.tree);
  const options = arr(tryit.options);
  const [picked, setPicked] = useState(null);
  const name = useId();
  const option = picked === null ? null : options[picked];

  const gone = arr(option?.gone);
  const danger = new Set(['', ...tree.map(([p]) => p)].filter((p) => gone.some((g) => g === '' || p === g || p.startsWith(`${g}/`))));

  return (
    <div className="space-y-3">
      <Intro text={tryit.text} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3">
          <fieldset className="min-w-0 space-y-2 border-0 p-0">
            <legend className="mb-2 text-sm font-bold text-muted">Commands to pick from</legend>
            {options.map((o, i) => (
              <label key={i} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border-2 px-3 py-1 ${picked === i ? 'border-now bg-now-soft' : 'border-line hover:bg-ghost'}`}>
                <input type="radio" name={name} checked={picked === i} onChange={() => setPicked(i)} className="h-5 w-5 flex-none accent-now" />
                <code className="min-w-0 font-mono font-bold text-ink wrap-anywhere">{o.run}</code>
              </label>
            ))}
          </fieldset>
          <div aria-live="polite">
            {option && (
              <div className="panel p-3">
                <p className={`font-bold ${danger.size ? 'text-false' : 'text-true'}`}>
                  {danger.size ? `× ${danger.size} ${danger.size === 1 ? 'thing' : 'things'} would be deleted.` : '✓ Nothing would be deleted.'}
                </p>
                {option.note && <p className="mt-1 text-ink"><InlineText text={option.note} /></p>}
              </div>
            )}
          </div>
        </div>
        <TreeBox follow={picked ?? undefined} rows={rowsOf(tree)} cwd={tryit.cwd ?? ''} danger={danger} />
      </div>
    </div>
  );
}

const KINDS = { walk: Walk, paths: Paths, danger: Danger };

export default function TryIt({ tryit }) {
  const Kind = KINDS[tryit?.kind];
  return Kind ? <Kind key={tryit.text} tryit={tryit} /> : null;
}
