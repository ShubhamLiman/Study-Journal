// Compares a guess with what the program prints, line by line. Pure functions.
// "almost": the words and numbers are right, only capitals, punctuation, quotes or spaces differ.

// spaces at the end of a line and empty lines at the end do not count
export function toLines(text) {
  const lines = String(text || '').split('\n').map((l) => l.trimEnd().normalize('NFC'));
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  return lines;
}

const QUOTED = /^(["'`“‘])(.*)(["'`”’])$/;
const unquote = (s) => s.trim().match(QUOTED)?.[2] ?? s;
const quoteMarks = (s) => { const m = s.trim().match(QUOTED); return m ? m[1] + m[3] : ''; };

// what is left when capitals, punctuation and extra spaces are ignored
function core(s) {
  return s
    .toLowerCase()
    .replace(/(?<=\p{L})['’](?=\p{L})/gu, '') // don't = dont
    .replace(/(\d)\s*([-*/])\s*(?=\d)/g, '$1 $2 ') // 5-3 = 5 - 3
    // punctuation becomes a space, so numbers never join. Kept: a decimal point, a minus sign, * and / in a sum.
    .replace(/\p{P}/gu, (mark, i, all) => {
      const after = all.slice(i + 1);
      const keep = (mark === '.' && /^\d/.test(after))
        || (mark === '-' && /^\s*\.?\d/.test(after))
        || ((mark === '*' || mark === '/') && /\d\s*$/.test(all.slice(0, i)) && /^\s*\d/.test(after));
      return keep ? mark : ' ';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

// which things to look at, for two lines with the same core
function reasons(mine, real) {
  const why = [];
  const a = unquote(mine);
  const b = unquote(real);
  const letters = (s) => (s.match(/\p{L}/gu) || []).join('');
  const marks = (s) => (s.match(/\p{P}/gu) || []).join('');
  const tight = (s) => s.toLowerCase().replace(/\s/g, '');
  const spaced = (s) => s.toLowerCase().replace(/\p{P}/gu, '').replace(/\s+/g, ' ').trim();
  if (letters(a) !== letters(b)) why.push('capital letters');
  const punctuation = tight(a) !== tight(b);
  if (punctuation) why.push('punctuation');
  // with the same punctuation, any other difference is a space
  if (marks(a) === marks(b) ? a.toLowerCase() !== b.toLowerCase() : spaced(a) !== spaced(b)) why.push('spaces');
  if (quoteMarks(mine) !== quoteMarks(real)) why.push('quotes');
  return why;
}

export function checkLine(mine, real) {
  const row = { mine, real, result: 'different', why: [] };
  if (mine === real) return { ...row, result: 'same' };
  if (mine === undefined || real === undefined) return row;
  const a = core(unquote(mine));
  if (!a || a !== core(unquote(real))) return row;
  return { ...row, result: 'almost', why: reasons(mine, real) };
}

/** ["a", "b", "c"] -> "a, b and c" */
export const listWords = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

const ORDER = ['capital letters', 'punctuation', 'spaces', 'quotes'];

function headlineFor(total, right, almost, why) {
  if (right === total) return total === 1 ? 'Your line is right.' : total === 2 ? 'Both lines are right.' : `All ${total} lines are right.`;
  if (right + almost === total) return `You have the idea. Check ${listWords(why)}.`;
  if (total === 1) return 'Your line is different. Step through the program below to see why.';
  const lines = `${right} of ${total} lines ${right === 1 ? 'is' : 'are'} right`;
  return `${lines}${almost ? ` and ${almost} almost` : ''}. Step through the program below to see why.`;
}

export function checkGuess(guess, output) {
  const mine = toLines(guess);
  const real = toLines(output);
  const rows = Array.from({ length: Math.max(mine.length, real.length) }, (_, i) => checkLine(mine[i], real[i]));
  const right = rows.filter((r) => r.result === 'same').length;
  const almost = rows.filter((r) => r.result === 'almost').length;
  const why = ORDER.filter((w) => rows.some((r) => r.why.includes(w)));
  return { rows, total: rows.length, right, almost, why, headline: headlineFor(rows.length, right, almost, why) };
}
