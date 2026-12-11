import { useEffect, useState } from 'react';

export const THEME = 'github-dark-default';
let highlighterPromise = null;

// Created once, lazily; fine-grained imports keep the bundle to 4 grammars + 1 theme.
function getHighlighter() {
  if (!highlighterPromise) {
    highlighterPromise = Promise.all([
      import('shiki/core'),
      import('shiki/engine/javascript'),
    ]).then(([core, engine]) =>
      core.createHighlighterCore({
        themes: [import('shiki/themes/github-dark-default.mjs')],
        langs: [
          import('shiki/langs/go.mjs'),
          import('shiki/langs/rust.mjs'),
          import('shiki/langs/python.mjs'),
          import('shiki/langs/java.mjs'),
        ],
        engine: engine.createJavaScriptRegexEngine(),
      }),
    );
  }
  return highlighterPromise;
}

const plainLines = (code) => code.split('\n').map((t) => [{ content: t }]);

/** Returns an array of lines; each line is an array of { content, color? }. Plain text until shiki is ready. */
export function useTokens(code, lang) {
  const text = typeof code === 'string' ? code.replace(/\r\n/g, '\n').replace(/\n$/, '') : '';
  const [state, setState] = useState({ key: null, lines: null });
  const key = `${lang}\u0000${text}`;
  useEffect(() => {
    let cancelled = false;
    getHighlighter()
      .then((h) => {
        const { tokens } = h.codeToTokens(text, { lang, theme: THEME });
        if (!cancelled) setState({ key, lines: tokens });
      })
      .catch(() => { if (!cancelled) setState({ key, lines: plainLines(text) }); });
    return () => { cancelled = true; };
  }, [key, lang, text]);
  return state.key === key && state.lines ? state.lines : plainLines(text);
}

export const LANGS = [
  { id: 'go', label: 'Go' },
  { id: 'rust', label: 'Rust' },
  { id: 'python', label: 'Python' },
  { id: 'java', label: 'Java' },
];
