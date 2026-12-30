// Reads a "knock" out of a command line: who is asked (host and door) and how it ended.

const TOKEN = /"[^"]*"|'[^']*'|\d?>>?(?:&\d)?|&>>?|<|\|\||&&|[|;&]|[^\s"'<>|;&]+/g;
const ENDS = new Set(['|', '||', '&&', ';', '&']);
// short options that take the next word as their value
const VALUED = { curl: 'mXHdwoubcAeFTxDEKrCyYz', ping: 'cWwisIt', nc: 'wipsqIOTX' };
const LONG_VALUED = /^--(max-time|connect-timeout|output|header|data|data-raw|request|user|write-out|retry|user-agent)$/;

/** The words of the first curl, ping or nc in the line, without its redirections. */
function firstKnocker(line) {
  const tokens = String(line ?? '').match(TOKEN) ?? [];
  const start = tokens.findIndex((t, i) => Object.hasOwn(VALUED, t) && (i === 0 || ENDS.has(tokens[i - 1]) || tokens[i - 1] === 'sudo'));
  if (start < 0) return null;
  const args = [];
  for (let i = start + 1; i < tokens.length && !ENDS.has(tokens[i]); i++) {
    if (/[<>]/.test(tokens[i][0] === '"' || tokens[i][0] === "'" ? '' : tokens[i])) {
      if (!/&\d$/.test(tokens[i])) i++;
      continue;
    }
    args.push(tokens[i].replace(/^["']|["']$/g, ''));
  }
  return { program: tokens[start], args };
}

/** The words that are not options or option values. */
function plain(program, args) {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith('--')) { if (LONG_VALUED.test(a)) i++; continue; }
    if (a.length > 1 && a.startsWith('-')) {
      const k = [...a.slice(1)].findIndex((c) => VALUED[program].includes(c));
      if (k >= 0 && k === a.length - 2) i++; // "-m 2", but not "-m2"
      continue;
    }
    out.push(a);
  }
  return out;
}

function address(text) {
  const scheme = /^([a-z]+):\/\//i.exec(text)?.[1].toLowerCase();
  const rest = text.replace(/^[a-z]+:\/\//i, '').split(/[/?#]/)[0].replace(/^.*@/, '');
  const m = /^\[([^\]]*)\](?::(\d+))?$/.exec(rest) ?? /^([^:]*)(?::(\d+))?$/.exec(rest);
  const host = m ? m[1] : rest; // a bare IPv6 address has many colons and no door
  const port = m?.[2] ? Number(m[2]) : scheme === 'https' ? 443 : 80;
  return { host, port };
}

const CURL = { 0: 'somebody answers', 6: 'no such address', 7: 'refused: nobody is behind this door', 28: 'no answer: timeout' };

/** step -> { program, host, port (null for ping), result: { code, text } | null } or null. */
export function knockOf(step) {
  const found = firstKnocker(step?.run);
  if (!found) return null;
  const { program, args } = found;
  const words = plain(program, args);
  let target;
  if (program === 'curl') {
    if (words[0]) target = address(words[0]);
  } else if (program === 'ping') {
    if (words[0]) target = { host: words[0], port: null };
  } else if (!args.some((a) => /^-[a-z]*l/i.test(a)) && words[0]) { // nc -l waits, it does not knock
    target = { host: words[0], port: words[1] ? Number(words[1]) : null };
  }
  if (!target?.host) return null;

  // with a pipe after curl the exit code is the last program's, so curl's own message counts first
  const said = program === 'curl' ? /curl: \((\d+)\)/.exec(step.out ?? '')?.[1] : undefined;
  const code = said === undefined ? step.exit : Number(said);
  let text;
  if (program === 'curl') text = CURL[code];
  else if (code === 0) text = 'somebody answers';
  else if (code === 1) text = 'no answer';
  if (text === undefined && typeof code === 'number') text = `it ended with code ${code}`;
  return { program, ...target, result: text === undefined ? null : { code, text } };
}

export const isThisComputer = (host, name) => host === 'localhost' || host === '::1' || host === '0.0.0.0'
  || /^127\./.test(host) || (Boolean(name) && host === name);
