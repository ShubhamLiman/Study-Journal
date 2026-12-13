// Pure helpers for the handwritten notes drawn beside code lines. No React, no DOM.

export const fmt = (v) =>
  typeof v === 'string' ? JSON.stringify(v) : v === null || v === undefined ? 'null' : typeof v === 'object' ? JSON.stringify(v) : String(v);

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const validLine = (n) => Number.isInteger(n);

/**
 * Notes for the code lines at one step: { [lineNumber]: [{ text, tone }] }.
 * Each variable is written beside the line where it last appeared or changed;
 * the step's check result is written beside the current line.
 */
export function computeNotes(steps, stepIndex, lang) {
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
  return notes;
}
