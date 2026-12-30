import { Fragment } from 'react';

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// The searched words (mark: lower-case strings) inside a plain piece of text.
function marked(text, mark) {
  if (!mark?.length) return text;
  return text.split(new RegExp(`(${mark.map(escape).join('|')})`, 'gi')).map((p, i) => (i % 2 ? <mark key={i} className="rounded-sm bg-medium/30 text-inherit">{p}</mark> : p));
}

// Subset: paragraphs (blank-line separated), `code`, **bold**, "- " bullets, "1. " numbered lists.
function inline(text, mark) {
  const parts = String(text).split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => {
    if (p.length > 2 && p.startsWith('`') && p.endsWith('`')) {
      return (
        <code key={i} className={`${p.length <= 26 ? 'whitespace-nowrap ' : ''}rounded-md border border-line bg-ghost px-1.5 py-0.5 font-mono text-[0.9em] text-now-ink wrap-break-word`}>
          {marked(p.slice(1, -1), mark)}
        </code>
      );
    }
    if (p.length > 4 && p.startsWith('**') && p.endsWith('**')) {
      return <strong key={i} className="font-bold text-ink">{inline(p.slice(2, -2), mark)}</strong>;
    }
    return <Fragment key={i}>{marked(p, mark)}</Fragment>;
  });
}

/** One line of text with `code` and **bold**, no paragraph around it. `mark`: words to highlight (a search). */
export function InlineText({ text, mark = null }) {
  return <>{inline(text, mark)}</>;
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
        if (lines.every((l) => /^\d+\. /.test(l))) {
          return (
            <ol key={i} start={parseInt(block, 10)} className="list-decimal space-y-1 pl-6 marker:text-muted">
              {lines.map((l, j) => <li key={j}>{inline(l.replace(/^\d+\. /, ''))}</li>)}
            </ol>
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
