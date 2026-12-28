// Breaks the correct course "Learn Linux" one rule at a time and checks that the right error appears.
// Usage: node scripts/test-validate-linux.js
// It works on copies of data/linux; nothing is written.
import fs from "node:fs";
import path from "node:path";
import { root } from "../server/data.js";
import { refuse } from "./shell-box.js";
import { checkLinux } from "./validate-linux.js";

const dir = path.join(root, "data", "linux");
const json = (...p) => JSON.parse(fs.readFileSync(path.join(dir, ...p), "utf8"));
const original = {
  course: json("course.json"),
  lessons: Object.fromEntries(fs.readdirSync(path.join(dir, "lessons")).filter((f) => f.endsWith(".json")).map((f) => [f.slice(0, -5), json("lessons", f)])),
};

const of = (id) => (name, change, expected) => [`${id}: ${name}`, (c, l) => change(l[id], l, c), expected, `${id}.json`];
const course = (name, change, expected) => [`course: ${name}`, change, expected, "course.json"];
const first = of("talk-to-the-computer");
const walk = of("where-am-i");
const make = of("make-files");
const rm = of("delete-carefully");
const desk = of("tidy-the-desk");

const cases = [
  course("a stage with an unknown field", (c) => { c.stages[0].needs = 3; }, `unknown field "needs"`),
  course("a written stage without its card", (c) => { delete c.stages[0].card; }, `needs a "card"`),
  course("a card line without a text", (c) => { delete c.stages[0].card[0].does; }, `"does" must be`),
  course("an id twice", (c) => { c.lessons[1].id = c.lessons[0].id; }, "is used twice"),
  course("a gap", (c, l) => { delete l["paths"]; }, `"paths" before it is not`),
  first("a wrong id", (d) => { d.id = "x"; }, `"id" is "x"`),
  first("an unknown field", (d) => { d.program = "x"; }, `unknown field "program"`),
  first("a link without https", (d) => { d.setup[0].link.url = "http://x"; }, `with https`),
  first("parts that are not the command", (d) => { d.apart[0].parts.pop(); }, "the parts together"),
  first("a changing answer without an example", (d) => { delete d.task.commands[1].see; }, `needs an example`),
  first("a task nobody can check", (d) => { delete d.task.check; }, `needs "proof" or "check"`),
  first("a view that does not exist", (d) => { d.terminal.view = "map"; }, `"view" must be`),
  walk("no question about before", (d) => { delete d.remember; }, `"remember" is missing`),
  walk("a question about a later lesson", (d) => { d.remember.from = "paths"; }, "is not an earlier lesson"),
  walk("a goal that is not there", (d) => { d.tryit.goals[0].at = "trip/plan.txt"; }, "is not a folder of the lesson"),
  walk("a start that is not there", (d) => { d.tryit.cwd = "nowhere"; }, "is not a folder of the lesson"),
  walk("an unknown kind", (d) => { d.tryit = { kind: "fly", text: "x", cwd: "" }; }, `"kind" must be one of`),
  walk("a step that was never run", (d) => { delete d.terminal.steps[1].out; }, "run-shell.js --write"),
  walk("a step without its place", (d) => { delete d.terminal.steps[1].cwd; }, `"cwd" is missing`),
  walk("a long explanation", (d) => { d.terminal.steps[0].explain = "a".repeat(131); }, "at most 130"),
  walk("an odd backtick", (d) => { d.idea += "`"; }, "odd number of backticks"),
  walk("an em dash", (d) => { d.picture += " \u2014 x"; }, "em dash"),
  walk("a tree in a wrong order", (d) => { d.terminal.begin.tree.reverse(); }, "comes before its folder"),
  walk("a broken tree", (d) => { d.terminal.begin.tree[0] = ["trip"]; }, "it must be [path, size]"),
  walk("two lines in one command", (d) => { d.change[0].commands[0].run = "a\nb"; }, "must be one line"),
  walk("one hint", (d) => { d.task.hints.pop(); }, "exactly 2"),
  walk("a question without an answer", (d) => { d.check[0].answer = 7; }, "is not the index"),
  make("a watched file without its content", (d) => { delete d.terminal.steps[0].files; }, `"files" is missing`),
  make("a mistake without a way out", (d) => { delete d.mistakes[0].fix; }, `"fix" must be`),
  make("Windows line ends", (d) => { d.mistakes[0].before = "a\r\nb"; }, "Windows line ends"),
  rm("deleting something that is not there", (d) => { d.tryit.options[0].gone = ["x"]; }, "is not in the folders"),
  rm("a flag that is not true", (d) => { d.mistakes[0].commands[0].norun = "yes"; }, `"norun" must be true`),
  desk("a lesson field in a project", (d) => { d.idea = "x"; }, `unknown field "idea"`),
  desk("no proof", (d) => { delete d.proof; }, "proof: must be an object"),
  desk("a later lesson in uses", (d) => { d.uses.push("pipes"); }, "is not an earlier lesson"),
  desk("a short plan", (d) => { d.plan = d.plan.slice(0, 2); }, "3 to 6"),
  ["a file that is not in the list", (c, l) => { l.extra = structuredClone(l["paths"]); }, "not listed in course.json", "extra.json"],
];

let failed = 0;
const say = (name, text) => { failed += 1; console.log(`FAIL ${name}: ${text}`); };
const clean = checkLinux(original.course, original.lessons);
if (clean.errors.length) say("the course as it is", JSON.stringify(clean.errors));
for (const [name, change, expected, where] of cases) {
  const { course: c, lessons } = structuredClone(original);
  change(c, lessons);
  const { errors } = checkLinux(c, lessons);
  if (!errors.some((e) => e.where === where && e.message.includes(expected))) say(name, `expected "${expected}" in ${where}, got ${JSON.stringify(errors)}`);
}
// the checker must never delete outside its own folder
const risky = ["rm -r /old", "rm -rf /", "cd x; rm -r /home", `rm "/a"`, "rm -r c:/Users", "rmdir /x"];
const fine = ["rm a.txt", "rm -r notes/old", "ls /", "rm *.tmp"];
for (const r of risky) if (!refuse(r)) say(r, "should be refused");
for (const r of fine) if (refuse(r)) say(r, "should run");
console.log(`${cases.length + 1 + risky.length + fine.length} cases, ${failed} failed.`);
process.exit(failed ? 1 : 0);
