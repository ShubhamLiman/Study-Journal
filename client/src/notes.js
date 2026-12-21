// Pure helpers for the handwritten notes drawn beside code lines. No React, no DOM.

export const fmt = (v) =>
  typeof v === 'string' ? JSON.stringify(v) : v === null || v === undefined ? 'null' : typeof v === 'object' ? JSON.stringify(v) : String(v);

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const validLine = (n) => Number.isInteger(n);

/**
 * Notes for the code lines at one step: { [lineNumber]: [{ text, tone }] }.
 * Each variable is written beside the line where it last appeared or changed;
 * the step's check result is written beside the current line.
 * With the code, a line keeps only the notes that fit beside it: value notes go first, then the check result
 * (the chip above the drawing still shows it).
 */
const ROOM = 53; // characters of code and notes that fit the code column at 1440 px, a tab counted as 4 (measured: 488 px at 9.2 px a character)

export function computeNotes(steps, stepIndex, lang, code = null) {
  const notes = {};
  const cur = Array.isArray(steps) ? steps[stepIndex] : null;
  if (!cur) return notes;
  const add = (line, text, tone) => {
    if (!validLine(line)) return;
    (notes[line] ||= []).push({ text, tone });
  };

  const vars = cur.vars && typeof cur.vars === 'object' ? Object.entries(cur.vars) : [];
  for (const [name, value] of vars) {
    let k = stepIndex;
    for (; k > 0; k -= 1) {
      const before = steps[k - 1]?.vars;
      const had = before && typeof before === 'object' && Object.prototype.hasOwnProperty.call(before, name);
      const now = steps[k]?.vars;
      if (!had || !same(before[name], now?.[name])) break;
    }
    // there since the first step: an input such as target, not something a line worked out
    if (k > 0) add(steps[k]?.lines?.[lang], `${name} = ${fmt(value)}`, 'var');
  }

  const check = cur.check && typeof cur.check === 'object' ? cur.check : null;
  if (check) {
    const line = cur.lines?.[lang];
    if (check.value === true) add(line, '→ true', 'true');
    else if (check.value === false) add(line, '→ false', 'false');
    else add(line, `→ ${fmt(check.value)}`, 'var');
  }
  if (typeof code === 'string') {
    const lines = code.split('\n');
    for (const [n, list] of Object.entries(notes)) {
      const used = (lines[n - 1] ?? '').replace(/\t/g, '    ').length;
      const width = (l) => l.reduce((sum, x) => sum + x.text.length + 2, used);
      // drop the last value notes first; a check result is what the line is about, so it goes only when nothing else helps
      while (width(list) > ROOM && list.some((x) => x.tone === 'var')) list.splice(list.map((x) => x.tone).lastIndexOf('var'), 1);
      while (width(list) > ROOM && list.length) list.pop();
      if (!list.length) delete notes[n];
    }
  }
  return notes;
}
