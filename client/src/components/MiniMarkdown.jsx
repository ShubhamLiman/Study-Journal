import { Fragment } from 'react';

// Subset: paragraphs (blank-line separated), `code`, **bold**, "- " bullets.
function inline(text) {
  const parts = String(text).split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => {
    if (p.length > 2 && p.startsWith('`') && p.endsWith('`')) {
      return (
        <code key={i} className={`${p.length <= 26 ? 'whitespace-nowrap ' : ''}rounded-md border border-line bg-ghost px-1.5 py-0.5 font-mono text-[0.9em] text-now-ink wrap-break-word`}>
          {p.slice(1, -1)}
        </code>
      );
    }
    if (p.length > 4 && p.startsWith('**') && p.endsWith('**')) {
      return <strong key={i} className="font-bold text-ink">{inline(p.slice(2, -2))}</strong>;
    }
    return <Fragment key={i}>{p}</Fragment>;
  });
}

/** One line of text with `code` and **bold**, no paragraph around it. */
export function InlineText({ text }) {
  return <>{inline(text)}</>;
}

export default function MiniMarkdown({ text, className = '' }) {
  if (!text) return null;
  const blocks = String(text).replace(/\r\n/g, '\n').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className={`space-y-3 leading-relaxed text-ink ${className}`}>
      {blocks.map((block, i) => {
        const lines = block.split('\n');
        if (lines.every((l) => /^\s*- /.test(l))) {
          return (
            <ul key={i} className="list-disc space-y-1 pl-5 marker:text-dim">
              {lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*- /, ''))}</li>)}
            </ul>
          );
        }
        // mixed: paragraph lines followed by bullets
        const out = [];
        let para = [];
        let bullets = [];
        const flushPara = () => { if (para.length) { out.push(<p key={`p${out.length}`}>{inline(para.join(' '))}</p>); para = []; } };
        const flushBul = () => {
          if (bullets.length) {
            out.push(
              <ul key={`u${out.length}`} className="list-disc space-y-1 pl-5 marker:text-dim">
                {bullets.map((b, j) => <li key={j}>{inline(b)}</li>)}
              </ul>,
            );
            bullets = [];
          }
        };
        for (const l of lines) {
          if (/^\s*- /.test(l)) { flushPara(); bullets.push(l.replace(/^\s*- /, '')); }
          else { flushBul(); para.push(l.trim()); }
        }
        flushPara(); flushBul();
        return <Fragment key={i}>{out}</Fragment>;
      })}
    </div>
  );
}
