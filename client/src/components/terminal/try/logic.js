// Pure logic of the "Try it here" pictures, so node can test it without React.

/** The lines of a file: without its last line end, split at each line end. */
export function lines(text) {
  const clean = String(text ?? '').replace(/\n$/, '');
  return text ? clean.split('\n') : [];
}

/** text cut into pieces at the hits [[start, end], ...]: [{ text, hit }]. */
export function pieces(text, hits) {
  const out = [];
  let at = 0;
  hits.forEach(([from, to]) => {
    if (from > at) out.push({ text: text.slice(at, from), hit: false });
    out.push({ text: text.slice(from, to), hit: true });
    at = to;
  });
  if (at < text.length) out.push({ text: text.slice(at), hit: false });
  return out;
}

/** All places where a global RegExp finds something. Matches of nothing are stepped over. */
export function hitsOf(re, text) {
  const hits = [];
  re.lastIndex = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m[0] === '') re.lastIndex += 1;
    else hits.push([m.index, m.index + m[0].length]);
    if (re.lastIndex > text.length) break;
  }
  return hits;
}

/* ---------- shell words ---------- */

/** A word as you type it inside quotes, so the shell leaves it alone. */
export function quoteArg(text) {
  if (!text.includes("'")) return `'${text}'`;
  if (!/["$`\\!]/.test(text)) return `"${text}"`;
  return `'${text.replace(/'/g, "'\\''")}'`;
}
const word = (name) => (/[^\w./-]/.test(name) ? quoteArg(name) : name);

/* ---------- less ---------- */

export const SCREEN = 12;

export const pagerStart = () => ({ top: 0, find: '', match: -1, typing: null, quit: false, message: '', moved: false });

/** One thing done in the pretend less. action: down, up, pageDown, pageUp, start, end, next, previous, quit, search. */
export function pagerDo(state, action, all, find) {
  const last = Math.max(0, all.length - SCREEN);
  const s = { ...state, typing: null, message: '', moved: true };
  // after a search the top may lie below "last": going on never jumps back
  const down = (n) => ({ ...s, top: Math.max(s.top, Math.min(s.top + n, last)) });
  const up = (n) => ({ ...s, top: Math.max(0, s.top - n) });
  const seek = (text, from, dir) => {
    for (let i = from; i >= 0 && i < all.length; i += dir) {
      if (all[i].includes(text)) return { ...s, find: text, match: i, top: i };
    }
    return { ...s, find: text, message: 'Pattern not found' };
  };
  if (action === 'down') return down(1);
  if (action === 'up') return up(1);
  if (action === 'pageDown') return down(SCREEN);
  if (action === 'pageUp') return up(SCREEN);
  if (action === 'start') return { ...s, top: 0 };
  if (action === 'end') return { ...s, top: last };
  if (action === 'quit') return { ...s, quit: true };
  if (action === 'search') return find ? seek(find, s.top, 1) : s;
  if (action === 'next' || action === 'previous') {
    if (!s.find) return { ...s, message: 'Search for a word first' };
    const dir = action === 'next' ? 1 : -1;
    const from = s.match < 0 ? s.top : s.match + dir;
    const res = seek(s.find, from, dir);
    return res.message ? { ...res, match: s.match } : res;
  }
  return state;
}

/** What the status line at the bottom shows. */
export function pagerStatus(state, total, file) {
  if (state.typing !== null) return `/${state.typing}`;
  if (state.message) return state.message;
  const end = state.top + SCREEN >= total;
  if (!state.moved) return end ? `${file} (END)` : file;
  return end ? '(END)' : ':';
}

/** Is this line (counted from 1) on the screen? */
export const onScreen = (state, line) => !state.quit && line - 1 >= state.top && line - 1 < state.top + SCREEN;

/* ---------- grep: basic patterns ---------- */

const CLASSES = {
  alnum: 'A-Za-z0-9', alpha: 'A-Za-z', digit: '0-9', lower: 'a-z', upper: 'A-Z',
  space: '\\s', punct: '!-\\/:-@\\[-`{-~',
};

/** Reads a [...] set that starts at p[at]. Gives { source, end } in RegExp words, { error }, or null (never closed). */
function bracket(p, at, negations) {
  let i = at + 1;
  const not = negations.includes(p[i]);
  if (not) i += 1;
  const esc = (c) => (/[\\\]^[-]/.test(c) ? `\\${c}` : c);
  let body = '';
  let first = true;
  while (i < p.length) {
    if (p[i] === ']' && !first) return { source: `[${not ? '^' : ''}${body}]`, end: i + 1 };
    first = false;
    const named = /^\[:([a-z]*):\]/.exec(p.slice(i));
    if (named) {
      if (!Object.hasOwn(CLASSES, named[1])) return { error: `There is no set called [:${named[1]}:].` };
      body += CLASSES[named[1]];
      i += named[0].length;
    } else if (p[i + 1] === '-' && p[i + 2] !== undefined && p[i + 2] !== ']') {
      if (p[i] > p[i + 2]) return { error: `The range ${p[i]}-${p[i + 2]} runs backwards.` };
      body += `${esc(p[i])}-${esc(p[i + 2])}`;
      i += 3;
    } else {
      body += esc(p[i]);
      i += 1;
    }
  }
  return null;
}

const literal = (c) => (/[\\^$.*+?()[\]{}|]/.test(c) ? `\\${c}` : c);

/** A basic grep pattern as { re } (a global RegExp) or { error } in plain words. */
export function grepRegExp(pattern, ignoreCase = false) {
  if (pattern.length > 60) return { error: 'This practice takes patterns of up to 60 characters.' };
  if (/^\[:[a-z]+:\]$/.test(pattern)) return { error: `A named set needs two pairs of brackets: [${pattern}]` };
  const parts = []; // one piece of RegExp each
  let i = 0;
  while (i < pattern.length) {
    const c = pattern[i];
    const atStart = i === 0;
    if (c === '^' && atStart) parts.push('^');
    else if (c === '$' && i === pattern.length - 1) parts.push('$');
    else if (c === '.') parts.push('.');
    else if (c === '*') {
      const before = parts.at(-1);
      if (before === undefined || before === '^') parts.push('\\*');
      else if (!before.endsWith('*') || before === '\\*') {
        // a*a* finds the same as a*, and would make the search very slow
        if (parts.at(-2) === `${before}*`) parts.pop();
        else parts[parts.length - 1] = `${before}*`;
      }
    } else if (c === '[') {
      const set = bracket(pattern, i, '^');
      if (!set) return { error: 'The [ is never closed. Add a ], or write \\[ to search for a [.' };
      if (set.error) return set;
      parts.push(set.source);
      i = set.end;
      continue;
    } else if (c === '\\') {
      const next = pattern[i + 1];
      if (next === undefined) return { error: 'The pattern ends with a single \\. Write \\\\ to search for a \\.' };
      if (!'.*[]^$\\/-'.includes(next)) return { error: `This practice does not know \\${next}.` };
      parts.push(literal(next));
      i += 2;
      continue;
    } else parts.push(literal(c));
    i += 1;
  }
  try {
    return { re: new RegExp(parts.join(''), ignoreCase ? 'gsi' : 'gs') };
  } catch {
    return { error: 'This pattern does not work.' };
  }
}

/** Every line of the file with { n, text, lit, hits }, and how many are lit. */
export function grepFile(text, pattern, { i = false, v = false } = {}) {
  const { re, error } = grepRegExp(pattern, i);
  const all = lines(text);
  if (error) return { error, count: 0, rows: all.map((t, k) => ({ n: k + 1, text: t, lit: false, hits: [] })) };
  let count = 0;
  const rows = all.map((t, k) => {
    re.lastIndex = 0;
    const found = re.test(t);
    const lit = found !== v;
    if (lit) count += 1;
    return { n: k + 1, text: t, lit, hits: lit && !v ? hitsOf(re, t) : [] };
  });
  return { count, rows };
}

export function grepCommand(file, pattern, { i = false, v = false, n = false } = {}) {
  const flags = [i && '-i', v && '-v', n && '-n', pattern.startsWith('-') && '-e'].filter(Boolean);
  return ['grep', ...flags, quoteArg(pattern), word(file)].join(' ');
}

/* ---------- wildcards ---------- */

/** A wildcard as { re, dot } that matches one whole name. dot: the pattern itself starts with a dot. */
export function globRegExp(pattern) {
  let source = '';
  let i = 0;
  while (i < pattern.length) {
    const c = pattern[i];
    if (c === '*') {
      if (!source.endsWith('[^/]*')) source += '[^/]*';
    } else if (c === '?') source += '[^/]';
    else if (c === '[') {
      const set = bracket(pattern, i, '!^');
      if (set?.error) return { re: /(?!)/, dot: false };
      if (set) { source += set.source; i = set.end; continue; }
      source += '\\[';
    } else if (c === '\\' && i + 1 < pattern.length) {
      i += 1;
      source += literal(pattern[i]);
    } else source += literal(c);
    i += 1;
  }
  return { re: new RegExp(`^${source}$`, 's'), dot: /^\\?\./.test(pattern) };
}

/** Why this text cannot stand as a pattern here, or "". */
export function wildcardError(pattern) {
  if (!pattern) return 'Type a pattern first.';
  if (pattern.length > 40) return 'This practice takes patterns of up to 40 characters.';
  if (/[\s/'"`$;|&<>()#]/.test(pattern)) return 'This practice takes one pattern, without spaces, / or quotes.';
  return '';
}

/**
 * The paths that match, as full paths from home. tree: [[path, size|null]].
 * way "ls": names in cwd, a leading dot must be typed. way "find": cwd itself and everything below it.
 */
export function wildcardMatches(tree, cwd, pattern, way) {
  const { re, dot } = globRegExp(pattern);
  const under = cwd ? `${cwd}/` : '';
  const out = [];
  // find also looks at the folder it starts in, under the name "."
  if (way === 'find' && re.test('.')) out.push(cwd);
  tree.forEach(([path]) => {
    if (!path.startsWith(under) || path === cwd) return;
    const rest = path.slice(under.length);
    const name = rest.slice(rest.lastIndexOf('/') + 1);
    if (way === 'ls' && (rest.includes('/') || (name.startsWith('.') && !dot))) return;
    if (re.test(name)) out.push(path);
  });
  return out;
}

/** How the command would print a matching path. */
export function shownPath(path, cwd, way) {
  const rest = path === cwd ? '' : path.slice(cwd ? cwd.length + 1 : 0);
  if (way === 'ls') return rest;
  return rest ? `./${rest}` : '.';
}

export const wildcardCommand = (pattern, way) => (way === 'ls' ? `ls ${pattern}` : `find . -name ${quoteArg(pattern)}`);

/* ---------- pipe ---------- */

/** on: one true or false per stage; the first stage is always on. */
export function pipeState(stages, on) {
  const bits = stages.map((_, i) => i === 0 || Boolean(on[i]));
  return { key: bits.map((b) => (b ? '1' : '0')).join(''), line: stages.filter((_, i) => bits[i]).join(' | ') };
}

/* ---------- rail: && || ; ---------- */

/** Works out what runs, left to right as bash does. works: one true or false per part. */
export function evaluateRail(parts, works) {
  let status = 0;
  const rail = parts.map((part, i) => {
    const op = i === 0 ? null : part.op;
    const runs = i === 0 || (op === '&&' ? status === 0 : op === '||' ? status !== 0 : true);
    // a skipped command leaves the exit code as it was
    if (runs) status = works[i] === false ? 1 : 0;
    return { op, run: part.run, exit: runs ? status : null };
  });
  return { rail, exit: status };
}

export const railLine = (parts) => parts
  .map((p, i) => (i === 0 ? p.run : p.op === ';' ? `; ${p.run}` : ` ${p.op} ${p.run}`))
  .join('');

/* ---------- plug: where the two hoses end ---------- */

/** one: "screen" | "new" | "add" | "nothing". two: "screen" | "new" | "nothing" | "together". */
export function plug(run, one, two) {
  const line = [run];
  if (one === 'new') line.push('> out.txt');
  if (one === 'add') line.push('>> out.txt');
  if (one === 'nothing') line.push('> /dev/null');
  if (two === 'new') line.push('2> err.txt');
  if (two === 'nothing') line.push('2> /dev/null');
  if (two === 'together') line.push('2>&1'); // after the >, or the errors stay on the screen
  const first = one === 'screen' || one === 'nothing' ? { to: one } : { to: 'out.txt', how: one };
  let second = { to: two };
  if (two === 'new') second = { to: 'err.txt', how: 'new' };
  if (two === 'together') second = { ...first };
  return { line: line.join(' '), one: first, two: second };
}

/* ---------- script ---------- */

/** At step i of a trace: how often each line ran, the active line, the boxes, and what was printed so far. */
export function traceAt(trace, i) {
  const counts = new Map();
  trace.slice(0, i + 1).forEach((t) => counts.set(t.line, (counts.get(t.line) ?? 0) + 1));
  const vars = trace[i]?.vars ?? {};
  const before = trace[i - 1]?.vars ?? {};
  const items = Object.entries(vars).map(([name, value]) => ({
    name,
    value,
    note: !Object.hasOwn(before, name) ? 'new' : before[name] !== value ? 'changed' : undefined,
  }));
  const output = trace.slice(0, i + 1).map((t) => String(t.out ?? '').replace(/\n$/, '')).filter(Boolean).join('\n');
  return { counts, now: trace[i]?.line, items, output };
}
