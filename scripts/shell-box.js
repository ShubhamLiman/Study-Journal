// Runs the commands of a terminal lesson in Bash, in an empty temporary home folder that is deleted afterwards.
// Used by run-shell.js. The author's own files, settings and history are never read or changed.
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { probeFor } from "./shell-probes.js";

const start = promisify(execFile);

// "bash" alone would start WSL on Windows
const WINDOWS_BASH = ["C:/Program Files/Git/usr/bin/bash.exe", "C:/Program Files (x86)/Git/usr/bin/bash.exe"];
export const findBash = () => (process.platform === "win32" ? WINDOWS_BASH.find((f) => fs.existsSync(f)) : "bash");

const quote = (s) => `'${s.replaceAll("'", "'\\''")}'`;

// A mistake in a lesson must not reach the author's files: no deleting outside the temporary home.
export function refuse(run) {
  return /\brm(dir)?\b/.test(run) && /(\s|["'])(\/|[a-z]:)/i.test(run.slice(run.search(/\brm/)))
    ? "deletes at an absolute path; the checker does not run this" : null;
}

// A command that opens an editor writes its text here.
export const asRun = (c) => (c.write ? `printf '%s\\n' ${quote(c.write)} > ${c.run.split(" ").at(-1)}` : c.run);

// Writes down each line of a script before it runs, with the variables in $TRACE_NAMES and how much is printed so far.
const TRACER = `trace__() {
  local line=$1 n k; shift
  { printf '%s %s' "$line" "$(stat -c %s "$TRACE_OUT")"
    for n in $TRACE_NAMES; do
      case $n in
        '$#') printf '\\x1f%s=%s' "$n" "$#" ;;
        '$'[0-9]) k=\${n#?}; [ "$#" -ge "$k" ] && printf '\\x1f%s=%s' "$n" "\${!k}" ;;
        *) [ -v "$n" ] && printf '\\x1f%s=%s' "$n" "\${!n}" ;;
      esac
    done
    printf '\\x1e'; } >> "$TRACE_LOG" 2> /dev/null || true
}
trap 'trace__ $LINENO "$@"' DEBUG
`;

/**
 * prepare: Bash lines that make the practice files. commands: [{ run, answer?, stop? }]
 * (answer: typed when the command asks; stop: Ctrl+C after a moment; write: an editor such as nano, the text goes
 * into the file that the command names last).
 * Returns { begin, results: [{ out, exit, cwd, tree, files }] }. watch: files whose content is wanted.
 * view and terminal: the picture of the lesson; its fields are added to every result (see shell-probes.js).
 * names: variables to write down after each command. A command may bring its own probe: { pre, trace, put }.
 * cwd and the paths in tree start at the home folder; a cwd outside of it stays absolute.
 */
export async function runShell({ prepare = "", commands, watch = [], view, terminal = {} }) {
  const no = commands.map((c) => refuse(c.run)).find(Boolean);
  if (no) throw new Error(no);
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "study-journal-shell-"));
  const home = path.join(base, "home", "asha");
  const shots = path.join(base, "shots");
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(shots);
  fs.writeFileSync(path.join(base, "tracer.sh"), TRACER);
  const probes = commands.map((c) => (view ? probeFor(view, c, terminal) : c));
  const names = view === "vars" ? terminal.names : [];
  const asked = (text) => quote(text.replaceAll("/home/asha", '"$HOME"'));
  const script = [
    `B="$(cd "$(dirname "$0")" && pwd)"; export HOME="$B/home/asha"; S="$B/shots"; cd ~`,
    // in a terminal ls writes columns and puts names with a space in quotes; into a pipe or a file it writes one name on a line
    `ls() { local to; { to=$(readlink /proc/self/fd/9); } 9>&1; if [ "$to" = "$S/now.out" ]; then command ls -C -w 60 -T 0 --quoting-style=shell-escape "$@"; else command ls "$@"; fi; }`,
    `shot() { { pwd; echo "$2"; } > "$S/$1.at"; cp -a "$B/home/asha" "$S/$1"; ${names.map((n) => `if [ -v ${n} ]; then printf '%s\\t%s\\t%s\\n' ${n} "\${${n}@a}" "$${n}" >> "$S/$1.vars"; fi; `).join("")}}`,
    "shopt -s expand_aliases",
    prepare,
    `printf %s "$B" > "$S/base"; shot 0 0`,
    ...commands.flatMap((c, i) => [
      `P="$S/${i + 1}"; ${probes[i].pre ? `(\n${probes[i].pre}\n)` : ":"}`,
      ...(probes[i].trace ? [`export BASH_ENV="$B/tracer.sh" TRACE_OUT="$S/now.out" TRACE_LOG="$P.trace" TRACE_NAMES=${quote(probes[i].trace.join(" "))}`] : []),
      c.stop
        ? `timeout 0.3 ${c.run} > "$S/now.out" 2>&1; echo "^C" >> "$S/now.out"; R=130`
        : `(exit \${R:-0}); eval ${asked((view && probes[i].run) || asRun(c))} > "$S/now.out" 2>&1 < ${c.answer === undefined ? "/dev/null" : `<(printf '%s\\n' ${quote(c.answer)})`}; R=$?`,
      ...(probes[i].trace ? ["unset BASH_ENV TRACE_OUT TRACE_LOG TRACE_NAMES"] : []),
      `cp "$S/now.out" "$S/${i + 1}.out"; shot ${i + 1} $R; (exit $R)`,
    ]),
    "exit 0",
  ].join("\n");
  const file = path.join(base, "run.sh");
  fs.writeFileSync(file, `${script}\n`);
  try {
    const { stderr } = await start(findBash(), ["--noprofile", "--norc", file], {
      encoding: "utf8",
      timeout: 60_000,
      env: { ...(process.platform === "win32" ? { SYSTEMROOT: process.env.SYSTEMROOT, TEMP: os.tmpdir(), TMP: os.tmpdir() } : {}), PATH: "/usr/bin:/bin", LC_ALL: "C.UTF-8", TZ: "UTC" },
    });
    if (stderr.trim()) throw new Error(`the practice files: ${stderr.trim()}`);
    const real = fs.readFileSync(path.join(shots, "base"), "utf8");
    const read = (i) => {
      const [at, exit] = fs.readFileSync(path.join(shots, `${i}.at`), "utf8").split("\n");
      const dir = path.join(shots, String(i));
      const cwd = at === `${real}/home/asha` ? "" : at.startsWith(`${real}/home/asha/`) ? at.slice(`${real}/home/asha/`.length) : clean(at, real);
      const files = Object.fromEntries(watch.filter((f) => fs.existsSync(path.join(dir, f))).map((f) => [f, fs.readFileSync(path.join(dir, f), "utf8")]));
      return { exit: Number(exit), cwd, tree: treeOf(dir), ...(watch.length ? { files } : {}), ...(names.length ? { vars: varsOf(note(i, "vars"), names) } : {}) };
    };
    const note = (i, name) => {
      const f = path.join(shots, `${i}.${name}`);
      return fs.existsSync(f) ? clean(fs.readFileSync(f, "utf8"), real) : null;
    };
    // for a probe: read(name) is a cleaned text, read.raw(name) the bytes
    const reader = (i) => Object.assign((name) => note(i, name), { raw: (name) => fs.readFileSync(path.join(shots, `${i}.${name}`)), clean: (text) => clean(text, real) });
    const { exit, ...begin } = read(0);
    let before = begin;
    const results = commands.map((c, i) => {
      const state = { out: note(i + 1, "out"), ...read(i + 1) };
      if (view) Object.assign(state, probes[i].finish(reader(i + 1), state, before));
      else if (c.put) state.put = c.put(reader(i + 1), state); // read now: the folder is deleted at the end
      return (before = state);
    });
    return { begin, results };
  } finally {
    fs.rmSync(base, { recursive: true, force: true, maxRetries: 5 });
  }
}

// The output as the made-up user asha sees it: her name, her home, and no line numbers of the script that ran it.
function clean(text, real) {
  const me = os.userInfo().username;
  return text
    .replace(/^\S*run\.sh: line \d+: /gm, "bash: ")
    .replaceAll(`${real}/home`, "/home")
    .replaceAll(real, "")
    .replace(new RegExp(`\\b${me}\\s+\\d+\\b`, "g"), "asha asha") // owner and group in ls -l
    .replace(new RegExp(`\\b${me}\\b`, "g"), "asha")
    .replace(/\x1b\[[0-9;]*[A-Za-z]/g, "") // clear
    .replace(/[ \t]+$/gm, "")
    .replace(/\n+$/, "");
}

const varsOf = (text, names) => {
  const rows = new Map((text ?? "").split("\n").filter(Boolean).map((l) => l.split("\t")).map(([n, flags, value]) => [n, { value: value ?? "", exported: flags.includes("x") }]));
  return Object.fromEntries(names.filter((n) => rows.has(n)).map((n) => [n, rows.get(n)]));
};

// [["shop", null], ["shop/a.txt", 120]]: a folder has null, a file its size; a folder comes before what is in it
function treeOf(dir, at = "") {
  return fs.readdirSync(path.join(dir, at), { withFileTypes: true })
    .sort((a, b) => (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1))
    .flatMap((e) => {
      const p = at ? `${at}/${e.name}` : e.name;
      return e.isDirectory() ? [[p, null], ...treeOf(dir, p)] : [[p, fs.statSync(path.join(dir, p)).size]];
    });
}

