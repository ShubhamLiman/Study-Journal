// Breaks the correct course "Learn Linux" one rule at a time and checks that the right error appears.
// Usage: node scripts/test-validate-linux.js
// It works on copies of data/linux; nothing is written.
import fs from "node:fs";
import path from "node:path";
import { root } from "../server/data.js";
import { refuse } from "./shell-box.js";
import { cut, hoses } from "./shell-probes.js";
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
const read = of("read-a-file");
const search = of("search-inside");
const find = of("find-files");
const help = of("get-help");
const pipes = of("pipes");
const hose = of("where-the-output-goes");
const worked = of("did-it-work");
const box = of("variables");
const first16 = of("first-script");
const backup = of("backup");
const get = of("get-a-linux");
const rights = of("permissions");
const disk = of("disk-and-memory");
const net = of("network");
const ssh = of("ssh");
const wrong = of("something-is-wrong");
const ship = of("laptop-to-server");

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
  first("a view that does not exist", (d) => { d.terminal.view = "moon"; }, `"view" must be`),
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
  read("no page", (d) => { delete d.terminal.page; }, `"page" belongs to`),
  read("a page that is no practice file", (d) => { d.terminal.page = "x.log"; }, "is not a practice file"),
  read("a goal behind the end", (d) => { d.tryit.goals[0].line = 41; }, "is not a line of the file"),
  read("a file the player does not show", (d) => { d.tryit.file = "x"; }, "is not a file that the player shows"),
  read("light without a tree", (d) => { d.terminal.light = true; }, `"light" must be`),
  search("no ideas", (d) => { delete d.tryit.ideas; }, `"ideas" is missing`),
  find("find in a tree", (d) => { d.terminal.steps[0].find = "x"; }, `"find" must be`),
  help("neither yes nor no", (d) => { d.tryit.options[0].fits = "yes"; }, `"fits" must be`),
  pipes("a step without its lines", (d) => { delete d.terminal.steps[1].flow; }, `"flow" is missing`),
  pipes("a missing combination", (d) => { delete d.tryit.results["10101"]; }, "do not fit the stages"),
  pipes("a note for nothing", (d) => { d.tryit.notes["01111"] = "x"; }, "is not a combination"),
  hose("two outputs that were not measured", (d) => { delete d.tryit.two; }, `"two" is missing`),
  hose("a watched file that never exists", (d) => { d.terminal.watch.push("found.txt"); }, "never exists"),
  hose("a step without its hoses", (d) => { delete d.terminal.steps[0].streams; }, `"streams" is missing`),
  worked("a wrong sign", (d) => { d.tryit.parts[1].op = "|"; }, `"op" must be`),
  box("no names", (d) => { delete d.terminal.names; }, `"names" belongs to`),
  first16("a line that is not in the script", (d) => { d.tryit.runs[0].trace[0].line = 99; }, "no line of the script"),
  first16("Windows line ends in a script", (d) => { d.task.commands[0].write = "a\r\nb"; }, "Windows line ends"),
  get("a map without its folders", (d) => { delete d.terminal.folders; }, `"folders" belongs to`),
  walk("a picture that needs a real Linux", (d) => { d.terminal.view = "processes"; }, "needs a real Linux"),
  walk("online without a machine", (d) => { d.online = true; }, `only with "machines"`),
  walk("a question number in another picture", (d) => { d.terminal.steps[0].at = 0; }, `"at" is only for`),
  rights("a step that was not measured", (d) => { delete d.terminal.steps[0].scene; }, `"scene" is missing`),
  rights("a step without its user", (d) => { delete d.terminal.steps[0].user; }, `"user" and "host" are missing`),
  rights("a mode that is no number", (d) => { d.tryit.file.mode = "rw-"; }, "three digits"),
  rights("a goal for a stranger", (d) => { d.tryit.goals[0].want = { nobody: "rw-" }; }, `"want" must say`),
  disk("no folder", (d) => { delete d.terminal.folder; }, `"folder" belongs to`),
  net("a machine nobody knows", (d) => { d.machines = ["moon"]; }, `"machines" must be`),
  net("a server that is not there", (d) => { d.prepareServer = "true"; }, "needs two machines"),
  net("a long wait", (d) => { d.terminal.steps[0].wait = 60; }, `"wait" must be`),
  ssh("no files for the keys", (d) => { delete d.terminal.files; }, `"files" belongs to`),
  wrong("a question that is not there", (d) => { d.terminal.steps[1].at = 9; }, "number of a question"),
  wrong("a case without its answers", (d) => { d.tryit.cases[0].results.pop(); }, "do not fit the checks"),
  wrong("a cause that is not there", (d) => { d.tryit.cases[0].answer = 4; }, "number of a cause"),
  ship("a service on no machine", (d) => { d.terminal.on = "moon"; }, "one of the machines"),
  backup("a project without its folders", (d) => { delete d.terminal.steps[1].tree; }, `"tree"`),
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
// how a line is cut into its commands, and where its outputs go
const cuts = [
  [`echo "a && b" && ls || echo '|'`, ["&&", "||", ";"], [`echo "a && b"`, "ls", "echo '|'"]],
  ["x=$(ls | wc -l); echo $x", ["&&", "||", ";"], ["x=$(ls | wc -l)", "echo $x"]],
  ["a | b || c", ["|"], ["a", "b || c"]],
  ["a | b || c", ["||"], ["a | b", "c"]],
];
for (const [run, signs, parts] of cuts) if (JSON.stringify(cut(run, signs).map((p) => p.run)) !== JSON.stringify(parts)) say(run, `cut into ${JSON.stringify(cut(run, signs))}`);
const ways = [
  ["ls a", "screen", "screen"], ["ls a > f", "f", "screen"], ["ls a >> f 2> g", "f", "g"], ["ls a > f 2>&1", "f", "f"],
  ["ls a 2>&1 > f", "f", "screen"], ["ls a 2> /dev/null", "screen", "nothing"], ["ls a 2>&1 | wc -l", "| wc -l", "| wc -l"], ["ls a &> f", "f", "f"],
];
for (const [run, one, two] of ways) { const h = hoses(run); if (h.one.to !== one || h.two.to !== two || h.run !== "ls a") say(run, JSON.stringify(h)); }
console.log(`${cases.length + 1 + cuts.length + ways.length + risky.length + fine.length} cases, ${failed} failed.`);
process.exit(failed ? 1 : 0);
