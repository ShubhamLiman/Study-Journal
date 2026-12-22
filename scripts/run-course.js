// Runs every program of the course (data/course/lessons/*.json) with the Go on this computer and compares
// the result with what the lesson says. Usage: node scripts/run-course.js
// It checks: output, error messages, the steps of the trace (boxes and printed lines), formatting (gofmt),
// go vet, and that nothing is used before a lesson has taught it. Works in a temporary folder.
import { execFileSync, spawnSync } from "node:child_process";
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
const short = (s) => JSON.stringify(s.length > 300 ? `${s.slice(0, 300)}...` : s);

// The program with a line after every traced line that prints the boxes, so the real values can be compared.
// Only for programs that run straight through, line by line.
const MARK = "@@step ";
function traced(program, trace) {
  const lines = program.trimEnd().split("\n");
  trace.forEach((step, i) => {
    const names = (step.vars ?? []).map((v) => v.name);
    if (/^(func main|\})/.test(lines[step.line - 1])) return;
    const args = names.map((n) => `, ${n}`).join("");
    lines[step.line - 1] += `; showBoxes(${i}${args})`;
  });
  return `${lines.join("\n")}

func showBoxes(step int, boxes ...any) {
	fmt.Printf("${MARK}%d", step)
	for _, b := range boxes {
		if s, ok := b.(string); ok {
			fmt.Printf("|%q %T", s, b)
		} else {
			fmt.Printf("|%v %T", b, b)
		}
	}
	fmt.Println()
}
`;
}

function compareTrace(name, lesson, out) {
  const real = {};
  let printed = [];
  for (const line of out.split("\n")) {
    if (!line.startsWith(MARK)) { printed.push(line); continue; }
    const [step, ...boxes] = line.slice(MARK.length).split("|");
    real[step] = { printed, boxes };
    printed = [];
  }
  const made = [];
  const source = lesson.program.split("\n");
  lesson.trace.forEach((step, i) => {
    const text = source[step.line - 1];
    const isNew = text.match(/^\t(?:(\w+) :=|(?:var|const) (\w+))/);
    if (isNew) made.push(isNew[1] ?? isNew[2]);
    if (!real[i]) return;
    const where = `${name}, step ${i + 1}`;
    if (real[i].printed.join("\n") !== (step.print ?? []).join("\n")) report(where, `prints ${short(real[i].printed.join("\n"))}, the trace says ${short((step.print ?? []).join("\n"))}`);
    if (!step.vars) return;
    if (step.vars.map((v) => v.name).join() !== made.join()) report(where, `the boxes should be ${made.join(", ")}`);
    step.vars.forEach((v, j) => {
      const [, value, type] = real[i].boxes[j].match(/^(.*) (\S+)$/);
      if (value !== v.value) report(where, `${v.name} is ${value}, the trace says ${v.value}`);
      if (v.type && v.type !== "constant" && v.type !== type) report(where, `${v.name} has type ${type}, the trace says ${v.type}`);
    });
  });
}

// every program: { name, code, kind: "good" | "error" | "trace", want }
const programs = [];
for (const { id } of outline.lessons) {
  const l = lessons[id];
  if (!l) continue;
  const add = (part, code, want, kind = "good", shown = true) => code && programs.push({ name: `${id}-${part}`, id, code, want, kind, shown });
  add("program", l.program, l.output);
  add("solution", l.task?.solution ?? l.solution, l.task?.expected ?? l.expected);
  (l.mistakes ?? []).forEach((m, i) => {
    if (!m.code) return;
    add(`mistake${i + 1}`, m.code, m.shows.text, m.shows.kind === "error" ? "error" : "good");
    add(`fixed${i + 1}`, m.fixed);
  });
  (l.setup ?? []).forEach((s, i) => add(`setup${i + 1}`, s.code));
  if (l.trace && !/^\t+(for|if|switch|return)\b/m.test(l.program)) add("trace", traced(l.program, l.trace), null, "trace", false);
}

try {
  fs.writeFileSync(path.join(work, "go.mod"), "module example/course\n\ngo 1.27\n");
  fs.mkdirSync(path.join(work, "bin"));
  for (const p of programs) {
    fs.mkdirSync(path.join(work, p.name));
    fs.writeFileSync(path.join(work, p.name, "main.go"), p.code);
  }
  const running = programs.filter((p) => p.kind !== "error");
  const broken = programs.filter((p) => p.kind === "error");
  const shown = programs.filter((p) => p.shown);
  const dirs = (list) => list.map((p) => `./${p.name}`);

  const build = run("go", ["build", "-o", "bin/", ...dirs(running)]);
  if (build.code) report("go build", build.err.trim());
  const vet = run("go", ["vet", ...dirs(running)]);
  if (vet.code) report("go vet", vet.err.trim());
  const exe = process.platform === "win32" ? ".exe" : "";
  for (const p of build.code ? [] : running) {
    const r = run(path.join(work, "bin", p.name + exe), []);
    const out = r.out.replace(/\n$/, "");
    if (r.code) report(p.name, `ended with code ${r.code}: ${short(r.err)}`);
    if (p.kind === "trace") compareTrace(p.name, lessons[p.id], out);
    else if (p.want !== undefined && out !== p.want) report(p.name, `prints ${short(out)}, the lesson says ${short(p.want)}`);
  }
  // Go names the file main.go here, and prog.go in the Playground
  const said = broken.length ? run("go", ["build", ...dirs(broken)]).err : "";
  for (const p of broken) {
    const part = said.split(/^# /m).find((s) => s.startsWith(`example/course/${p.name}\n`));
    const text = part?.split("\n").slice(1).join("\n").trim().replace(/^\S*main\.go/gm, "./prog.go");
    if (!text) report(p.name, "should not compile, but it does");
    else if (text !== p.want) report(p.name, `Go says ${short(text)}, the lesson says ${short(p.want)}`);
  }
  // a program with a missing quote cannot be formatted or read, so gofmt and the order check skip it
  const readable = shown.filter((p) => run("gofmt", ["-e", `${p.name}/main.go`]).code === 0);
  const unformatted = run("gofmt", ["-l", ...readable.map((p) => p.name)]).out.trim();
  if (unformatted) report("gofmt", `not formatted: ${unformatted}`);

  const tool = path.join(work, "bin", `course-features${exe}`);
  execFileSync("go", ["build", "-o", tool, path.join(root, "scripts", "course-features.go")], { cwd: work });
  const used = JSON.parse(run(tool, readable.map((p) => `${p.name}/main.go`)).out);
  const taught = new Set();
  for (const { id } of outline.lessons) {
    for (const a of lessons[id]?.adds ?? []) taught.add(a);
    for (const p of readable.filter((x) => x.id === id)) {
      const early = used[`${p.name}/main.go`].filter((f) => !taught.has(f));
      if (early.length) report(p.name, `uses something that is not taught yet: ${early.join(", ")}`);
    }
  }
  problems.forEach((m) => console.log(`error: ${m}`));
  console.log(`${programs.length} programs of ${Object.keys(lessons).length} lessons, ${programs.filter((p) => p.kind === "trace").length} traces compared step by step, ${problems.length} error(s).`);
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
process.exit(problems.length ? 1 : 0);
