import MiniMarkdown from '../MiniMarkdown.jsx';
import { fmtDate } from '../PageParts.jsx';
import { CodeBox, Commands, OutputBox, arr } from './Parts.jsx';

// The line where the two programs differ first. In the fixed one it is only marked if it was changed, not deleted.
function changedLine(code, fixed) {
  const [a, b] = [code, fixed].map((s) => String(s ?? '').split('\n'));
  const i = a.findIndex((line, j) => line !== b[j]);
  return i < 0 || !fixed ? [null, null] : [i + 1, a.length === b.length ? i + 1 : null];
}

function Mistake({ m }) {
  const error = m.shows?.kind === 'error';
  const [wrongLine, fixedLine] = changedLine(m.code, m.fixed);
  return (
    <article className="panel space-y-4 p-5">
      <div>
        <h3 className="text-xl font-bold text-ink">{m.title}</h3>
        <MiniMarkdown text={m.about} className="mt-1 max-w-[65ch]" />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
        <div className="min-w-0 space-y-2">
          {m.commands ? <Commands commands={m.commands} /> : (
            <>
              <CodeBox code={m.code} label="Program with the mistake" markLine={wrongLine} />
              {m.shows && <OutputBox title={error ? 'Go says' : 'It prints'} text={m.shows.text} tone={error ? 'text-false' : 'text-ink'} />}
            </>
          )}
        </div>
        <div className="min-w-0 space-y-2">
          <h4 className="text-base font-bold text-ink">How to fix it</h4>
          <MiniMarkdown text={m.fix} />
          {m.fixed && <CodeBox code={m.fixed} label="Fixed program" markLine={fixedLine} />}
        </div>
      </div>
      {m.metOn && <p className="text-sm text-muted">The author of this journal made this mistake too, on {fmtDate(m.metOn)}.</p>}
    </article>
  );
}

export default function Mistakes({ mistakes }) {
  return <div className="space-y-6">{arr(mistakes).map((m, i) => <Mistake key={i} m={m} />)}</div>;
}
