import { useTokens } from '../../highlight.js';

function Lines({ lines }) {
  return (
    <>
      {lines.map((tokens, i) => (
        <div key={i} className="whitespace-pre">
          {tokens.length === 0 || (tokens.length === 1 && tokens[0].content === '')
            ? ' '
            : tokens.map((t, j) => <span key={j} style={t.color ? { color: t.color } : undefined}>{t.content}</span>)}
        </div>
      ))}
    </>
  );
}

function Highlighted({ code, lang }) {
  return <Lines lines={useTokens(code, lang)} />;
}

const plain = (code) => String(code).replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n').map((t) => [{ content: t }]);

/** A code box that scrolls sideways inside itself. lang: 'go' | 'rust' | undefined (plain text). */
export default function NoteCode({ code, lang, caption }) {
  return (
    <figure className="min-w-0">
      {caption && <figcaption className="mb-1.5 text-sm text-muted">{caption}</figcaption>}
      <div
        tabIndex={0}
        role="region"
        aria-label={caption || (lang ? `${lang} code` : 'code')}
        className="max-w-full overflow-x-auto rounded-xl border border-line bg-ghost px-4 py-3 font-mono text-[15px] leading-6 text-ink"
      >
        <div className="min-w-max">
          {lang ? <Highlighted code={code} lang={lang} /> : <Lines lines={plain(code)} />}
        </div>
      </div>
    </figure>
  );
}

export const langFor = (g) => (g === 'rust' ? 'rust' : g === 'git' ? undefined : 'go');
