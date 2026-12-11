import { useEffect, useState } from 'react';
import { useTheme } from './theme.js';

// One shiki theme per site theme. Code backgrounds come from our own CSS, only token colours from shiki.
export const SHIKI_THEMES = { light: 'github-light-default', dark: 'github-dark-dimmed' };
let highlighterPromise = null;

// Created once, lazily; fine-grained imports keep the bundle to 4 grammars + 2 themes.
function getHighlighter() {
  if (!highlighterPromise) {
    highlighterPromise = Promise.all([
      import('shiki/core'),
      import('shiki/engine/javascript'),
    ]).then(([core, engine]) =>
      core.createHighlighterCore({
        themes: [
          import('shiki/themes/github-light-default.mjs'),
          import('shiki/themes/github-dark-dimmed.mjs'),
        ],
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

// Keep every token colour readable on the hardest code background of each theme (the "now" line):
// colours below MIN_CONTRAST are darkened (light theme) or lightened (dark theme) just enough.
const WORST_BG = { light: '#e4ecff', dark: '#262b38' };
const MIN_CONTRAST = 4.6;
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (rgb) => {
  const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const toHex = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const readableCache = new Map();
function readable(color, siteTheme) {
  if (typeof color !== 'string' || !/^#[0-9a-f]{6}/i.test(color)) return color;
  const key = `${siteTheme}${color}`;
  if (readableCache.has(key)) return readableCache.get(key);
  const bg = rgbOf(WORST_BG[siteTheme] || WORST_BG.light);
  const base = rgbOf(color);
  const target = siteTheme === 'dark' ? 255 : 0; // lighten on dark, darken on light
  let out = color;
  for (let t = 0; t <= 1.0001; t += 0.04) {
    const rgb = base.map((v) => v + (target - v) * t);
    if (contrast(rgb, bg) >= MIN_CONTRAST) { out = t === 0 ? color : toHex(rgb); break; }
  }
  readableCache.set(key, out);
  return out;
}

/**
 * Returns an array of lines; each line is an array of { content, color? }, coloured for the current
 * site theme. Plain text until shiki is ready.
 */
export function useTokens(code, lang) {
  const [siteTheme] = useTheme();
  const theme = SHIKI_THEMES[siteTheme] || SHIKI_THEMES.light;
  const text = typeof code === 'string' ? code.replace(/\r\n/g, '\n').replace(/\n$/, '') : '';
  const [state, setState] = useState({ key: null, lines: null });
  const key = `${theme}\u0000${lang}\u0000${text}`;
  useEffect(() => {
    let cancelled = false;
    getHighlighter()
      .then((h) => {
        const { tokens } = h.codeToTokens(text, { lang, theme });
        const lines = tokens.map((line) => line.map((t) => (t.color ? { ...t, color: readable(t.color, siteTheme) } : t)));
        if (!cancelled) setState({ key, lines });
      })
      .catch(() => { if (!cancelled) setState({ key, lines: plainLines(text) }); });
    return () => { cancelled = true; };
  }, [key, lang, text, theme, siteTheme]);
  return state.key === key && state.lines ? state.lines : plainLines(text);
}

export const LANGS = [
  { id: 'go', label: 'Go' },
  { id: 'rust', label: 'Rust' },
  { id: 'python', label: 'Python' },
  { id: 'java', label: 'Java' },
];
