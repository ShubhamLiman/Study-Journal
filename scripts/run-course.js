// Runs every program of the course (data/course/lessons/*.json) with the Go on this computer and compares
// the result with what the lesson says. Usage: node scripts/run-course.js [lesson ids], without ids for all lessons
// It checks: output, error messages, the steps of the trace (lines, boxes and printed text), formatting (gofmt),
// go vet, and that nothing is used before a lesson has taught it. Works in a temporary folder.
import { execFile, execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadCourse, root } from "../server/data.js";

const { outline, lessons } = loadCourse();
const work = fs.mkdtempSync(path.join(os.tmpdir(), "course-"));
const problems = [];
const report = (name, message) => problems.push(`${name}: ${message}`);
const run = (cmd, args, cwd = work) => {
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8", timeout: 60000, windowsHide: true });
  if (r.error) throw r.error;
  return { code: r.status, out: r.stdout ?? "", err: r.stderr ?? "" };
};
// Runs many programs, a few at a time. then(result, item) gets { code, out, err }; code is null if it was stopped.
async function runAll(items, fileOf, limits, then) {
  const queue = [...items];
  const results = new Map();
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      results.set(item, await new Promise((done) => {
        execFile(fileOf(item), [], { cwd: work, encoding: "utf8", windowsHide: true, timeout: 60000, ...limits }, (e, out, err) => done({ code: e ? (Number.isInteger(e.code) ? e.code : null) : 0, out, err }));
      }));
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  for (const item of items) then(results.get(item), item);
}
const short = (s) => JSON.stringify(s.length > 300 ? `${s.slice(0, 300)}...` : s);

// A note such as "20 * 3 = 60" or "4 <= 3 is false" is worked out again.
function checkNote(where, note) {
  const same = { "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b, "%": (a, b) => a % b, "<": (a, b) => a < b, ">": (a, b) => a > b, "<=": (a, b) => a <= b, ">=": (a, b) => a >= b, "==": (a, b) => a === b, "!=": (a, b) => a !== b };
  const m = note.match(/^([\d.]+) (\S{1,2}) ([\d.]+) (?:=|is) (true|false|[\d.]+)$/);
  if (!m || !same[m[2]]) return;
  const answer = same[m[2]](Number(m[1]), Number(m[3]));
  if (String(answer) !== String(typeof answer === "number" ? Number(m[4]) : m[4])) report(where, `the note says ${short(note)}, but it is ${answer}`);
}

// Compares the trace with what the program made by course-trace.go reported while it ran.
function compareTrace(name, lesson, out) {
  const parts = out.split(/@@step (\[.*\])\n/); // printed, report, printed, report, ... printed
  const manyFunctions = (lesson.program.match(/^func /gm) ?? []).length > 1;
  let i = 0;
  let printed = "";
  for (let p = 0; p + 1 < parts.length; p += 2) {
    printed += parts[p];
    const [kind, lineText, fn, ok, ...boxes] = JSON.parse(parts[p + 1]);
    const line = Number(lineText);
    const step = lesson.trace[i];
    const where = `${name}, step ${i + 1}`;
    if (step?.line !== line || (manyFunctions && step.in !== fn)) {
      const mayBeLeftOut = kind === "leave" || kind === "back?" || (kind === "enter" && fn === "main");
      if (mayBeLeftOut && !printed) continue;
      return report(where, `Go is at line ${line} in ${fn} now, the trace is at ${step ? `line ${step.line}${step.in ? ` in ${step.in}` : ""}` : "its end"}`);
    }
    i += 1;
    const want = (step.print ?? []).map((l) => `${l}\n`).join("");
    if (printed !== want) report(where, `prints ${short(printed)}, the trace says ${short(want)}`);
    printed = "";
    if (step.note) checkNote(where, step.note);
    const said = step.note?.match(/\b(true|false)$/)?.[1];
    if (ok && said && said !== ok) report(where, `the check is ${ok}, the note says ${said}`);
    if (!step.vars) continue;
    const names = boxes.map((b) => b[0]).join(", ");
    if (step.vars.map((v) => v.name).join(", ") !== names) { report(where, `the boxes should be: ${names || "none"}`); continue; }
    step.vars.forEach((v, j) => {
      const [, value, type] = boxes[j];
      if (value !== v.value) report(where, `${v.name} is ${value}, the trace says ${v.value}`);
      if (v.type && v.type !== "constant" && v.type !== type) report(where, `${v.name} has type ${type}, the trace says ${v.type}`);
    });
  }
  if (i < lesson.trace.length) report(name, `the program ends after step ${i}, the trace has ${lesson.trace.length}`);
}

// every program: { name, code, kind: "good" | "error" | "endless", want }
const programs = [];
const only = process.argv.slice(2);
for (const id of only) if (!lessons[id]) report(id, "there is no such lesson");
for (const { id } of outline.lessons) {
  const l = lessons[id];
  if (!l || (only.length && !only.includes(id))) continue;
  const add = (part, code, want, kind = "good") => code && programs.push({ name: `${id}-${part}`, id, code, want, kind });
  add("program", l.program, l.output);
  add("solution", l.task?.solution ?? l.solution, l.task?.expected ?? l.expected);
  (l.mistakes ?? []).forEach((m, i) => {
    if (!m.code) return;
    add(`mistake${i + 1}`, m.code, m.shows.text, m.shows.kind === "output" ? "good" : m.shows.kind);
    add(`fixed${i + 1}`, m.fixed);
  });
  (l.setup ?? []).forEach((s, i) => add(`setup${i + 1}`, s.code));
  (l.change ?? []).forEach((c, i) => add(`change${i + 1}`, c.code, c.prints));
}

try {
  fs.writeFileSync(path.join(work, "go.mod"), "module example/course\n\ngo 1.27\n");
  fs.mkdirSync(path.join(work, "bin"));
  const exe = process.platform === "win32" ? ".exe" : "";
  const write = (name, code) => {
    fs.mkdirSync(path.join(work, name));
    fs.writeFileSync(path.join(work, name, "main.go"), code);
  };
  // the small Go programs beside this script; each prints JSON { file: result }
  const tool = (name, files) => {
    const file = path.join(work, "bin", name + exe);
    execFileSync("go", ["build", "-o", file, path.join(root, "scripts", `${name}.go`)], { cwd: work });
    return JSON.parse(run(file, files).out);
  };
  const dirs = (list) => list.map((p) => `./${p.name}`);
  for (const p of programs) write(p.name, p.code);
  const running = programs.filter((p) => p.kind !== "error");
  const broken = programs.filter((p) => p.kind === "error");

  const build = run("go", ["build", "-o", "bin/", ...dirs(running)]);
  if (build.code) report("go build", build.err.trim());
  const vet = run("go", ["vet", ...dirs(running)]);
  if (vet.code) report("go vet", vet.err.trim());
  const binary = (name) => path.join(work, "bin", name + exe);
  const kind = (endless) => (build.code ? [] : running.filter((p) => (p.kind === "endless") === endless));
  // stopped after a moment, or when it has printed a lot
  await runAll(kind(true), (p) => binary(p.name), { timeout: 1000, maxBuffer: 1 << 16 }, (r, p) => {
    const start = p.want.replace(/\.\.\.$/, "");
    if (r.code !== null) report(p.name, "should never end, but it does");
    else if (!r.out.startsWith(start)) report(p.name, `starts with ${short(r.out.slice(0, start.length))}, the lesson says ${short(p.want)}`);
  });
  await runAll(kind(false), (p) => binary(p.name), {}, (r, p) => {
    const out = r.out.replace(/\n$/, "");
    if (r.code !== 0) report(p.name, `ended with code ${r.code}: ${short(r.err)}`);
    if (p.want !== undefined && out !== p.want) report(p.name, `prints ${short(out)}, the lesson says ${short(p.want)}`);
  });

  // Go names the file main.go here; the Playground calls it prog.go, and Windows writes .\main.go
  const said = broken.length ? run("go", ["build", ...dirs(broken)]).err : "";
  for (const p of broken) {
    const file = lessons[p.id].where === "playground" ? "./prog.go" : ".\\main.go";
    const part = said.split(/^# /m).find((x) => x.startsWith(`example/course/${p.name}\n`));
    const text = part?.split("\n").slice(1).join("\n").trim().replace(/^\S*main\.go/gm, () => file);
    if (!text) report(p.name, "should not compile, but it does");
    else if (text !== p.want) report(p.name, `Go says ${short(text)}, the lesson says ${short(p.want)}`);
  }

  const watched = outline.lessons.filter(({ id }) => lessons[id]?.trace && !build.code && (!only.length || only.includes(id)));
  const reporting = tool("course-trace", watched.map(({ id }) => `${id}-program/main.go`));
  for (const { id } of watched) write(`${id}-trace`, reporting[`${id}-program/main.go`]);
  const ready = run("go", ["build", "-o", "bin/", ...watched.map(({ id }) => `./${id}-trace`)]);
  if (ready.code) report("trace", ready.err.trim());
  await runAll(ready.code ? [] : watched, ({ id }) => binary(`${id}-trace`), {}, (r, { id }) => compareTrace(`${id}-trace`, lessons[id], r.out));

  // a program with a missing quote cannot be formatted or read, so gofmt and the order check skip it
  const unreadable = run("gofmt", ["-e", "-l", ...programs.map((p) => p.name)]).err;
  const readable = programs.filter((p) => !unreadable.split("\n").some((l) => l.split(/[\\/]/)[0] === p.name));
  const unformatted = run("gofmt", ["-l", ...readable.map((p) => p.name)]).out.trim();
  if (unformatted) report("gofmt", `not formatted: ${unformatted}`);

  const used = tool("course-features", readable.map((p) => `${p.name}/main.go`));
  const taught = new Set();
  for (const { id } of outline.lessons) {
    for (const a of lessons[id]?.adds ?? []) taught.add(a);
    for (const p of readable.filter((x) => x.id === id)) {
      const early = used[`${p.name}/main.go`].filter((f) => !taught.has(f));
      if (early.length) report(p.name, `uses something that is not taught yet: ${early.join(", ")}`);
    }
  }
  problems.forEach((m) => console.log(`error: ${m}`));
  console.log(`${programs.length} programs of ${new Set(programs.map((p) => p.id)).size} lessons, ${watched.length} traces compared step by step, ${problems.length} error(s).`);
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
process.exit(problems.length ? 1 : 0);
