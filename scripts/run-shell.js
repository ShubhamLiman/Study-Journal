// Runs every command of the course "Learn Linux" in Bash and compares what it answers with the page.
// Usage: node scripts/run-shell.js [lesson id ...]
//        node scripts/run-shell.js --write [lesson id ...]   puts the real answers into the lesson files
// Each part of a lesson starts with fresh practice files ("prepare"), in an empty home folder (see shell-box.js).
// "fixed" gives those files fixed dates, so that ls -l answers the same every day.
import fs from "node:fs";
import path from "node:path";
import { root } from "../server/data.js";
import { findBash, runShell } from "./shell-box.js";

const args = process.argv.slice(2);
const write = args.includes("--write");
const only = args.filter((a) => !a.startsWith("--"));
const dir = path.join(root, "data", "linux", "lessons");
const list = (v) => (Array.isArray(v) ? v : []);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

if (!findBash()) {
  console.error("run-shell: Git Bash was not found");
  process.exit(1);
}

let commands = 0;
let errors = 0;

async function checkLesson(lesson) {
  const problems = [];
  const fail = (at, text) => problems.push(`${at}: ${text}`);

  // commands with an answer: [{ run, see?, varies?, answer?, stop? }]
  async function answers(at, cmds, before = "", proof = null) {
    const all = [...list(cmds), ...(proof ? [proof] : [])].filter((c) => !c.norun); // norun: shown as a warning only
    if (!all.length) return;
    commands += all.length;
    let run;
    try {
      run = await runShell({ prepare: [lesson.prepare, lesson.fixed, before].filter(Boolean).join("\n"), commands: all });
    } catch (e) {
      return fail(at, e.message);
    }
    all.forEach((c, i) => {
      const { out } = run.results[i];
      if (c.varies) return void (out || fail(at, `${c.run} answers nothing`));
      if (write) {
        if (out) c.see = out;
        else delete c.see;
      } else if ((c.see ?? "") !== out) fail(at, `${c.run}\n    page: ${JSON.stringify(c.see ?? "")}\n    real: ${JSON.stringify(out)}`);
    });
  }

  async function player(at, t, before = "") {
    if (!t) return;
    commands += t.steps.length;
    let run;
    try {
      run = await runShell({ prepare: [lesson.prepare, lesson.fixed, before].filter(Boolean).join("\n"), commands: t.steps, watch: list(t.watch) });
    } catch (e) {
      return fail(at, e.message);
    }
    const tree = t.view !== "way";
    const shape = ({ tree: rows, ...rest }) => (tree ? { ...rest, tree: rows } : rest);
    const begin = shape(run.begin);
    if (write) t.begin = begin;
    else if (!same(t.begin, begin)) fail(at, "the folders at the start differ from the page");
    t.steps.forEach((s, i) => {
      const real = shape(run.results[i]);
      if (s.varies && s.out) real.out = s.out;
      if (write) return void Object.assign(s, real);
      for (const [key, value] of Object.entries(real)) {
        if (!same(s[key], value)) fail(`${at}, step ${i + 1}`, `${s.run}: ${key}\n    page: ${JSON.stringify(s[key])}\n    real: ${JSON.stringify(value)}`);
      }
    });
  }

  await player("terminal", lesson.terminal);
  for (const [i, c] of list(lesson.change).entries()) await answers(`change ${i + 1}`, c.commands, c.before);
  for (const [i, m] of list(lesson.mistakes).entries()) {
    await answers(`mistake ${i + 1}`, m.commands, m.before);
    await answers(`mistake ${i + 1}, fixed`, m.fixed, m.before);
  }
  if (lesson.task) await answers("task", lesson.task.commands, lesson.task.before, lesson.task.proof);
  // a project: the solution in the player, then the command that proves it
  if (lesson.proof) {
    await answers("proof", [], lesson.terminal.steps.map((s) => s.run).join("\n"), lesson.proof);
  }
  return problems;
}

// The files stay readable: one line for each tree and for each file's content.
function format(lesson) {
  const flat = [];
  const text = JSON.stringify(lesson, (key, value) => {
    if (key !== "tree" && key !== "files") return value;
    flat.push(JSON.stringify(value));
    return `@@${flat.length - 1}@@`;
  }, 2);
  return `${text.replace(/"@@(\d+)@@"/g, (_, i) => flat[i])}\n`;
}

const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).filter((f) => !only.length || only.includes(f.slice(0, -5)));
const waiting = [...files];
async function worker() {
  for (let file = waiting.shift(); file; file = waiting.shift()) {
    const full = path.join(dir, file);
    const lesson = JSON.parse(fs.readFileSync(full, "utf8"));
    const problems = await checkLesson(lesson);
    errors += problems.length;
    if (write && !problems.length) fs.writeFileSync(full, format(lesson));
    console.log([`${problems.length ? "WRONG" : write ? "written" : "ok"}  ${file}`, ...problems.map((p) => `  ${p}`)].join("\n"));
  }
}
await Promise.all(Array.from({ length: 4 }, worker)); // four lessons at a time
console.log(`\n${commands} command(s) in ${files.length} lesson(s) run, ${errors} error(s).`);
process.exit(errors ? 1 : 0);
