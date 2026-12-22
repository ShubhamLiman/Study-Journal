import MiniMarkdown from '../MiniMarkdown.jsx';
import { fmtDate } from '../PageParts.jsx';
import { CodeBox, Commands, OutputBox, arr } from './Parts.jsx';

// The lines to look at. With an error it is the line that Go names. Otherwise it is where the two programs differ
// first: marked in both if the line was changed, in the longer one only if it was added or deleted.
function markedLines({ code, fixed, shows }) {
  const [a, b] = [code, fixed].map((s) => String(s ?? '').split('\n'));
  const i = a.findIndex((line, j) => line !== b[j]);
  const named = shows?.kind === 'error' ? Number(shows.text.match(/\.go:(\d+):/)?.[1]) || null : null;
  if (i < 0 || !fixed) return [named, null];
  return [named ?? (a.length >= b.length ? i + 1 : null), a.length <= b.length ? i + 1 : null];
}

const SHOWS = { error: 'Go says', output: 'It prints', endless: 'It prints, and never stops' };

function Mistake({ m }) {
  const error = m.shows?.kind === 'error';
  const [wrongLine, fixedLine] = markedLines(m);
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
              {m.shows && <OutputBox title={SHOWS[m.shows.kind] ?? SHOWS.output} text={m.shows.text} tone={error ? 'text-false' : 'text-ink'} />}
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
