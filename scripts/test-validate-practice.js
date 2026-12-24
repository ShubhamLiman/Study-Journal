// Breaks a correct task-and-quiz file one rule at a time and checks the right error appears.
// Usage: node scripts/test-validate-practice.js. It works on copies of data/course/practice; nothing is written.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkPractice } from "./validate-course.js";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "data", "course", "practice");
const good = JSON.parse(fs.readFileSync(path.join(dir, "goroutines.json"), "utf8"));
const slugs = new Set(["goroutines"]);
const check = (p, id = "goroutines") => {
  const errors = [];
  const warnings = [];
  checkPractice(p, id, slugs, (m) => errors.push(m), (m) => warnings.push(m));
  return { errors, warnings };
};

let failed = 0;
let total = 0;
const report = (ok, name, why = "") => {
  total += 1;
  if (!ok) { failed += 1; console.log(`FAIL ${name}${why}`); }
};
// [name, change, text the error must contain]
const inFiles = (p) => {
  p.task.files = { "main.go": p.task.solution, "main_test.go": "package main\n" };
  p.task.folder = "drinks";
  p.task.commands = [{ run: "go test", see: "ok" }];
  delete p.task.solution;
};
const cases = [
  ["unknown field", (p) => { p.extra = 1; }, `unknown field "extra"`],
  ["id is not the file name", (p) => { p.id = "channels"; }, "must be the file name"],
  ["task missing", (p) => { delete p.task; }, "task: must be an object"],
  ["unknown task field", (p) => { p.task.tip = "x"; }, `unknown field "tip"`],
  ["given with spaces", (p) => { p.task.given = p.task.given.replace("\t", "    "); }, "indented with spaces"],
  ["given without package main", (p) => { p.task.given = "func main() {}\n"; }, `must start with "package main"`],
  ["given with a wrong file name", (p) => { p.task.given = { "Main.txt": "package main\n" }; }, "is not a file name"],
  ["given is a number", (p) => { p.task.given = 5; }, `"files" must be an object`],
  ["one hint", (p) => { p.task.hints.pop(); }, `"hints" must have exactly 2`],
  ["no solution", (p) => { delete p.task.solution; }, `"solution" must be a non-empty string`],
  ["files without folder", (p) => { inFiles(p); delete p.task.folder; }, `"files" needs "folder"`],
  ["files without commands", (p) => { inFiles(p); delete p.task.commands; }, `"files" needs "commands"`],
  ["files and solution", (p) => { const s = p.task.solution; inFiles(p); p.task.solution = s; }, "use one kind"],
  ["two questions", (p) => { p.check.pop(); }, `"check" must have exactly 3`],
  ["answer outside the options", (p) => { p.check[0].answer = 3; }, "is not the index of an option"],
  ["same option twice", (p) => { p.check[0].options[1] = p.check[0].options[0]; }, "two options are the same"],
  ["empty author notes", (p) => { p.authorNotes = []; }, `"authorNotes" must have at least 1`],
  ["odd backtick in a note", (p) => { p.authorNotes[0] = "a ` b"; }, "odd number of backticks"],
  ["em dash in a note", (p) => { p.authorNotes[0] = "a \u2014 b"; }, "em dash"],
];

const clean = check(good);
report(!clean.errors.length && !clean.warnings.length, "the real file is correct", `: ${[...clean.errors, ...clean.warnings]}`);
for (const [name, change] of [["files in place of a solution", inFiles], ["no author notes", (p) => { delete p.authorNotes; }], ["nothing given", (p) => { delete p.task.given; }]]) {
  const p = structuredClone(good);
  change(p);
  report(!check(p).errors.length, `${name} is fine`, `: ${check(p).errors}`);
}
for (const [name, change, expected] of cases) {
  const p = structuredClone(good);
  change(p);
  const { errors } = check(p);
  report(errors.some((e) => e.includes(expected)), name, `: wanted ${JSON.stringify(expected)}, got ${JSON.stringify(errors)}`);
}
report(check({ ...good, id: "nothing" }, "nothing").errors.some((e) => e.includes("no concept page")), "a page that does not exist");
const same = structuredClone(good);
same.check.forEach((q) => { q.answer = 1; });
report(check(same).warnings.length === 1, "all answers on the same option gives a warning");

// rough values never throw
for (const key of Object.keys(good)) for (const junk of [null, undefined, 0, "", [], {}, [null], [1], "x", true]) {
  try { check({ ...good, [key]: junk }); report(true); } catch (e) { report(false, `${key} = ${JSON.stringify(junk)}`, `: ${e.message}`); }
}
for (const junk of [null, 0, "", [], {}]) {
  try { report(check(junk).errors.length > 0, `whole file ${JSON.stringify(junk)}`); } catch (e) { report(false, `whole file ${JSON.stringify(junk)}`, `: ${e.message}`); }
}
console.log(`${total - failed} of ${total} checks passed.`);
process.exit(failed ? 1 : 0);
