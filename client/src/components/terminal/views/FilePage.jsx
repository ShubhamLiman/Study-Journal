import { FileText } from 'lucide-react';
import { newLines } from '../../../testRun.js';

/** A file as a small page; lines that were not there before are marked. */
export default function FilePage({ path, text, before }) {
  const clean = String(text).replace(/\n$/, '');
  const fresh = before === text ? new Set()
    : before === undefined ? new Set(clean.split('\n').map((_, i) => i + 1))
      : newLines(String(before).replace(/\n$/, ''), clean);
  return (
    <figure className="panel m-0 min-w-0 overflow-hidden">
      <figcaption className="flex items-center gap-1.5 border-b border-line bg-ghost px-3 py-1 font-mono text-sm font-bold text-ink">
        <FileText size={16} aria-hidden /> {path}
      </figcaption>
      <div className="relative overflow-x-auto py-1 font-mono text-sm text-ink" tabIndex={0} role="group" aria-label={`Content of ${path}`}>
        {clean === '' ? <p className="px-3 text-muted">(empty file)</p> : clean.split('\n').map((line, i) => (
          <div key={i} className={`flex w-max min-w-full pr-3 ${fresh.has(i + 1) ? 'bg-now-soft' : ''}`}>
            <span className="w-6 flex-none select-none text-center font-bold text-pattern">
              {fresh.has(i + 1) && <><span aria-hidden>+</span><span className="sr-only">new line </span></>}
            </span>
            <span className="min-h-6 whitespace-pre">{line}</span>
          </div>
        ))}
      </div>
    </figure>
  );
}
