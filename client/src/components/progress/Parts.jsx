import { Fragment } from 'react';

// Whole class names, so Tailwind can see them.
export const LANG_TEXT = { go: 'text-go', rust: 'text-rust', eng: 'text-eng', dsa: 'text-dsa', git: 'text-git' };
export const LANG_BORDER = { go: 'border-l-go', rust: 'border-l-rust', eng: 'border-l-eng', dsa: 'border-l-dsa', git: 'border-l-git' };
export const LANG_BG = { go: 'bg-go', rust: 'bg-rust', eng: 'bg-eng', dsa: 'bg-dsa', git: 'bg-git' };
export const langText = (l) => LANG_TEXT[l] || 'text-eng';
export const langBorder = (l) => LANG_BORDER[l] || 'border-l-eng';

const TONE = {
  good: 'border-true/50 bg-true/15 text-true',
  mid: 'border-now/50 bg-now-soft text-now-ink',
  bad: 'border-false/50 bg-false/15 text-false',
  muted: 'border-line bg-ghost text-dim',
};

/** A small status pill. tone: good | mid | bad | muted */
export function Pill({ tone = 'muted', children }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-sm font-bold ${TONE[tone] || TONE.muted}`}>
      {children}
    </span>
  );
}

/** A quiet chip for a short label. */
export function Chip({ children }) {
  return <span className="rounded-lg border border-line bg-ghost px-2.5 py-1 text-sm text-ink wrap-anywhere">{children}</span>;
}

const decode = (s) => s
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

export const codeChip = 'rounded-md border border-line bg-ghost px-1.5 py-0.5 font-mono text-[0.9em] text-now-ink wrap-anywhere';

/**
 * The tutor's step strings contain <code>…</code>. Only that tag becomes a code chip; the entities
 * &lt; &gt; &amp; &quot; &#39; are decoded; any other tag stays as plain text. No HTML is ever injected.
 */
export function RichText({ text }) {
  const parts = String(text ?? '').split(/(<code>[\s\S]*?<\/code>)/g);
  return (
    <>
      {parts.map((p, i) => {
        const m = /^<code>([\s\S]*?)<\/code>$/.exec(p);
        if (m) {
          const code = decode(m[1]);
          // a short chip stays on one line, as in MiniMarkdown
          return <code key={i} className={`${code.length <= 26 ? "whitespace-nowrap " : ""}${codeChip}`}>{code}</code>;
        }
        return <Fragment key={i}>{decode(p)}</Fragment>;
      })}
    </>
  );
}

/** A small card heading line used inside panels. */
export function Sub({ children }) {
  return <h4 className="mb-2 text-sm font-bold text-muted">{children}</h4>;
}
