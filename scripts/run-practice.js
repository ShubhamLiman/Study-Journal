// Does the tasks of the concept pages (data/course/practice/*.json) with the Go on this computer, in a temporary folder:
// every solution is run and must answer as written, 20 times where the order could vary, and all code must be formatted
// and pass go vet. Usage: node scripts/run-practice.js [slugs], without slugs for all
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { root } from "../server/data.js";

const dir = path.join(root, "data", "course", "practice");
const only = process.argv.slice(2);
const ids = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).filter((id) => !only.length || only.includes(id));
const work = fs.mkdtempSync(path.join(os.tmpdir(), "practice-"));
const problems = only.filter((id) => !ids.includes(id)).map((id) => `${id}: there is no such file`);
const run = (cmd, args, cwd) => new Promise((done) => {
  execFile(cmd, args, { cwd, encoding: "utf8", windowsHide: true, timeout: 90000 }, (e, out, err) => done({ code: e ? e.code ?? -1 : 0, out, err }));
});
const short = (s) => JSON.stringify(s.length > 500 ? `${s.slice(0, 500)}...` : s);
// the seconds of a test, a benchmark's numbers and "(cached)" differ from run to run
const tidy = (s) => s.replace(/\r/g, "").replace(/\d+(\.\d+)?s\b/g, "0s").replace(/\(cached\)/g, "0s").trimEnd();

async function one(id) {
  const { task } = JSON.parse(fs.readFileSync(path.join(dir, `${id}.json`), "utf8"));
  const say = (m) => problems.push(`${id}: ${m}`);
  const place = (name, files, module) => {
    const at = path.join(work, id, name);
    fs.mkdirSync(at, { recursive: true });
    fs.writeFileSync(path.join(at, "go.mod"), `module ${module}\n\ngo 1.27\n`);
    for (const [f, code] of Object.entries(files)) fs.writeFileSync(path.join(at, f), code);
    return at;
  };
  if (task.given) {
    const at = place("given", typeof task.given === "string" ? { "main.go": task.given } : task.given, "example/given");
    const r = await run("gofmt", ["-l", "."], at);
    if (r.code || r.out.trim()) say(`"given" is not formatted: ${r.out}${r.err}`);
  }
  const files = task.files ?? { "main.go": task.solution };
  const at = place("solution", files, `example/${task.folder ?? "solution"}`);
  const format = await run("gofmt", ["-l", "."], at);
  if (format.code || format.out.trim()) say(`the solution is not formatted: ${format.out}${format.err}`);
  const vet = await run("go", ["vet", "./..."], at);
  if (vet.code) say(`go vet: ${vet.err.trim()}`);
  if (task.files) {
    for (const c of task.commands) {
      const [cmd, ...args] = c.run.split(" ");
      if (cmd !== "go") { say(`only go commands can be checked, not ${short(c.run)}`); continue; }
      const r = await run("go", args, at);
      if (c.see !== undefined && tidy(r.out + r.err) !== tidy(c.see)) say(`${c.run} says ${short(r.out + r.err)}, the file says ${short(c.see)}`);
    }
    if (task.commands.at(-1).see !== task.expected) say("the last command does not answer what is expected");
    return;
  }
  const exe = path.join(at, "a.exe");
  const built = await run("go", ["build", "-o", exe, "."], at);
  if (built.code) return say(built.err.trim());
  const answers = new Set();
  for (let i = 0; i < 20; i++) {
    const r = await run(exe, [], at);
    if (r.code) return say(`ended with code ${r.code}: ${short(r.err)}`);
    answers.add(r.out.replace(/\n$/, ""));
  }
  for (const a of answers) if (a !== task.expected) say(`prints ${short(a)}, the file says ${short(task.expected)}`);
}

try {
  const queue = [...ids];
  await Promise.all(Array.from({ length: 3 }, async () => { for (let id = queue.shift(); id; id = queue.shift()) await one(id); }));
} finally {
  fs.rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
problems.forEach((m) => console.log(`error: ${m}`));
console.log(`${ids.length} task(s) done, ${problems.length} error(s).`);
process.exitCode = problems.length ? 1 : 0;
