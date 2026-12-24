// Runs every program of the course (data/course/lessons/*.json) with the Go on this computer and compares
// the result with what the lesson says. Usage: node scripts/run-course.js [lesson ids], without ids for all lessons
// With --dsa it does the same for the course "Learn DSA" (data/dsa).
// With --steps it only prints, as JSON, what each program really does step by step: the start of a new trace.
// A lesson with several files is done in a folder of its own, step by step, and every command must answer as written.
// It checks: output, error messages, the steps of the trace (lines, boxes and printed text), formatting (gofmt),
// go vet, and that nothing is used before a lesson has taught it. Works in a temporary folder.
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadCourse, root } from "../server/data.js";

const isDsa = process.argv.includes("--dsa");
const { outline, lessons } = loadCourse(isDsa ? "dsa" : "go");
const work = fs.mkdtempSync(path.join(os.tmpdir(), "course-"));
const problems = [];
const report = (name, message) => problems.push(`${name}: ${message}`);
// Runs one program: { code, out, err }, where code is null if it was stopped.
const run = (cmd, args = [], limits = {}) =>
  new Promise((done, failed) => {
    execFile(cmd, args, { cwd: work, encoding: "utf8", windowsHide: true, timeout: 120000, maxBuffer: 1 << 26, ...limits }, (e, out, err) => {
      if (e && typeof e.code === "string" && e.code !== "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") failed(e); // it did not start
      else done({ code: e ? (Number.isInteger(e.code) ? e.code : null) : 0, out, err });
    });
  });
// Runs many programs, a few at a time, and then calls then(result, item) for each, in order.
async function runAll(items, fileOf, limits, then) {
  const queue = [...items];
  const results = new Map();
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) results.set(item, await run(fileOf(item), [], limits));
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

// What the program made by course-trace.go reported while it ran, as steps like those of a lesson:
// { kind, line, in, ok?, vars, print }, where print is the text printed since the step before.
function stepsOf(out) {
  const parts = out.split(/@@step (\{.*\})\n/); // printed, report, printed, report, ... printed
  const steps = [];
  for (let p = 0; p + 1 < parts.length; p += 2) steps.push({ ...JSON.parse(parts[p + 1]), print: parts[p] });
  return steps;
}
const mayBeLeftOut = (s) => s.kind === "leave" || s.kind === "back?" || (s.kind === "enter" && s.in === "main");

// a box without its name and type, always written in the same way
const inside = ({ value, node, items, letters, pairs, fields, columns, rows, to, look, part }) =>
  JSON.stringify({ value, node, items, letters, pairs, fields, columns, rows, to: to && [to.name, to.in, to.value, to.fields], look, part: part && [part.of, part.from] });

// Compares the trace with what the program really did.
function compareTrace(name, lesson, out) {
  const manyFunctions = (lesson.program.match(/^func /gm) ?? []).length > 1;
  let i = 0;
  let printed = "";
  for (const { kind, line, in: fn, ok, vars: boxes, print, nodes, depth } of stepsOf(out)) {
    printed += print;
    const step = lesson.trace[i];
    const where = `${name}, step ${i + 1}`;
    if (step?.line !== line || (manyFunctions && step.in !== fn) || step.depth !== depth) {
      if (mayBeLeftOut({ kind, in: fn }) && !printed) continue;
      return report(where, `Go is at line ${line} in ${fn}${depth ? `, depth ${depth}` : ""} now, the trace is at ${step ? `line ${step.line}${step.in ? ` in ${step.in}` : ""}${step.depth ? `, depth ${step.depth}` : ""}` : "its end"}`);
    }
    i += 1;
    const want = (step.print ?? []).map((l) => `${l}\n`).join("");
    if (printed !== want) report(where, `prints ${short(printed)}, the trace says ${short(want)}`);
    printed = "";
    if (step.note) checkNote(where, step.note);
    const said = step.note?.match(/\b(true|false)$/)?.[1];
    if (ok !== undefined && said && said !== String(ok)) report(where, `the check is ${ok}, the note says ${said}`);
    if (JSON.stringify(nodes) !== JSON.stringify(step.nodes)) report(where, `the nodes are ${JSON.stringify(nodes)}, the trace says ${JSON.stringify(step.nodes)}`);
    if (!step.vars) continue;
    const names = boxes.map((b) => b.name).join(", ");
    if (step.vars.map((v) => v.name).join(", ") !== names) { report(where, `the boxes should be: ${names || "none"}`); continue; }
    step.vars.forEach((v, j) => {
      if (inside(boxes[j]) !== inside(v)) report(where, `${v.name} is ${inside(boxes[j])}, the trace says ${inside(v)}`);
      if (v.type && v.type !== "constant" && v.type !== boxes[j].type) report(where, `${v.name} has type ${boxes[j].type}, the trace says ${v.type}`);
    });
  }
  if (i < lesson.trace.length) report(name, `the program ends after step ${i}, the trace has ${lesson.trace.length}`);
}

// What a crash says differs on every computer in the folder and in the numbers of places in the memory.
const tidyCrash = (text) => text.replace(/ pc=0x[0-9a-f]+\]$/gm, " pc]").replace(/^\t.*[\\/](main\.go:\d+) \+0x[0-9a-f]+$/gm, "\t$1");
const mixed = (text) => text.split("\n").sort().join("\n");

// Does what a lesson with several files says, in a folder: writes the files, runs the commands, compares the answers.
// Returns the files at the end. The seconds of a test differ every time.
const tidyTime = (text) => text.replace(/\b\d+\.\d+s\b/g, "0s").trimEnd();
async function follow(name, start, parts) {
  const dir = path.join(work, "folders", name);
  fs.mkdirSync(dir, { recursive: true });
  const files = { ...start };
  const put = (more) => {
    Object.assign(files, more);
    for (const [f, code] of Object.entries(more)) fs.writeFileSync(path.join(dir, f), code);
  };
  put(start ?? {});
  for (const p of parts) {
    put(p.files ?? {});
    for (const { run: typed, see } of p.commands ?? []) {
      if (!typed.startsWith("go ")) continue; // mkdir and cd
      if (/^go (run|test)/.test(typed) && !fs.existsSync(path.join(dir, "go.mod"))) fs.writeFileSync(path.join(dir, "go.mod"), `module ${p.module}\n\ngo 1.27\n`);
      const r = await run("go", typed.split(" ").slice(1), { cwd: dir });
      const said = tidyTime(r.out + r.err);
      if (said !== tidyTime(see ?? "")) report(name, `"${typed}" says ${short(said)}, the lesson says ${short(see ?? "")}`);
    }
  }
  return files;
}
const oneFile = (s) => (s.file ? { [s.file]: s.code } : {});

// every program: { name, code, kind: "good" | "error" | "endless" | "crash" | "varies" | "part", want, again }
// A "part" is one of several files: its form and its words are checked here, and it runs in follow().
const programs = [];
const onlySteps = process.argv.includes("--steps");
const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
for (const id of only) if (!lessons[id]) report(id, "there is no such lesson");
for (const { id } of outline.lessons) {
  const l = lessons[id];
  if (!l || (only.length && !only.includes(id))) continue;
  const add = (part, code, want, kind = "good", again) => code && programs.push({ name: `${id}-${part}`, id, code, want, kind, again });
  add("program", l.program, l.output);
  add("slow", l.slow?.code, l.slow?.output);
  if (typeof l.task?.given === "string") add("given", l.task.given);
  add("solution", l.task?.solution ?? l.solution, l.task?.expected ?? l.expected);
  (l.mistakes ?? []).forEach((m, i) => {
    if (!m.code) return;
    add(`mistake${i + 1}`, m.code, m.shows.text, m.shows.kind === "output" ? "good" : m.shows.kind, m.shows.again);
    add(`fixed${i + 1}`, m.fixed);
  });
  (l.setup ?? []).forEach((s, i) => add(`setup${i + 1}`, s.code, undefined, s.file ? "part" : "good"));
  const parts = [l.task?.files, ...(l.mistakes ?? []).map((m) => m.files)];
  parts.forEach((files, i) => Object.entries(files ?? {}).forEach(([f, code]) => add(`files${i}-${f.replace(".", "-")}`, code, undefined, "part")));
  (l.change ?? []).forEach((c, i) => add(`change${i + 1}`, c.code, c.prints));
}

checks: try {
  fs.writeFileSync(path.join(work, "go.mod"), "module example/course\n\ngo 1.27\n");
  fs.mkdirSync(path.join(work, "bin"));
  const exe = process.platform === "win32" ? ".exe" : "";
  const write = (name, code) => {
    fs.mkdirSync(path.join(work, name));
    fs.writeFileSync(path.join(work, name, "main.go"), code);
  };
  // the small Go programs beside this script; each prints JSON { file: result }
  const tool = async (name, files) => {
    const file = path.join(work, "bin", name + exe);
    const made = await run("go", ["build", "-o", file, path.join(root, "scripts", `${name}.go`)]);
    if (made.code) throw new Error(`${name}.go: ${made.err}`);
    return JSON.parse((await run(file, files)).out);
  };
  const dirs = (list) => list.map((p) => `./${p.name}`);
  const binary = (name) => path.join(work, "bin", name + exe);
  for (const p of programs) write(p.name, p.code);

  // runs the programs of the lessons with a trace in the version that reports every step
  const watch = async (then) => {
    const watched = outline.lessons.filter(({ id }) => lessons[id]?.trace && (!only.length || only.includes(id)));
    const reporting = await tool("course-trace", watched.map(({ id }) => `${id}-program/main.go`));
    for (const { id } of watched) write(`${id}-trace`, reporting[`${id}-program/main.go`]);
    const ready = await run("go", ["build", "-o", "bin/", ...watched.map(({ id }) => `./${id}-trace`)]);
    if (ready.code) report("trace", ready.err.trim());
    await runAll(ready.code ? [] : watched, ({ id }) => binary(`${id}-trace`), {}, (r, { id }) => then(id, r.out));
    return watched;
  };
  if (onlySteps) {
    const found = {};
    await watch((id, out) => { found[id] = stepsOf(out).map((s) => ({ ...s, mayBeLeftOut: mayBeLeftOut(s) })); });
    console.log(JSON.stringify(found));
    problems.forEach((m) => console.error(`error: ${m}`));
    break checks;
  }
  const running = programs.filter((p) => p.kind !== "error" && p.kind !== "part");
  const broken = programs.filter((p) => p.kind === "error");

  const results = async () => {
    const build = await run("go", ["build", "-o", "bin/", ...dirs(running)]);
    if (build.code) return report("go build", build.err.trim());
    const kind = (k) => running.filter((p) => p.kind === k);
    await runAll(kind("good"), (p) => binary(p.name), {}, (r, p) => {
      const out = r.out.replace(/\n$/, "");
      if (r.code !== 0) report(p.name, `ended with code ${r.code}: ${short(r.err)}`);
      if (p.want !== undefined && out !== p.want) report(p.name, `prints ${short(out)}, the lesson says ${short(p.want)}`);
    });
    // stopped when it has printed a lot, or after a while
    await runAll(kind("endless"), (p) => binary(p.name), { timeout: 3000, maxBuffer: 1 << 16 }, (r, p) => {
      const start = p.want.replace(/\.\.\.$/, "");
      if (r.code !== null) report(p.name, "should never end, but it does");
      else if (!r.out.startsWith(start)) report(p.name, `starts with ${short(r.out.slice(0, start.length))}, the lesson says ${short(p.want)}`);
    });
    // "go run" adds the last line
    await runAll(kind("crash"), (p) => binary(p.name), {}, (r, p) => {
      const text = `${r.out}${r.err}exit status ${r.code}`;
      if (r.code !== 2) report(p.name, `should crash, but it ends with code ${r.code}`);
      else if (tidyCrash(text) !== tidyCrash(p.want)) report(p.name, `says ${short(text)}, the lesson says ${short(p.want)}`);
    });
    // both orders in the lesson must really happen
    for (const p of kind("varies")) {
      const seen = new Set();
      for (let i = 0; i < 200 && !(seen.has(p.want) && seen.has(p.again)); i++) seen.add((await run(binary(p.name))).out.replace(/\n$/, ""));
      for (const text of [p.want, p.again]) if (!seen.has(text)) report(p.name, `never prints ${short(text)}`);
      for (const text of seen) if (mixed(text) !== mixed(p.want)) report(p.name, `prints ${short(text)}, which is more than another order`);
    }
  };

  const vet = async () => {
    const r = await run("go", ["vet", ...dirs(running)]);
    if (r.code) report("go vet", r.err.trim());
  };

  // Go names the file main.go here; the Playground calls it prog.go, and Windows writes .\main.go
  const messages = async () => {
    const said = broken.length ? (await run("go", ["build", ...dirs(broken)])).err : "";
    for (const p of broken) {
      const file = lessons[p.id].where === "playground" ? "./prog.go" : ".\\main.go";
      const part = said.split(/^# /m).find((x) => x.startsWith(`example/course/${p.name}\n`));
      const text = part?.split("\n").slice(1).join("\n").trim().replace(/^\S*main\.go/gm, () => file);
      if (!text) report(p.name, "should not compile, but it does");
      else if (text !== p.want) report(p.name, `Go says ${short(text)}, the lesson says ${short(p.want)}`);
    }
  };

  // a program with a missing quote cannot be formatted or read, so both checks skip it
  const formatAndOrder = async () => {
    const unreadable = (await run("gofmt", ["-e", "-l", ...programs.map((p) => p.name)])).err;
    const readable = programs.filter((p) => !unreadable.split("\n").some((l) => l.split(/[\\/]/)[0] === p.name));
    const unformatted = (await run("gofmt", ["-l", ...readable.map((p) => p.name)])).out.trim();
    if (unformatted) report("gofmt", `not formatted: ${unformatted}`);
    const used = await tool("course-features", readable.map((p) => `${p.name}/main.go`));
    const taught = new Set();
    const learn = (lesson) => (lesson?.adds ?? []).forEach((a) => taught.add(a));
    const go = isDsa ? loadCourse("go") : null; // a stage of Learn DSA builds on the first stages of Learn Go ("needs")
    for (const { id, stage } of outline.lessons) {
      const needs = outline.stages.find((s) => s.number === stage).needs;
      go?.outline.lessons.filter((l) => l.stage <= needs).forEach((l) => learn(go.lessons[l.id]));
      learn(lessons[id]);
      for (const p of readable.filter((x) => x.id === id)) {
        const early = used[`${p.name}/main.go`].filter((f) => !taught.has(f));
        if (early.length) report(p.name, `uses something that is not taught yet: ${early.join(", ")}`);
      }
    }
  };

  // lessons with several files, in order, because one can start from another
  const folders = async () => {
    const ends = {};
    for (const { id } of outline.lessons) {
      const l = lessons[id];
      if (!l?.setup?.some((s) => s.file)) continue;
      const from = ends[l.startsFrom] ?? {};
      const module = `example/${l.folder}`;
      const setup = await follow(`${id}-setup`, from.setup, l.setup.map((s) => ({ files: oneFile(s), commands: s.commands, module })));
      for (const [i, m] of (l.mistakes ?? []).entries()) await follow(`${id}-mistake${i + 1}`, setup, [{ ...m, module }]);
      const task = await follow(`${id}-task`, from.task, [{ ...l.task, module: `example/${l.task.folder}` }]);
      if (l.task.commands.at(-1).see !== l.task.expected) report(`${id}-task`, "the last command does not answer what is expected");
      ends[id] = { setup, task };
    }
  };

  // these do not need each other, so they run side by side
  const traces = watch((id, out) => compareTrace(`${id}-trace`, lessons[id], out));
  await Promise.all([results(), vet(), messages(), formatAndOrder(), traces, folders()]);
  const watched = await traces;
  problems.forEach((m) => console.log(`error: ${m}`));
  console.log(`${programs.length} programs of ${new Set(programs.map((p) => p.id)).size} lessons, ${watched.length} traces compared step by step, ${problems.length} error(s).`);
} finally {
  fs.rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
process.exitCode = problems.length ? 1 : 0;
