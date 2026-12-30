// What a picture of a terminal lesson needs to know, besides the answer of the command: what came out of every
// part of a pipe, which exit code each part had, which lines of a script ran. All of it is measured in Bash.
// probeFor(view, step, terminal) returns { pre?, run?, trace?, vars?, finish(read, state) } for shell-box.js:
// pre: Bash that runs before the command, run: what runs in its place, trace: write down the lines of a script,
// finish: makes the fields of the step. read(name) is the text that pre or run wrote to "$P.name", or null.

const SHOWN = 12;
const quote = (s) => `'${s.replaceAll("'", "'\\''")}'`;
const lines = (text) => (text ? text.replace(/\n$/, "").split("\n") : []);

/** Cuts a line at the signs, but not inside quotes or $( ). Returns [{ op, run }]; the first op is null. */
export function cut(run, signs) {
  const out = [];
  let op = null;
  let at = 0;
  let inQuote = "";
  let depth = 0;
  const end = (i) => out.push({ op, run: run.slice(at, i).trim() });
  for (let i = 0; i < run.length; i++) {
    const ch = run[i];
    if (inQuote) { if (ch === inQuote) inQuote = ""; continue; }
    if (ch === "\\") { i++; continue; }
    if (ch === '"' || ch === "'") { inQuote = ch; continue; }
    if (ch === "(" || ch === ")") { depth += ch === "(" ? 1 : -1; continue; }
    if (depth) continue;
    const two = run.slice(i, i + 2);
    const sign = ["&&", "||"].includes(two) ? two : [";", "|"].includes(ch) ? ch : null;
    if (!sign) continue;
    if (signs.includes(sign)) {
      end(i);
      op = sign;
      at = i + sign.length;
    }
    i += sign.length - 1;
  }
  end(run.length);
  return out;
}

const REDIRECT = /\s*(&>|2>&1|[12]?>>|[12]?>|<)\s*("[^"]*"|'[^']*'|[^\s|;&<>]+)?/g;
const withoutOutput = (run) => run.replace(REDIRECT, (all, sign) => (sign === "<" ? all : "")).trim();

/** Where the two outputs of the first command of a line go. */
export function hoses(run) {
  const [first, ...rest] = cut(run, ["|"]);
  const screen = { to: "screen" };
  let one = rest.length ? { to: `| ${rest.map((r) => r.run).join(" | ")}` } : screen;
  let two = screen;
  let input;
  for (const [, sign, target] of first.run.matchAll(REDIRECT)) {
    const to = { to: target === "/dev/null" ? "nothing" : String(target).replace(/^["']|["']$/g, ""), how: sign.includes(">>") ? "add" : "new" };
    if (to.to === "nothing") delete to.how;
    if (sign === "<") input = target;
    else if (sign === "2>&1") two = one;
    else if (sign === "&>") one = two = to;
    else if (sign[0] === "2") two = to;
    else one = to;
  }
  return { run: first.run.replace(REDIRECT, "").trim(), command: withoutOutput(first.run), input, one, two };
}

function flow(run) {
  const parts = cut(run, ["|"]).map((p) => p.run);
  const upTo = (k) => [...parts.slice(0, k), withoutOutput(parts[k])].join(" | ");
  return {
    pre: parts.map((_, k) => `eval ${quote(upTo(k))} > "$P.f${k}" 2> /dev/null < /dev/null`).join("\n"),
    finish: (read) => parts.map((p, k) => {
      const all = lines(read(`f${k}`));
      return { run: p, total: all.length, lines: all.slice(0, SHOWN) };
    }),
  };
}

function streams(run) {
  const { command, one, two, input, run: name } = hoses(run);
  return {
    pre: `eval ${quote(command)} > "$P.one" 2> "$P.two" < /dev/null`,
    finish: (read) => ({ run: name, ...(input ? { input } : {}), one: { text: read("one"), ...one }, two: { text: read("two"), ...two } }),
  };
}

function rail(run) {
  const parts = cut(run, ["&&", "||", ";"]);
  return {
    run: parts.map((p, i) => `${p.op ? `${p.op} ` : ""}{ ${p.run}\nE__=$?; echo "${i} $E__" >> "$P.rail"; (exit $E__); }`).join(" "),
    finish: (read) => {
      const codes = new Map(lines(read("rail")).map((l) => l.split(" ").map(Number)));
      return parts.map((p, i) => ({ ...p, exit: codes.get(i) ?? null }));
    },
  };
}

/** The lines of a script in the order they ran, each with the variables before it and what it printed. */
export function readTrace(read, names) {
  const log = read("trace");
  if (log === null) return undefined;
  const bytes = read.raw("out");
  const events = log.split("\x1e").filter((e) => e.trim()).map((e) => {
    const [head, ...pairs] = e.replace(/^\n/, "").split("\x1f");
    const [line, size] = head.split(" ").map(Number);
    return { line, size, vars: Object.fromEntries(pairs.filter(Boolean).map((p) => [p.slice(0, p.indexOf("=")), p.slice(p.indexOf("=") + 1)])) };
  });
  return events.map((e, i) => ({
    line: e.line,
    vars: Object.fromEntries(names.filter((n) => n in e.vars).map((n) => [n, e.vars[n]])),
    out: read.clean(bytes.subarray(e.size, events[i + 1]?.size ?? bytes.length).toString()),
  }));
}

const runsScript = (run, script) => Boolean(script) && new RegExp(`(^|[\\s;&|/])${script.split("/").at(-1).replace(".", "\\.")}(\\s|$)`).test(run) && /^(bash|\.\/|~\/|[a-z]+=\S+ \.\/)/.test(run);

function block(out, page) {
  const want = lines(out.replace(/\n?\^C$/, ""));
  const all = lines(page);
  if (!want.length) return undefined;
  // from the end: "tail" and "head" of a file with equal lines
  for (let i = 0; i + want.length <= all.length; i++) if (want.every((w, k) => all[i + k].trimEnd() === w)) return { lines: want.map((_, k) => i + k + 1), hits: [] };
  return undefined;
}

export function probeFor(view, step, t) {
  if (view === "flow") {
    const { pre, finish } = flow(step.run);
    return { pre, finish: (read) => ({ flow: finish(read) }) };
  }
  if (view === "hoses") {
    const { pre, finish } = streams(step.run);
    return { pre, finish: (read) => ({ streams: finish(read) }) };
  }
  if (view === "rail") {
    const { run, finish } = rail(step.run);
    return { run, finish: (read) => ({ rail: finish(read) }) };
  }
  if (view === "script" && runsScript(step.run, t.script)) return { trace: t.names, finish: (read) => ({ trace: readTrace(read, t.names) }) };
  if (view === "page" && step.find) {
    const file = `"$HOME/${t.page}"`;
    return {
      pre: `grep -n ${step.find} ${file} > "$P.lines"; grep -nbo ${step.find} ${file} > "$P.hits"`,
      finish: (read, state) => {
        const starts = [0];
        for (const l of state.files[t.page].split("\n")) starts.push(starts.at(-1) + l.length + 1);
        const inverted = /(^|\s)-\w*v/.test(step.find);
        const hits = inverted ? [] : lines(read("hits")).map((l) => {
          const [, line, at, text] = /^(\d+):(\d+):(.*)$/.exec(l);
          const from = at - starts[line - 1];
          return [Number(line), from, from + text.length];
        });
        return { lit: { lines: lines(read("lines")).map((l) => Number.parseInt(l, 10)), hits } };
      },
    };
  }
  if (view === "page") return { finish: (read, state) => { const lit = block(state.out, state.files[t.page] ?? ""); return lit ? { lit } : {}; } };
  if (view === "tree" && t.light) {
    return {
      finish: (read, state, before) => {
        const names = new Set(lines(state.out).flatMap((l) => [l, ...l.split(/\s{2,}|\t/), ...l.split(" ")]).map((n) => n.replace(/^'(.*)'$/, "$1").replace(/^\.\//, "").replace(/\/$/, "")));
        const base = before.cwd ? `${before.cwd}/` : "";
        const lit = state.tree.map(([p]) => p).filter((p) => p.startsWith(base) && names.has(p.slice(base.length)));
        return lit.length ? { lit } : {};
      },
    };
  }
  return { finish: () => ({}) };
}

/** The commands of a "Try it here" that the page shows without running them, and how their results are put back: put(read, state) returns what writes them into the tryit. */
export function tryRuns(tryit) {
  if (tryit?.kind === "pipe") {
    const keys = Array.from({ length: 2 ** (tryit.stages.length - 1) }, (_, n) => `1${n.toString(2).padStart(tryit.stages.length - 1, "0")}`);
    return keys.map((key) => {
      const { pre, finish } = flow(tryit.stages.filter((_, i) => key[i] === "1").join(" | "));
      return { run: ":", pre, put: (read) => { const result = finish(read); return (t) => { (t.results ??= {})[key] = result; }; } };
    });
  }
  if (tryit?.kind === "plug") return [{ run: ":", pre: streams(tryit.run).pre, put: (read) => { const out = { one: read("one"), two: read("two") }; return (t) => Object.assign(t, out); } }];
  if (tryit?.kind === "script") return tryit.runs.map((r, i) => ({ run: r.run, trace: tryit.names, put: (read, state) => { const done = { run: r.run, exit: state.exit, trace: readTrace(read, tryit.names) }; return (t) => { t.runs[i] = done; }; } }));
  return [];
}
