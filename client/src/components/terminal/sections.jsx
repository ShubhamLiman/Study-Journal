// The sections of a lesson and of a project in the course "Learn Linux".
import { Laptop, Server } from 'lucide-react';
import MiniMarkdown, { InlineText } from '../MiniMarkdown.jsx';
import CopyButton from '../CopyButton.jsx';
import { Changes, Hints, Quiz } from '../course/Exercises.jsx';
import Mistakes from '../course/Mistakes.jsx';
import SetupSteps from '../course/SetupSteps.jsx';
import { Commands, QUIET, Reveal, arr } from '../course/Parts.jsx';
import Apart from './Apart.jsx';
import FolderTree from './FolderTree.jsx';
import TerminalPlayer from './TerminalPlayer.jsx';
import TryIt from './TryIt.jsx';
import { diffTree } from './tree.js';

/** Several lines to paste into the terminal at once. */
function PasteBox({ title, text }) {
  return (
    <div className="min-w-0 rounded-xl border-2 border-frame bg-ghost px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h3 className="text-base font-bold text-ink">{title}</h3>
        <CopyButton text={`${text}\n`} className="min-h-11 flex-none" />
      </div>
      <pre className="m-0 overflow-x-auto py-1 font-mono text-sm text-ink" tabIndex={0}>{text}</pre>
    </div>
  );
}

function Prepare({ text, server, machines }) {
  if (!text) return null;
  return (
    <div className="space-y-3">
      {server && <PasteBox title="First, on the server" text={server} />}
      <PasteBox title={server ? 'Then, on your own computer' : 'First make the practice files'} text={text} />
      {machines && /\bsudo\b/.test(`${text}${server}`) && <p className="max-w-[65ch] font-bold text-ink">Type <code className="font-mono">sudo true</code> and your password before you paste. Otherwise the question for the password swallows the next lines.</p>}
      <p className="max-w-[65ch] text-muted">
        Copy all lines, paste them into your terminal and press Enter. In Git Bash you paste with <kbd className="kbd">Shift</kbd> <kbd className="kbd">Insert</kbd>, on a Mac with <kbd className="kbd">Cmd</kbd> <kbd className="kbd">V</kbd>. You do not have to understand them yet. If a practice file is missing later, paste them again.
      </p>
    </div>
  );
}

/** The computers of a project, when it needs more than one. */
function Machines({ names }) {
  return (
    <ul className="m-0 list-none space-y-2 p-0">
      {arr(names).map((n) => (
        <li key={n} className="panel flex items-center gap-3 p-3 text-ink">
          {n === 'server' ? <Server size={20} aria-hidden /> : <Laptop size={20} aria-hidden />}
          <span><strong className="font-mono">{n}</strong> {n === 'server' ? 'a Linux that you can log in to' : 'your own computer, with your program on it'}</span>
        </li>
      ))}
    </ul>
  );
}

function Task({ task }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-10 gap-y-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-4">
        <MiniMarkdown text={task.text} className="max-w-[65ch] text-lg" />
        {task.before && <PasteBox title="Start like this" text={task.before} />}
      </div>
      <div className="min-w-0 space-y-2 lg:row-span-2">
        <h3 className="text-base font-bold text-ink">Did it work?</h3>
        {task.check && <p className="text-ink"><InlineText text={task.check} /></p>}
        {task.proof && <><p className="text-ink">Type this at the end. The answer should be the same.</p><Commands commands={[task.proof]} prompt="$" /></>}
      </div>
      <Hints hints={task.hints}><Commands commands={task.commands} prompt="$" /></Hints>
    </div>
  );
}

/** All commands of a stage on one page. */
export function CommandCard({ card }) {
  return (
    <dl className="grid grid-cols-[minmax(0,1fr)] gap-x-10 lg:grid-cols-2">
      {arr(card).map((c) => (
        <div key={c.run} className="flex flex-wrap items-baseline gap-x-4 border-b border-line py-2">
          <dt className="w-48 flex-none font-mono font-bold text-ink">{c.run}</dt>
          <dd className="m-0 min-w-0 flex-1 basis-40 text-muted"><InlineText text={c.does} /></dd>
        </div>
      ))}
    </dl>
  );
}

export function terminalSections(l) {
  return [
    {
      id: 'idea', label: 'Idea', title: 'The idea',
      body: (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
          <MiniMarkdown text={l.idea} className="max-w-[65ch] text-lg" />
          <div className="space-y-4">
            <div className="panel p-5">
              <h3 className="mb-2 text-base font-bold text-ink">Think of it like this</h3>
              <p className="text-ink"><InlineText text={l.picture} /></p>
            </div>
            <div className="panel p-5">
              <h3 className="mb-2 text-base font-bold text-ink">New words</h3>
              <dl className="space-y-3">
                {arr(l.words).map((w) => (
                  <div key={w.word}>
                    <dt className="font-mono font-bold text-ink">{w.word}</dt>
                    <dd className="m-0 text-muted"><InlineText text={w.meaning} /></dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      ),
    },
    { id: 'watch', label: 'Watch', title: 'Watch it run', body: <TerminalPlayer key={l.id} terminal={l.terminal} /> },
    { id: 'apart', label: 'Take apart', title: 'Take the command apart', body: <Apart items={l.apart} /> },
    // the pictures to play with start with the same folders as the player
    ...(l.tryit ? [{ id: 'try', label: 'Try', title: 'Try it here', body: <TryIt tryit={{ ...l.tryit, tree: l.terminal.begin.tree, files: l.terminal.begin.files }} /> }] : []),
    ...(l.setup ? [{ id: 'setup', label: 'Set up', title: 'Open your own terminal', body: <SetupSteps steps={l.setup} /> }] : []),
    {
      id: 'type', label: 'Type', title: 'Type it yourself',
      body: (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-10 lg:grid-cols-2">
          <div className="min-w-0 space-y-5">
            <Prepare text={l.prepare} server={l.prepareServer} machines={l.machines} />
            <p className="max-w-[65ch] text-lg text-ink">
              Now type the commands of the player into your own terminal, one after another. Your answers look a little different: your name is not <code className="font-mono">asha</code>, and {l.machines ? 'numbers, dates and sizes are yours' : 'you have files of your own'}.
            </p>
          </div>
          <div className="min-w-0">
            <h3 className="mb-3 text-xl font-bold text-ink">Now change it</h3>
            <Changes items={l.change} />
          </div>
        </div>
      ),
    },
    { id: 'mistakes', label: 'Mistakes', title: arr(l.mistakes).length === 1 ? 'A mistake to know' : 'Two mistakes to know', body: <Mistakes mistakes={l.mistakes} /> },
    { id: 'turn', label: 'Your turn', title: 'Your turn', body: <Task task={l.task} /> },
    { id: 'check', label: 'Check', title: 'Check yourself', body: <Quiz check={l.check} /> },
  ];
}

export function terminalProjectSections(l, titles, lessonHref, card) {
  const { begin } = l.terminal;
  return [
    {
      id: 'build', label: 'Start', title: 'What to do',
      body: (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-2">
          <div className="min-w-0 space-y-5">
            <MiniMarkdown text={l.brief} className="max-w-[65ch] text-lg" />
            <MiniMarkdown text={l.given} className="max-w-[65ch] text-lg" />
            <Prepare text={l.prepare} server={l.prepareServer} machines={l.machines} />
            <div>
              <h3 className="mb-2 text-base font-bold text-ink">You will use</h3>
              <ul className="flex flex-wrap gap-2">
                {arr(l.uses).map((id) => <li key={id}><a href={lessonHref(id)} className={QUIET}>{titles[id] || id}</a></li>)}
              </ul>
            </div>
          </div>
          <div className="min-w-0">
            <h3 className="mb-2 text-base font-bold text-ink">What you start with</h3>
            {!begin.tree ? <Machines names={l.machines} /> : <div className="panel max-h-[32rem] overflow-y-auto p-2" tabIndex={0} role="group" aria-label="What you start with">
              <FolderTree rows={diffTree(begin, begin)} cwd={null} />
            </div>}
          </div>
        </div>
      ),
    },
    {
      id: 'plan', label: 'Plan', title: 'One step at a time',
      body: (
        <div className="space-y-6">
          <ol className="max-w-3xl space-y-4">
            {arr(l.plan).map((p, i) => (
              <li key={i} className="flex gap-4">
                <span className="hand grid h-10 w-10 flex-none place-items-center font-hand text-lg font-bold text-now" aria-hidden>{i + 1}</span>
                <span className="min-w-0 pt-1.5 text-lg text-ink"><InlineText text={p} /></span>
              </li>
            ))}
          </ol>
          <Hints hints={l.hints} />
        </div>
      ),
    },
    {
      id: 'test', label: 'Test', title: 'Test it',
      body: (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <p className="text-lg text-ink">Type this at the end. The answer should be the same.</p>
            <Commands commands={[l.proof]} prompt="$" />
          </div>
          <Changes items={l.test} label="Show the answer" />
        </div>
      ),
    },
    {
      id: 'solution', label: 'Solution', title: 'A solution',
      body: (
        <div className="space-y-8">
          <Reveal label="Watch a solution"><TerminalPlayer key={l.id} terminal={l.terminal} /></Reveal>
          {l.extra && (
            <div className="panel max-w-3xl p-5">
              <h3 className="mb-2 text-base font-bold text-ink">Want more?</h3>
              <MiniMarkdown text={l.extra} />
            </div>
          )}
        </div>
      ),
    },
    { id: 'card', label: 'Command card', title: 'The commands of this stage', body: <CommandCard card={card} /> },
  ];
}
