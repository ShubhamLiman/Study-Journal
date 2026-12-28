import { ArrowDown, ArrowRight, Ban, Keyboard, MessageSquareText, Search, Settings } from 'lucide-react';

const SIGNS = new Set(['|', '>', '>>', '<', '&&', '||', ';']);
const STARTS_COMMAND = new Set(['|', '&&', '||', ';']);
const BUILT_IN = new Set(['cd', 'exit', 'history', 'export', 'alias', 'source']);

/** The words of a command; a quoted part stays one word. */
function words(run) {
  const list = String(run ?? '').match(/(?:\|\||&&|>>|[|<>;]|(?:[^\s"'|<>;&]|&(?!&)|"[^"]*"|'[^']*')+)/g) ?? [];
  let command = true;
  return list.map((text) => {
    if (SIGNS.has(text)) {
      command = STARTS_COMMAND.has(text);
      return { text, kind: 'sign' };
    }
    const kind = command ? 'command' : text.startsWith('-') ? 'option' : 'argument';
    command = false;
    return { text, kind };
  });
}

function Station({ icon: Icon, title, children, bad = false }) {
  return (
    <li className={`min-w-0 flex-1 rounded-xl border-2 p-3 ${bad ? 'border-dashed border-false' : 'border-stroke'}`}>
      <h4 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-muted">
        <Icon size={17} className="flex-none" aria-hidden /> {title}
      </h4>
      {children}
    </li>
  );
}

const Arrow = () => (
  <li className="flex flex-none items-center justify-center text-dim" aria-hidden>
    <ArrowDown size={20} className="@3xl:hidden" />
    <ArrowRight size={20} className="hidden @3xl:block" />
  </li>
);

/** The way of one command: you type it, the shell reads it, the program runs, the answer comes back. */
export default function CommandWay({ step }) {
  const list = words(step?.run);
  const programs = list.filter((w) => w.kind === 'command').map((w) => w.text);
  const name = programs[0] ?? '';
  const missing = step?.exit === 127;
  const builtIn = BUILT_IN.has(name);
  const out = String(step?.out ?? '');
  const failed = Boolean(step?.exit);

  return (
    <div className="@container min-w-0">
      <ol aria-label="The way of this command" className="flex flex-col gap-1 @3xl:flex-row @3xl:items-stretch">
        <Station icon={Keyboard} title="You type">
          <ul className="flex flex-wrap gap-2">
            {list.map((w, i) => (
              <li key={i} className="flex flex-col items-center">
                <code className="rounded-md border-b-2 border-now bg-ghost px-1.5 font-mono text-[15px] font-bold text-ink wrap-anywhere">{w.text}</code>
                <span className="text-sm text-muted">{w.kind}</span>
              </li>
            ))}
          </ul>
        </Station>
        <Arrow />
        <Station icon={Search} title="The shell reads it">
          <p className="text-ink">
            {builtIn
              ? <>It knows <code className="font-mono font-bold">{name}</code> itself.</>
              : <>It looks for a program called <code className="font-mono font-bold wrap-anywhere">{name}</code>.</>}
          </p>
        </Station>
        <Arrow />
        <Station icon={missing ? Ban : Settings} title="The program runs" bad={missing}>
          {missing
            ? <p className="font-bold text-false">× {name}: not found</p>
            : <p className="font-mono font-bold text-ink wrap-anywhere">{programs.join(', then ')}</p>}
        </Station>
        <Arrow />
        <Station icon={MessageSquareText} title="The answer">
          {out
            ? <pre className={`m-0 max-h-40 overflow-auto font-mono text-sm ${failed ? 'text-false' : 'text-ink'}`} tabIndex={0}>{out}</pre>
            : <p className="text-ink">{failed ? 'Nothing.' : 'Nothing, and that is fine.'}</p>}
          {failed && <p className="mt-1 text-sm font-bold text-false">exit code {step.exit}</p>}
        </Station>
      </ol>
    </div>
  );
}
