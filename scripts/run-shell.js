// Runs every command of the course "Learn Linux" in Bash and compares what it answers with the page.
// Usage: node scripts/run-shell.js [lesson id ...]
//        node scripts/run-shell.js --write [lesson id ...]   puts the real answers into the lesson files
// Each part of a lesson starts with fresh practice files ("prepare"), in an empty home folder (see shell-box.js).
// "fixed" gives those files fixed dates, so that ls -l answers the same every day.
import fs from "node:fs";
import path from "node:path";
import { root } from "../server/data.js";
import { asRun, findBash, runShell } from "./shell-box.js";
import { tryRuns } from "./shell-probes.js";
import { findUbuntu, gist, runUbuntu } from "./run-ubuntu.js";

const args = process.argv.slice(2);
const write = args.includes("--write");
const only = args.filter((a) => !a.startsWith("--"));
const dir = path.join(root, "data", "linux", "lessons");
const list = (v) => (Array.isArray(v) ? v : []);
const MEASURED = ["scene", "lit", "flow", "streams", "rail", "trace"];
const watched = (t) => [...new Set([...list(t.watch), t.page, t.script].filter(Boolean))];
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

if (!findBash()) {
  console.error("run-shell: Git Bash was not found");
  process.exit(1);
}

// a lesson with "machines" runs in throwaway machines of a real Linux, every other lesson in Git Bash
const ubuntu = await findUbuntu();
const runner = (lesson) => (lesson.machines ? (o) => runUbuntu(lesson, o) : runShell);

let commands = 0;
let errors = 0;

async function checkLesson(lesson) {
  const problems = [];
  const fail = (at, text) => problems.push(`${at}: ${text}`);
  const runIn = runner(lesson);

  // commands with an answer: [{ run, see?, varies?, answer?, stop? }]
  async function answers(at, cmds, before = "", proof = null) {
    const all = [...list(cmds), ...(proof ? [proof] : [])].filter((c) => !c.norun); // norun: shown as a warning only
    if (!all.length) return;
    commands += all.length;
    let run;
    try {
      run = await runIn({ prepare: [lesson.prepare, lesson.fixed, before].filter(Boolean).join("\n"), commands: all });
    } catch (e) {
      return fail(at, e.message);
    }
    all.forEach((c, i) => {
      const { out } = run.results[i];
      if (write && c.varies && !c.see && out) c.see = out;
      if (c.varies) return void (out || c.quiet || fail(at, `${c.run} answers nothing`));
      if (write) {
        if (out) c.see = out;
        else delete c.see;
      } else if ((c.see ?? "") !== out) fail(at, `${c.run}\n    page: ${JSON.stringify(c.see ?? "")}\n    real: ${JSON.stringify(out)}`);
    });
  }

  // a riddle: every case is a machine with another problem, and all checks run on each
  async function cases(t) {
    await Promise.all(list(t.cases).map(async (x, i) => {
      commands += t.checks.length;
      try {
        const { results } = await runIn({ prepare: [lesson.prepare, lesson.fixed, x.before].filter(Boolean).join("\n"), commands: t.checks });
        const real = results.map(({ out, exit }) => ({ out, exit }));
        if (write) x.results = real;
        else if (!same(shape(x.results), shape(real))) fail(`tryit, case ${i + 1}`, `its results differ from the page\n    page: ${shape(x.results)}\n    real: ${shape(real)}`);
      } catch (e) {
        fail(`tryit, case ${i + 1}`, e.message);
      }
    }));
  }
  // process numbers, times and sizes are others each time
  const shape = (results) => JSON.stringify(results).replace(/\b[0-9a-f]{32}\b/g, "#").replace(/\d[\d.,:-]*[KMGmsu]?s?/g, "#").replace(/ +/g, " ");

  // what a student can play with: its results are recorded, too
  async function play(t) {
    if (t?.kind === "cases") return cases(t);
    const all = tryRuns(t);
    if (!all.length) return;
    commands += all.length;
    let run;
    try {
      run = await runIn({ prepare: [lesson.prepare, lesson.fixed].filter(Boolean).join("\n"), commands: all });
    } catch (e) {
      return fail("tryit", e.message);
    }
    const real = structuredClone(t);
    delete real.results;
    run.results.forEach((r) => r.put(real));
    if (write) Object.assign(t, real);
    else if (!same(t, real) && JSON.stringify(sorted(t)) !== JSON.stringify(sorted(real))) fail("tryit", "its results differ from the page");
  }

  async function player(at, t, before = "") {
    if (!t) return;
    commands += t.steps.length;
    // the folders are kept only where the page draws them
    const needsTree = t.view === "tree" || !lesson.idea;
    let run;
    try {
      run = await runIn({ prepare: [lesson.prepare, lesson.fixed, before].filter(Boolean).join("\n"), commands: t.steps, watch: watched(t), view: t.view, terminal: t });
    } catch (e) {
      return fail(at, e.message);
    }
    const kept = ({ tree, ...rest }) => (needsTree ? { ...rest, tree } : rest);
    const begin = kept(run.begin);
    if (!write && t.begin?.scene && same(gist(t.view, t.begin.scene), gist(t.view, begin.scene))) begin.scene = t.begin.scene;
    if (write) t.begin = begin;
    else if (!same(t.begin, begin)) fail(at, "the folders at the start differ from the page");
    t.steps.forEach((s, i) => {
      const real = kept(run.results[i]);
      if (s.varies && s.out) real.out = s.out;
      // process numbers and sizes are others each time
      if (s.scene && same(gist(t.view, s.scene), gist(t.view, real.scene))) real.scene = s.scene;
      if (write) {
        for (const key of MEASURED) delete s[key];
        return void Object.assign(s, real);
      }
      for (const key of MEASURED) if (key in s && !(key in real)) fail(`${at}, step ${i + 1}`, `${s.run}: ${key} is on the page, but was not measured`);
      for (const [key, value] of Object.entries(real)) {
        if (!same(s[key], value)) fail(`${at}, step ${i + 1}`, `${s.run}: ${key}\n    page: ${JSON.stringify(s[key])}\n    real: ${JSON.stringify(value)}`);
      }
    });
  }

  // every part has practice files of its own, so the parts run side by side
  const parts = [player("terminal", lesson.terminal), play(lesson.tryit)];
  for (const [i, c] of list(lesson.change).entries()) parts.push(answers(`change ${i + 1}`, c.commands, c.before));
  for (const [i, m] of list(lesson.mistakes).entries()) {
    parts.push(answers(`mistake ${i + 1}`, m.commands, m.before));
    parts.push(answers(`mistake ${i + 1}, fixed`, m.fixed, m.before));
  }
  if (lesson.task) parts.push(answers("task", lesson.task.commands, lesson.task.before, lesson.task.proof));
  // a project: the solution in the player, then the command that proves it
  if (lesson.proof && !lesson.machines) {
    parts.push(answers("proof", [], lesson.terminal.steps.map((s) => `{ ${asRun(s)}\n} > /dev/null 2>&1`).join("\n"), lesson.proof));
  }
  if (lesson.proof && lesson.machines) {
    parts.push(answers("proof", [...lesson.terminal.steps.map((s) => ({ ...s, varies: true, quiet: true })), lesson.proof]));
  }
  await Promise.all(parts);
  return problems;
}

// The files stay readable: one line for each tree, for each file's content and for everything measured.
const FLAT = ["tree", "files", "vars", "results", ...MEASURED];
function format(lesson) {
  const flat = [];
  const text = JSON.stringify(lesson, (key, value) => {
    if (!FLAT.includes(key) || value === undefined) return value;
    flat.push(JSON.stringify(value));
    return `@@${flat.length - 1}@@`;
  }, 2);
  return `${text.replace(/"@@(\d+)@@"/g, (_, i) => flat[i])}\n`;
}

const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).filter((f) => !only.length || only.includes(f.slice(0, -5)));
const all = files.map((file) => ({ file, lesson: JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) }));
const waiting = all.filter((x) => ubuntu || !x.lesson.machines);
const skipped = all.filter((x) => !waiting.includes(x));
async function worker() {
  for (let next = waiting.shift(); next; next = waiting.shift()) {
    const { file, lesson } = next;
    const full = path.join(dir, file);
    const problems = await checkLesson(lesson);
    errors += problems.length;
    if (write && !problems.length) fs.writeFileSync(full, format(lesson));
    console.log([`${problems.length ? "WRONG" : write ? "written" : "ok"}  ${file}`, ...problems.map((p) => `  ${p}`)].join("\n"));
  }
}
await Promise.all(Array.from({ length: 4 }, worker)); // four lessons at a time
console.log(`\n${commands} command(s) in ${all.length - skipped.length} lesson(s) run, ${errors} error(s).`);
if (skipped.length) console.log(`NOT CHECKED: ${skipped.map((x) => x.lesson.id).join(", ")}. They need the Ubuntu of scripts/ubuntu/setup.sh.`);
process.exit(errors ? 1 : 0);
