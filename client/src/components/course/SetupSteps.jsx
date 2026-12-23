import MiniMarkdown from '../MiniMarkdown.jsx';
import { CodeBox, Commands, Files, ExternalButton, arr } from './Parts.jsx';

/** A lesson at the computer: numbered steps to follow one after the other. */
export default function SetupSteps({ steps }) {
  return (
    <ol className="space-y-8">
      {arr(steps).map((s, i) => (
        <li key={i} className="flex gap-3 sm:gap-5">
          <span className="hand grid h-10 w-10 flex-none place-items-center font-hand text-xl font-bold text-now sm:h-14 sm:w-14 sm:text-2xl" aria-hidden>{i + 1}</span>
          <div className="min-w-0 max-w-3xl flex-1 space-y-3">
            <h3 className="pt-1 text-xl font-bold text-ink">{s.title}</h3>
            <MiniMarkdown text={s.text} className="max-w-[65ch] text-lg" />
            {s.link && <ExternalButton href={s.link.url}>{s.link.text}</ExternalButton>}
            {s.file && <Files files={{ [s.file]: s.code }} copy />}
            {s.commands && <Commands commands={s.commands} />}
            {s.code && !s.file && <CodeBox code={s.code} copy />}
            <MiniMarkdown text={s.after} className="max-w-[65ch]" />
          </div>
        </li>
      ))}
    </ol>
  );
}
