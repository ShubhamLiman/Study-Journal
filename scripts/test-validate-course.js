// Breaks the correct course "Learn Go" one rule at a time and checks the right error appears.
// Usage: node scripts/test-validate-course.js
// It works on copies of data/course; nothing is written.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkCourse } from "./validate-course.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const json = (...parts) => JSON.parse(fs.readFileSync(path.join(root, "data", ...parts), "utf8"));
const names = (...parts) => fs.readdirSync(path.join(root, "data", ...parts)).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
const original = {
  course: json("course", "course.json"),
  lessons: Object.fromEntries(names("course", "lessons").map((id) => [id, json("course", "lessons", `${id}.json`)])),
};
const conceptSlugs = names("concepts");
const problemSlugs = names("problems");
const run = (course, lessons) => checkCourse(course, lessons, { conceptSlugs, problemSlugs });

// Cases are [name, change, text the error must contain (or null: no error at all), file the error must be in].
// "of" makes cases that change one lesson; "list" makes cases that change course.json.
const of = (id) => (name, change, expected) => [`${id}: ${name}`, (course, lessons) => change(lessons[id], lessons, course), expected, `${id}.json`];
const list = (name, change, expected) => [`course: ${name}`, (course, lessons) => change(course, lessons), expected, "course.json"];
const hello = of("say-hello"); // the first lesson
const numbers = of("words-and-numbers"); // a trace without boxes
const boxes = of("names"); // boxes without types
const kinds = of("kinds-of-values"); // the first lesson with types
const dividing = of("dividing");
const printf = of("printf");
const setup = of("your-computer");
const project = of("receipt");
const count = of("count"); // a loop, written on the computer
const until = of("until"); // an endless mistake and a changed program
const functions = of("functions"); // two functions
const lists = of("lists"); // a list, and a crash
const parts = of("part-of-a-list"); // parts of a list
const letters = of("letters"); // a text letter by letter
const maps = of("maps");
const structs = of("structs"); // fields, and a list of structs
const copies = of("copies"); // the boxes of the function that waits
const pointers = of("pointers");
const files = of("files"); // several files
const firstTest = of("first-test"); // goes on from the lesson before
const counting = of("counting"); // a map, and an output in changing order

const lessonAt = (course, id) => course.lessons.find((l) => l.id === id);
const move = (course, id, to) => {
  const [l] = course.lessons.splice(course.lessons.findIndex((x) => x.id === id), 1);
  course.lessons.splice(to, 0, l);
};
const step = (d, i) => d.trace[i - 1];
const box = (d, i, name) => step(d, i).vars.find((v) => v.name === name);
const crash = (from, to) => (d) => { d.mistakes[0].shows.text = d.mistakes[0].shows.text.replace(from, to); };
const eachBox = (d, f) => d.trace.forEach((s) => (s.vars ?? []).forEach(f));
const setProgram = (d, from, to) => { d.program = d.program.replace(from, to); };
const COMMANDS = [{ run: "go run .", see: "hi" }];

const cases = [
  // ---- course.json ----
  list("title missing", (c) => { delete c.title; }, `"title" must be a non-empty string`),
  list("unknown field", (c) => { c.titel = "x"; }, `unknown field "titel"`),
  list("stages missing", (c) => { delete c.stages; }, `"stages" must be a list`),
  list("stage numbers skip one", (c) => { c.stages[2].number = 9; }, `stage 3: "number" is 9, it must be 3`),
  list("stage title empty", (c) => { c.stages[0].title = ""; }, `stage 1: "title"`),
  list("stage goal missing", (c) => { delete c.stages[1].goal; }, `stage 2: "goal"`),
  list("stage unknown field", (c) => { c.stages[0].page = []; }, `stage 1: unknown field "page"`),
  list("pages is a string", (c) => { c.stages[5].pages = "go-test"; }, `stage 6: "pages" must be a list`),
  list("page that does not exist", (c) => { c.stages[5].pages[0] = "go-tests"; }, `no concept page "go-tests"`),
  list("later page that does not exist", (c) => { c.stages[6].later.push("nothing"); }, `no concept page "nothing"`),
  list("concept page in no stage", (c) => { c.stages[6].pages.shift(); }, `the concept page "goroutines" is in no stage`),
  list("lesson with the id of a concept page", (c, l) => { lessonAt(c, "files").id = "mutex"; l.mutex = l.files; delete l.files; }, `the id "mutex" is also a concept page`),
  list("page twice", (c) => { c.stages[5].pages.push("integers"); }, `"integers" is listed already`),
  list("page in pages and later", (c) => { c.stages[6].later.push("mutex"); }, `"mutex" is listed already`),
  list("problem that does not exist", (c) => { c.stages[2].problems.push("two-sums"); }, `"problems": there is no problem "two-sums"`),
  list("problem in two stages", (c) => { c.stages[3].problems = ["binary-search"]; }, `"binary-search" is listed already (stage 3)`),
  list("problems empty", (c) => { c.stages[2].problems = []; }, `stage 3: "problems" must have at least 1`),
  list("lessons missing", (c) => { delete c.lessons; }, `"lessons" must be a list`),
  list("lesson is null", (c) => { c.lessons.push(null); }, "must be an object"),
  list("lesson unknown field", (c) => { c.lessons[2].goals = "x"; }, `lesson 3 (names): unknown field "goals"`),
  list("id not kebab-case", (c) => { c.lessons[8].id = "If_Else"; }, `"id" must be in kebab-case`),
  list("id twice", (c) => { c.lessons[9].id = "if"; }, `the id "if" is used twice`),
  list("stage does not exist", (c) => { c.lessons[8].stage = 12; }, "there is no stage 12"),
  list("stages go backwards", (c) => { c.lessons[10].stage = 1; }, "stages must not go backwards"),
  list("lesson title missing", (c) => { delete c.lessons[0].title; }, `lesson 1 (say-hello): "title"`),
  list("lesson goal empty", (c) => { c.lessons[1].goal = ""; }, `"goal" must be a non-empty string`),
  list("project false", (c) => { c.lessons[0].project = false; }, `"project" must be true or left out`),
  list("two projects in a stage", (c) => { lessonAt(c, "until").project = true; }, "has a second project"),
  list("project not last", (c) => { move(c, "votes", c.lessons.findIndex((l) => l.id === "maps")); }, "the project must be the last lesson of stage 3"),
  list("written after unwritten", (c, lessons) => { delete lessons.names; }, `is written, but "names" before it is not`),
  list("title with an em dash", (c) => { c.lessons[0].title = "Say \u2014 hello"; }, `"title" has an em dash`),
  ["a file without an entry", (c, lessons) => { lessons.extra = structuredClone(lessons.names); lessons.extra.id = "extra"; lessons.extra.adds = []; }, "not listed in course.json", "extra.json"],
  ["the last written lesson may be missing", (c, lessons) => { delete lessons[c.lessons.findLast((l) => lessons[l.id]).id]; }, null],

  // ---- every lesson ----
  hello("lesson is null", (d, lessons) => { lessons["say-hello"] = null; }, "the lesson must be an object"),
  hello("id differs from the file", (d) => { d.id = "hello"; }, `"id" is "hello", but the file is say-hello.json`),
  hello("unknown field", (d) => { d.pictures = "x"; }, `unknown field "pictures"`),
  hello("where unknown", (d) => { d.where = "browser"; }, `"where" must be one of`),
  hello("adds missing", (d) => { delete d.adds; }, `"adds" must be a list`),
  hello("adds an empty string", (d) => { d.adds.push(""); }, `"adds" entry 3`),
  hello("adds twice", (d) => { d.adds.push("lit:string"); }, `"adds" has "lit:string" twice`),
  numbers("adds what was added before", (d) => { d.adds.push("fmt.Println"); }, `which "say-hello" already adds`),
  numbers("remember missing", (d) => { delete d.remember; }, `"remember" is missing`),
  hello("remember in the first lesson", (d) => { d.remember = { from: "names", question: "Q?", answer: "A." }; }, `"from" "names" is not an earlier lesson`),
  numbers("remember from itself", (d) => { d.remember.from = "words-and-numbers"; }, "is not an earlier lesson"),
  numbers("remember from a later lesson", (d) => { d.remember.from = "printf"; }, "is not an earlier lesson"),
  numbers("remember without question", (d) => { delete d.remember.question; }, `remember: "question"`),
  numbers("remember answer empty", (d) => { d.remember.answer = ""; }, `remember: "answer"`),
  numbers("remember unknown field", (d) => { d.remember.form = "x"; }, `remember: unknown field "form"`),

  // ---- texts ----
  hello("idea missing", (d) => { delete d.idea; }, `"idea" must be a non-empty string`),
  hello("picture is a number", (d) => { d.picture = 3; }, `"picture" must be a non-empty string`),
  hello("odd backticks", (d) => { d.idea += " `x"; }, `"idea" has an odd number of backticks`),
  hello("odd stars", (d) => { d.typing += " **bold"; }, `"typing" has an odd number of **`),
  hello("space at the end", (d) => { d.picture += " "; }, `"picture" has a space or line break at the start or end`),
  hello("space at the start", (d) => { d.idea = ` ${d.idea}`; }, `"idea" has a space or line break`),
  hello("double space", (d) => { d.picture = "Two  spaces."; }, `"picture" has a double space`),
  hello("double space inside code is fine", (d) => { d.picture = "It prints `a  b`."; }, null),
  hello("em dash", (d) => { d.picture = "A \u2014 B."; }, `"picture" has an em dash`),

  // ---- words, change ----
  hello("no words", (d) => { d.words = []; }, `"words" must have 1 to 5`),
  hello("six words", (d) => { d.words = Array(6).fill(d.words[0]); }, `"words" must have 1 to 5`),
  hello("word without meaning", (d) => { delete d.words[1].meaning; }, `words 2: "meaning"`),
  hello("word unknown field", (d) => { d.words[0].note = "x"; }, `words 1: unknown field "note"`),
  hello("no change", (d) => { d.change = []; }, `"change" must have 1 to 3`),
  hello("four changes", (d) => { d.change = Array(4).fill(d.change[0]); }, `"change" must have 1 to 3`),
  hello("change without then", (d) => { delete d.change[0].then; }, `change 1: "then"`),
  hello("change unknown field", (d) => { d.change[0].output = "x"; }, `change 1: unknown field "output"`),
  until("changed program without its output", (d) => { delete d.change[1].prints; }, `change 2: needs "code" and "prints" together`),
  until("output without a changed program", (d) => { delete d.change[1].code; }, `change 2: needs "code" and "prints" together`),
  until("changed program is not changed", (d) => { d.change[1].code = d.program; }, `"code" is the same as "program"`),
  until("changed program with spaces", (d) => { d.change[1].code = d.change[1].code.replace("\t", "  "); }, `change 2: "code" line 6 is indented`),
  until("changed output ends with a newline", (d) => { d.change[1].prints += "\n"; }, `change 2: "prints" has a space or newline`),

  // ---- code ----
  hello("program missing", (d) => { delete d.program; }, `"program" must be a non-empty string`),
  hello("program without package", (d) => { d.program = d.program.replace("package main\n", ""); }, `"program" must start with "package main"`),
  hello("program without newline", (d) => { d.program = d.program.trimEnd(); }, `"program" must end with exactly one newline`),
  hello("program with two newlines", (d) => { d.program += "\n"; }, `"program" must end with exactly one newline`),
  hello("program with \\r", (d) => { setProgram(d, "\n", "\r\n"); }, "Windows line ends"),
  hello("program indented with spaces", (d) => { setProgram(d, "\t", "    "); }, `"program" line 6 is indented with spaces`),
  hello("space after a tab", (d) => { setProgram(d, "\t", "\t "); }, "is indented with spaces"),
  hello("space at the end of a line", (d) => { setProgram(d, "{\n", "{ \n"); }, `"program" line 5 has spaces or tabs at the end`),
  hello("solution with spaces", (d) => { d.task.solution = d.task.solution.replace("\t", "  "); }, `task: "solution" line 6 is indented`),
  hello("broken code without newline", (d) => { d.mistakes[0].code = d.mistakes[0].code.trimEnd(); }, `mistake 1: "code" must end`),
  hello("fixed code with a tab at the end", (d) => { d.mistakes[0].fixed = d.mistakes[0].fixed.replace("{\n", "{\t\n"); }, `mistake 1: "fixed" line 5`),
  setup("setup code without package", (d) => { d.setup[5].code = "x\n"; }, `setup 6: "code" must start`),

  // ---- output and trace ----
  hello("output missing", (d) => { delete d.output; }, `"output" must be a non-empty string`),
  hello("output with a newline", (d) => { d.output += "\n"; }, `"output" has a space or newline at the end`),
  hello("trace missing", (d) => { delete d.trace; }, `"trace" must be a list of at least 2`),
  hello("trace of one step", (d) => { d.trace = [d.trace[0]]; }, `"trace" must have at least 2`),
  hello("step is null", (d) => { d.trace[1] = null; }, "trace step 2: must be an object"),
  hello("step unknown field", (d) => { step(d, 1).var = []; }, `trace step 1: unknown field "var"`),
  hello("line missing", (d) => { delete step(d, 2).line; }, `trace step 2: "line" must be a whole number`),
  hello("line beyond the program", (d) => { step(d, 3).line = 9; }, "trace step 3: line 9 is not a line of the program"),
  hello("line is blank", (d) => { step(d, 3).line = 4; }, "trace step 3: line 4 is blank"),
  numbers("line is a comment", (d) => { step(d, 2).line = 6; }, "trace step 2: line 6 is only a comment"),
  hello("line twice without for", (d) => { step(d, 3).line = 6; }, `line 6 runs twice, but the program has no "for"`),
  hello("line twice with for", (d) => { setProgram(d, "func main() {", "func main() { // for"); step(d, 3).line = 6; }, "runs twice"),
  functions("line twice with a second function is fine", (d) => { d.trace.forEach((s) => { if (s.note) delete s.note; }); }, null),
  functions("in missing", (d) => { delete step(d, 3).in; }, `trace step 3: "in" must name the function that runs (greet, main)`),
  functions("in names no function", (d) => { step(d, 3).in = "greeting"; }, `trace step 3: "in" must name the function that runs`),
  count("in with one function", (d) => { step(d, 2).in = "main"; }, `trace step 2: "in" is only for a program with more than one function`),
  lists("value and items", (d) => { box(d, 1, "prices").value = "[20 35 10]"; }, `trace step 1, box 1: needs exactly one of "value", "node", "items", "letters", "pairs", "fields", "rows" and "to"`),
  lists("neither value nor items", (d) => { delete box(d, 1, "prices").items; }, "needs exactly one of"),
  lists("items is a text", (d) => { box(d, 1, "prices").items = "20"; }, `"items" must be a list`),
  lists("item is a number", (d) => { box(d, 1, "prices").items[0] = 20; }, `"items" must hold non-empty strings`),
  lists("an empty list is fine", (d) => { d.trace.forEach((s) => s.vars.forEach((v) => { v.items = []; delete v.look; })); }, null),
  lists("look beyond the list", (d) => { box(d, 2, "prices").look = [3]; }, `"look": 3 is not a position in the box`),
  lists("look below 0", (d) => { box(d, 2, "prices").look = [-1]; }, `"look": -1 is not a position`),
  lists("look is a number", (d) => { box(d, 2, "prices").look = 0; }, `"look" must be a list`),
  lists("look empty", (d) => { box(d, 2, "prices").look = []; }, `"look" must have at least 1`),
  lists("look twice", (d) => { box(d, 2, "prices").look = [0, 0]; }, `"look" has 0 twice`),
  until("look in a value", (d) => { step(d, 1).vars[0].look = [0]; }, `"look" does not belong to a "value"`),
  until("part in a value", (d) => { step(d, 1).vars[0].part = { of: "x", from: 0 }; }, `"part" does not belong to a "value"`),
  parts("part of a list that is not there", (d) => { box(d, 2, "early").part.of = "week"; }, `"part": there is no list "week" before this box`),
  parts("part of itself", (d) => { box(d, 2, "early").part.of = "early"; }, `there is no list "early" before`),
  parts("part from the wrong place", (d) => { box(d, 3, "late").part.from = 1; }, `the values are not those of "days" from position 1 on`),
  parts("part longer than the list", (d) => { box(d, 3, "late").items.push('"Sat"'); }, `the values are not those of "days"`),
  parts("part from a text", (d) => { box(d, 3, "late").part.from = "2"; }, `"from" must be a position`),
  parts("part unknown field", (d) => { box(d, 3, "late").part.to = 5; }, `unknown field "to"`),
  parts("part is a text", (d) => { box(d, 3, "late").part = "days"; }, "part: must be an object"),
  letters("letter empty", (d) => { box(d, 1, "word").letters[0] = ""; }, `"letters" must hold non-empty strings`),
  letters("part of a text", (d) => { box(d, 1, "word").part = { of: "word", from: 0 }; }, `"part" is only for a list`),
  letters("look beyond the text", (d) => { box(d, 2, "word").look = [3]; }, "is not a position in the box"),
  maps("pair without a value", (d) => { box(d, 1, "ages").pairs[0].pop(); }, `"pairs" must hold pairs of a key and a value`),
  maps("pairs is an object", (d) => { box(d, 1, "ages").pairs = {}; }, `"pairs" must be a list`),
  maps("key twice", (d) => { const p = box(d, 1, "ages").pairs; p.push(p[0]); }, "a key is there twice"),
  maps("look for a key that is not there", (d) => { box(d, 2, "ages").look = ['"Tom"']; }, "is not a key in the box"),
  maps("look by position in a map", (d) => { box(d, 2, "ages").look = [0]; }, `"look": 0 is not a key in the box`),
  structs("field without a value", (d) => { box(d, 1, "b").fields[0].pop(); }, `"fields" must hold pairs of a field and a value`),
  structs("field twice", (d) => { const f = box(d, 1, "b").fields; f.push(f[0]); }, "a field is there twice"),
  structs("look for a field that is not there", (d) => { box(d, 2, "b").look = ["Page"]; }, `"look": "Page" is not a field in the box`),
  structs("part of a struct", (d) => { box(d, 2, "b").part = { of: "b", from: 0 }; }, `"part" is only for a list`),
  structs("columns missing", (d) => { delete box(d, 5, "shelf").columns; }, `"columns" must be a list`),
  structs("row too short", (d) => { box(d, 5, "shelf").rows[1].pop(); }, "every row needs a value for each of the 3 columns"),
  structs("columns without rows", (d) => { box(d, 1, "b").columns = ["Title"]; }, `"columns" is only for "rows"`),
  structs("look beyond the rows", (d) => { box(d, 6, "shelf").look = [2]; }, "is not a position in the box"),
  structs("waiting with one function", (d) => { d.waiting = true; }, `"waiting" is only for a program with more than one function`),
  copies("waiting is a text", (d) => { d.waiting = "yes"; }, `"waiting" must be true`),
  copies("without waiting is fine", (d) => { delete d.waiting; }, null),
  of("methods")("in names no method", (d) => { step(d, 3).in = "Room"; }, `"in" must name the function that runs (Area, Fits, main)`),
  pointers("pointer to a box that is not there", (d) => { box(d, 2, "p").to.name = "points"; }, `there is no box "points" before this one`),
  pointers("pointer without a name", (d) => { delete box(d, 2, "p").to.name; }, `"to" needs the "name"`),
  pointers("content of a box in the same function", (d) => { box(d, 2, "p").to.value = "10"; }, "only for a box of another function"),
  pointers("pointer into its own function", (d) => { box(d, 7, "b").to.in = "addPages"; }, `"in" must name another function`),
  pointers("other function without content", (d) => { delete box(d, 7, "b").to.fields; }, `needs "value" or "fields"`),
  pointers("other function with broken content", (d) => { box(d, 7, "b").to.fields[0] = "x"; }, `"fields" must hold pairs`),
  pointers("look on a pointer", (d) => { box(d, 2, "p").look = [0]; }, `"look" does not belong to a "to"`),
  hello("first step outside main", (d) => { step(d, 1).line = 3; }, `the first step must be at or inside "func main"`),
  hello("print lines differ from output", (d) => { step(d, 2).print = ["Hello"]; }, `not exactly "output"`),
  hello("a print is missing", (d) => { delete step(d, 3).print; }, `not exactly "output"`),
  hello("print is a string", (d) => { step(d, 2).print = "Hello!"; }, `"print" must be a list`),
  hello("print on a line without fmt.Print", (d) => { step(d, 1).print = step(d, 2).print; delete step(d, 2).print; }, `line 5 has no "fmt.Print"`),
  boxes("vars in some steps only", (d) => { delete step(d, 2).vars; }, `"vars" must be in every step or in none`),
  boxes("vars is an object", (d) => { step(d, 2).vars = {}; }, `trace step 2: "vars" must be a list`),
  boxes("box unknown field", (d) => { step(d, 2).vars[0].kind = "x"; }, `box 1: unknown field "kind"`),
  boxes("box without name", (d) => { delete step(d, 2).vars[0].name; }, `box 1: "name"`),
  boxes("name not in the program", (d) => { step(d, 2).vars[0].name = "cost"; }, `"cost" is not a word of the program`),
  boxes("name only part of a word", (d) => { step(d, 2).vars[0].name = "pric"; }, `"pric" is not a word of the program`),
  boxes("two boxes with one name", (d) => { step(d, 3).vars[1].name = "price"; }, `two boxes are called "price"`),
  boxes("value empty", (d) => { step(d, 2).vars[0].value = ""; }, `box 1: "value" must be a non-empty string`),
  boxes("value is a number", (d) => { step(d, 2).vars[0].value = 20; }, `box 1: "value"`),
  boxes("types before the lesson about types", (d) => { eachBox(d, (v) => { v.type = "int"; }); }, `no lesson up to this one adds a "type:..."`),
  kinds("a type is missing", (d) => { delete step(d, 3).vars[0].type; }, `"type" must be given for all boxes or for none`),
  kinds("type empty", (d) => { step(d, 3).vars[0].type = ""; }, `"type" must be a non-empty string`),
  kinds("no types at all is fine", (d) => { eachBox(d, (v) => { delete v.type; }); }, null),
  hello("note too long", (d) => { step(d, 2).note = "x".repeat(25); }, `"note" is 25 characters, 24 at most`),
  hello("note of 24 with backticks is fine", (d) => { step(d, 2).note = `\`${"x".repeat(24)}\``; }, null),
  hello("explain missing", (d) => { delete step(d, 2).explain; }, `trace step 2: "explain"`),
  hello("explain too long", (d) => { step(d, 2).explain = `${"x".repeat(130)}.`; }, `"explain" is 131 characters, 130 at most`),
  hello("explain of 130 with backticks is fine", (d) => { step(d, 2).explain = `\`${"x".repeat(129)}\`.`; }, null),
  hello("explain without a full stop", (d) => { step(d, 2).explain = "It runs"; }, `"explain" must end with`),
  boxes("a box disappears", (d) => { step(d, 4).vars.pop(); }, null),

  // ---- mistakes ----
  hello("no mistakes", (d) => { d.mistakes = []; }, `"mistakes" must have 1 to 2`),
  hello("three mistakes", (d) => { d.mistakes = Array(3).fill(d.mistakes[0]); }, `"mistakes" must have 1 to 2`),
  hello("mistake without title", (d) => { delete d.mistakes[0].title; }, `mistake 1: "title"`),
  hello("mistake without about", (d) => { delete d.mistakes[0].about; }, `mistake 1: "about"`),
  hello("mistake without fix", (d) => { delete d.mistakes[0].fix; }, `mistake 1: "fix"`),
  hello("mistake unknown field", (d) => { d.mistakes[0].hint = "x"; }, `mistake 1: unknown field "hint"`),
  hello("code and commands", (d) => { d.mistakes[0].commands = COMMANDS; }, `has "commands" and also "code"`),
  hello("neither code nor commands", (d) => { const m = d.mistakes[0]; delete m.code; delete m.shows; delete m.fixed; }, `needs "code", "shows" and "fixed", or "commands"`),
  hello("code without shows", (d) => { delete d.mistakes[0].shows; }, "shows: must be an object"),
  hello("code without fixed", (d) => { delete d.mistakes[0].fixed; }, `"fixed" must be a non-empty string`),
  hello("fixed equals code", (d) => { d.mistakes[0].fixed = d.mistakes[0].code; }, `"fixed" is the same as "code"`),
  hello("shows kind unknown", (d) => { d.mistakes[0].shows.kind = "warning"; }, `"kind" must be "error", "output", "endless", "crash" or "varies"`),
  hello("shows text empty", (d) => { d.mistakes[0].shows.text = ""; }, `shows: "text"`),
  hello("shows unknown field", (d) => { d.mistakes[0].shows.line = 3; }, `unknown field "line"`),
  hello("message not as the Playground prints it", (d) => { d.mistakes[0].shows.text = ".\\main.go:6:6: undefined: x"; }, `must look like "./prog.go:LINE:COL: message"`),
  hello("second message line wrong", (d) => { d.mistakes[0].shows.text += "\nexit status 1"; }, "shows: line 3 must look like"),
  hello("message names a line that is not there", (d) => { d.mistakes[0].shows.text = "./prog.go:40:2: oops"; }, `names line 40, but "code" has 7 lines`),
  functions("message at the computer without a place", (d) => { d.mistakes[0].shows.text = "main.go: oops"; }, "must look like \".\\main.go:LINE:COL: message\""),
  functions("message as the Playground prints it", (d) => { d.mistakes[0].shows.text = "./prog.go:11:8: oops"; }, "must look like \".\\main.go:"),
  functions("message at the computer names a line that is not there", (d) => { d.mistakes[0].shows.text = ".\\main.go:40:2: oops"; }, "names line 40, but \"code\" has 12 lines"),
  functions("message that starts with a tab", (d) => { d.mistakes[0].shows.text = "\thave (string)"; }, "shows: line 1 must look like"),
  until("endless without dots", (d) => { d.mistakes[0].shows.text = "Week 1 saved: 0"; }, "must end with a line \"...\""),
  until("endless with only dots", (d) => { d.mistakes[0].shows.text = "..."; }, "must end with a line \"...\""),
  lists("crash without panic", crash("panic: ", ""), `a crash has a line that starts with "panic: "`),
  lists("fatal error is a crash too", crash("panic: ", "fatal error: "), null),
  lists("crash without a place", crash(/\n\t.*/, ""), "a crash names the place"),
  lists("crash in the folder of the author", crash("C:/Users/asha", "C:/Users/somebody"), "a crash names the place"),
  lists("crash without the number at the end", crash(" +0x92", ""), "a crash names the place"),
  lists("crash names a line that is not there", crash("main.go:8", "main.go:80"), `names line 80, but "code" has 9 lines`),
  lists("crash without the exit status", crash("\nexit status 2", ""), `ends with the line "exit status 2"`),
  lists("again without varies", (d) => { d.mistakes[0].shows.again = "x"; }, `"again" is only for "varies"`),
  counting("varies without again", (d) => { delete d.mistakes[0].shows.again; }, `"varies" needs "again"`),
  counting("again is the same", (d) => { d.mistakes[0].shows.again = d.mistakes[0].shows.text; }, `"again" is the same as "text"`),
  counting("again has other lines", (d) => { d.mistakes[0].shows.again += "\ntea 9"; }, `"again" must have the lines of "text" in another order`),
  numbers("metOn not a date", (d) => { d.mistakes[0].metOn = "2026-02-30"; }, `"metOn" must be a real date`),
  numbers("metOn too early", (d) => { d.mistakes[0].metOn = "2026-11-22"; }, "is before 2026-11-23"),
  setup("commands empty", (d) => { d.mistakes[0].commands = []; }, `"commands" must have at least 1`),
  setup("command without run", (d) => { delete d.mistakes[0].commands[0].run; }, `command 1: "run"`),
  setup("command on two lines", (d) => { d.mistakes[0].commands[0].run = "cd x\ndir"; }, `"run" must be on one line`),
  setup("command see empty", (d) => { d.mistakes[0].commands[0].see = ""; }, `"see" must be a non-empty string`),
  setup("command unknown field", (d) => { d.mistakes[0].commands[0].out = "x"; }, `unknown field "out"`),

  // ---- task and check ----
  hello("task missing", (d) => { delete d.task; }, "task: must be an object"),
  hello("task unknown field", (d) => { d.task.hint = "x"; }, `task: unknown field "hint"`),
  hello("task without text", (d) => { delete d.task.text; }, `task: "text"`),
  hello("task without expected", (d) => { delete d.task.expected; }, `task: "expected"`),
  hello("expected ends with a space", (d) => { d.task.expected += " "; }, `"expected" has a space or newline at the end`),
  hello("task note empty", (d) => { d.task.note = ""; }, `task: "note"`),
  hello("one hint", (d) => { d.task.hints.pop(); }, `"hints" must have exactly 2`),
  hello("three hints", (d) => { d.task.hints.push("More."); }, `"hints" must have exactly 2`),
  hello("hint empty", (d) => { d.task.hints[1] = ""; }, "task: hint 2"),
  hello("task without solution", (d) => { delete d.task.solution; }, `task: "solution"`),
  setup("task commands empty", (d) => { d.task.commands = []; }, `task: "commands" must have at least 1`),
  hello("two questions", (d) => { d.check.pop(); }, `"check" must have exactly 3`),
  hello("four questions", (d) => { d.check.push(d.check[0]); }, `"check" must have exactly 3`),
  hello("question missing", (d) => { delete d.check[0].question; }, `check 1: "question"`),
  hello("why missing", (d) => { delete d.check[1].why; }, `check 2: "why"`),
  hello("one option", (d) => { d.check[1].options = ["One"]; }, `"options" must have 2 to 4`),
  hello("five options", (d) => { d.check[1].options = ["1", "2", "3", "4", "5"]; }, `"options" must have 2 to 4`),
  hello("same option twice", (d) => { d.check[0].options[1] = d.check[0].options[0]; }, "two options are the same"),
  hello("answer too high", (d) => { d.check[0].answer = 3; }, `"answer" 3 is not the index`),
  hello("answer negative", (d) => { d.check[0].answer = -1; }, `"answer" -1 is not the index`),
  hello("answer is a string", (d) => { d.check[0].answer = "1"; }, `"answer" "1" is not the index`),
  hello("check unknown field", (d) => { d.check[2].hint = "x"; }, `check 3: unknown field "hint"`),

  // ---- kinds of lesson ----
  hello("project field in a lesson", (d) => { d.brief = "x"; }, `"brief" does not belong in a normal lesson`),
  hello("setup next to a program", (d) => { d.setup = [{ title: "T", text: "T." }]; }, `"program" does not belong in a lesson with setup`),
  setup("trace in a setup lesson", (d) => { d.trace = []; }, `"trace" does not belong in a lesson with setup`),
  setup("setup not at the computer", (d) => { d.where = "any"; }, `must have "where": "computer"`),
  setup("setup empty", (d) => { d.setup = []; }, `"setup" must have at least 1`),
  setup("step without title", (d) => { delete d.setup[0].title; }, `setup 1: "title"`),
  setup("step without text", (d) => { delete d.setup[1].text; }, `setup 2: "text"`),
  setup("step unknown field", (d) => { d.setup[0].command = "x"; }, `setup 1: unknown field "command"`),
  setup("step after empty", (d) => { d.setup[1].after = ""; }, `setup 2: "after"`),
  setup("link without text", (d) => { delete d.setup[0].link.text; }, `setup 1, link: "text"`),
  setup("link not https", (d) => { d.setup[0].link.url = "http://go.dev"; }, `"url" must start with https://`),
  files("file name with a space", (d) => { d.setup[1].file = "my main.go"; }, `setup 2: "file" must be a file name`),
  files("file name not a text", (d) => { d.setup[1].file = 5; }, `setup 2: "file" must be a file name`),
  files("file without code", (d) => { delete d.setup[1].code; }, `setup 2: "file" needs "code"`),
  files("folder missing", (d) => { delete d.folder; }, `needs "folder", the name of its project`),
  files("mistake files not an object", (d) => { d.mistakes[1].files = []; }, `"files" must be an object from file name to code`),
  files("mistake file with a bad name", (d) => { d.mistakes[1].files = { "price.txt": d.mistakes[1].files["price.go"] }; }, `"price.txt" is not a file name`),
  files("mistake file with spaces", (d) => { d.mistakes[1].files["price.go"] = "package main\n\nfunc a() {\n  b()\n}\n"; }, "indented with spaces"),
  files("mistake files without commands", (d) => { const m = d.mistakes[1]; delete m.commands; }, `"files" needs "commands"`),
  files("task files and solution", (d) => { d.task.solution = d.task.files["main.go"]; }, `has "files" and also "solution"`),
  files("task files without folder", (d) => { delete d.task.folder; }, `"files" needs "folder"`),
  files("task files without commands", (d) => { delete d.task.commands; }, `task: "files" needs "commands"`),
  files("task files empty", (d) => { d.task.files = {}; }, `"files" must be an object from file name to code`),
  files("task without files", (d) => { delete d.task.files; }, `needs "files", because the lesson has several files`),
  firstTest("starts from a later lesson", (d) => { d.startsFrom = "first-test"; }, `"startsFrom" "first-test" is not an earlier lesson`),
  hello("folder in a normal lesson", (d) => { d.folder = "shop"; }, `"folder" does not belong in`),
  setup("step commands not a list", (d) => { d.setup[1].commands = "go version"; }, `setup 2: "commands" must be a list`),

  // ---- projects ----
  project("lesson field in a project", (d) => { d.idea = "x"; }, `"idea" does not belong in a project`),
  project("setup in a project", (d) => { d.setup = []; }, `"setup" does not belong in a project`),
  project("adds something", (d) => { d.adds = ["func"]; }, `"adds" of a project must be []`),
  project("remember missing", (d) => { delete d.remember; }, `"remember" is missing`),
  project("brief missing", (d) => { delete d.brief; }, `"brief"`),
  project("given empty", (d) => { d.given = ""; }, `"given"`),
  project("given and extra are optional", (d) => { delete d.given; delete d.extra; }, null),
  project("extra is a list", (d) => { d.extra = []; }, `"extra"`),
  project("expected ends with a newline", (d) => { d.expected += "\n"; }, `"expected" has a space or newline`),
  project("uses missing", (d) => { delete d.uses; }, `"uses" must be a list`),
  project("uses a lesson that does not exist", (d) => { d.uses.push("loops"); }, `"loops" is not an earlier lesson`),
  project("uses a later lesson", (d) => { d.uses.push("if"); }, `"if" is not an earlier lesson`),
  project("uses itself", (d) => { d.uses.push("receipt"); }, `"receipt" is not an earlier lesson`),
  project("uses twice", (d) => { d.uses.push("names"); }, `"names" is there twice`),
  ["a project uses a project", (c, lessons) => { lessonAt(c, "printf").project = true; lessonAt(c, "receipt").stage = 2; }, `"printf" is a project, not a lesson`, "receipt.json"],
  project("plan of 2", (d) => { d.plan.length = 2; }, `"plan" must have 3 to 6`),
  project("plan of 7", (d) => { d.plan = Array(7).fill("Go."); }, `"plan" must have 3 to 6`),
  project("plan step empty", (d) => { d.plan[0] = ""; }, "plan step 1"),
  project("one hint", (d) => { d.hints.length = 1; }, `"hints" must have 2 to 5`),
  project("six hints", (d) => { d.hints = Array(6).fill("Go."); }, `"hints" must have 2 to 5`),
  project("solution missing", (d) => { delete d.solution; }, `"solution"`),
  project("no test", (d) => { d.test = []; }, `"test" must have 1 to 3`),
  project("four tests", (d) => { d.test = Array(4).fill(d.test[0]); }, `"test" must have 1 to 3`),
  project("test without do", (d) => { delete d.test[1].do; }, `test 2: "do"`),
];

let total = 0;
let failed = 0;
const report = (ok, name, extra = "") => {
  total += 1;
  if (!ok) {
    failed += 1;
    console.log(`FAIL ${name}${extra}`);
  }
};
const messages = (found) => found.slice(0, 3).map((e) => `${e.where}: ${e.message}`).join(" | ");

const clean = run(original.course, original.lessons);
report(clean.errors.length === 0, "the unchanged data passes", `: ${messages(clean.errors)}`);

for (const [name, change, expected, where] of cases) {
  const { course, lessons } = structuredClone(original);
  try {
    change(course, lessons);
  } catch (e) {
    report(false, name, `: the case itself threw: ${e.message}`);
    continue;
  }
  try {
    const { errors } = run(course, lessons);
    if (expected === null) report(errors.length === 0, name, `: ${messages(errors)}`);
    else report(errors.some((e) => e.message.includes(expected) && e.where === where), name, `: wanted "${expected}" in ${where}, got ${messages(errors) || "no errors"}`);
  } catch (e) {
    report(false, name, `: validator threw: ${e.message}`);
  }
}

// ---- warnings ----
const warned = (change) => {
  const { course, lessons } = structuredClone(original);
  change(lessons);
  return run(course, lessons);
};
const hasWarning = (found, text) => found.warnings.some((w) => w.message.includes(text));
report(hasWarning(warned((l) => l["say-hello"].check.forEach((q) => { q.answer = 0; })), "all three answers are option 0"), "warns when all answers are the same");
const gone = warned((l) => { l.names.trace[3].vars.pop(); });
report(hasWarning(gone, `the box "count" is gone`) && gone.errors.length === 0, "warns when a box disappears early");

// ---- rough data: nothing may throw, and the safety net must never be needed ----
const JUNK = [null, undefined, 0, -1, 1.5, true, "", "x", "`", [], [null], [1], {}, { a: 1 }, "__proto__", "constructor", ["toString"]];
const paths = (value, at = []) =>
  value !== null && typeof value === "object" ? Object.entries(value).flatMap(([k, v]) => [[...at, k], ...paths(v, [...at, k])]) : [];

function survives(course, lessons, options = { conceptSlugs, problemSlugs }) {
  try {
    const found = checkCourse(course, lessons, options);
    if (!Array.isArray(found.errors) || !Array.isArray(found.warnings)) return "no lists came back";
    const net = found.errors.find((e) => e.message.startsWith("could not be checked"));
    return net ? `${net.where}: ${net.message}` : null;
  } catch (e) {
    return `threw: ${e.message}`;
  }
}

// Every place of one file gets every junk value (undefined also stands for a removed field).
// Only the lessons in "lessons" are checked with it: all of them, thousands of times, would take minutes.
function fuzz(file, value, lessons, put) {
  const copy = structuredClone(value);
  let runs = 0;
  let bad = null;
  const attempt = (content, what) => {
    runs += 1;
    const { course, lessons: files } = put(content, lessons);
    const why = survives(course, files);
    if (why) bad ??= `${what}: ${why}`;
  };
  for (const at of paths(value)) {
    const parent = at.slice(0, -1).reduce((o, key) => o[key], copy);
    const before = parent[at.at(-1)];
    for (const junk of JUNK) {
      parent[at.at(-1)] = structuredClone(junk);
      attempt(copy, `${at.join(".")} = ${JSON.stringify(junk)}`);
    }
    parent[at.at(-1)] = before;
  }
  for (const junk of JUNK) attempt(structuredClone(junk), JSON.stringify(junk));
  report(bad === null, `${file}: rough values never throw (${runs} runs)`, `: ${bad}`);
  report(JSON.stringify(copy) === JSON.stringify(value), `${file}: is whole again after the rough values`);
  return runs;
}

const few = Object.fromEntries(["say-hello", "receipt"].map((id) => [id, original.lessons[id]]));
let roughRuns = fuzz("course.json", original.course, few, (course, lessons) => ({ course, lessons }));
for (const [id, lesson] of Object.entries(original.lessons)) {
  roughRuns += fuzz(`${id}.json`, lesson, {}, (content) => ({ course: original.course, lessons: { [id]: content } }));
}
for (const junk of JUNK) {
  for (const [name, args] of [
    ["course", [junk, original.lessons]],
    ["lessons", [original.course, junk]],
    ["both", [junk, junk]],
    ["options", [original.course, original.lessons, junk]],
    ["slugs", [original.course, original.lessons, { conceptSlugs: junk, problemSlugs: junk }]],
    ["a listed id without content", [original.course, { "say-hello": junk }]],
  ]) {
    const bad = survives(...args);
    report(bad === null, `rough ${name} ${JSON.stringify(junk)}`, `: ${bad}`);
  }
}

// ---- Learn DSA: the same rules, and a few of its own ----
const dsa = {
  course: json("dsa", "course.json"),
  lessons: Object.fromEntries(names("dsa", "lessons").map((id) => [id, json("dsa", "lessons", `${id}.json`)])),
};
const PAY = "pay-with-memory";
for (const [name, change, expected] of [
  ["is correct", () => {}, null],
  ["slow may be left out", (c, l) => { delete l[PAY].slow; }, null],
  ["when may be left out", (c, l) => { delete l[PAY].when; }, null],
  ["cost is missing", (c, l) => { delete l[PAY].cost; }, "cost"],
  ["a cost with two sizes", (c, l) => { l[PAY].cost.sizes.pop(); }, `"sizes"`],
  ["a cost row with a number", (c, l) => { l[PAY].cost.rows[0].counts[0] = 55; }, "must be a number written like"],
  ["a cost without commas", (c, l) => { l[PAY].cost.rows[0].counts[1] = "500500"; }, "must be a number written like"],
  ["a family without O", (c, l) => { l[PAY].cost.rows[0].time = "n"; }, `must look like "O(n)"`],
  ["an unknown field in a row", (c, l) => { l[PAY].cost.rows[0].space = "O(1)"; }, `unknown field "space"`],
  ["slow without output", (c, l) => { delete l[PAY].slow.output; }, `"output"`],
  ["when is empty", (c, l) => { l[PAY].when = ""; }, `"when"`],
  ["an unknown problem", (c, l) => { l["where-was-it"].solve.slug = "no-such-problem"; }, "there is no problem"],
  ["a problem without a text", (c, l) => { delete l["where-was-it"].solve.text; }, `"text"`],
  ["solve may be left out", (c, l) => { delete l["where-was-it"].solve; }, null],
  ["an unknown marker", (c, l) => { l["from-both-ends"].markers = ["middle"]; }, `"markers": no step has a box`],
  ["markers may be left out", (c, l) => { delete l["from-both-ends"].markers; }, null],
  ["a trace without depth", (c, l) => { delete l.recursion.trace[3].depth; }, `needs "depth", the number of open calls`],
  ["depth without recursion", (c, l) => { l["a-stack"].trace[1].depth = 1; }, `"depth" is only for a program with a function that calls itself`],
  ["a box that points to no node", (c, l) => { l["chain-of-nodes"].trace[1].vars[0].node = 7; }, `"node" 7 is not the number of a node`],
  ["an arrow to no node", (c, l) => { l["chain-of-nodes"].trace[1].nodes.chain[0][1] = 9; }, `node 0 must be a value and the number of the next node`],
  ["a tree node with one arrow", (c, l) => { l["a-tree"].trace[2].nodes.tree[0].pop(); }, `node 0 must be a value and the numbers of two nodes`],
  ["cost in a project", (c, l) => { l["step-race"].cost = l[PAY].cost; }, `unknown field "cost"`],
  ["needs is missing", (c) => { delete c.stages[0].needs; }, `"needs"`],
  ["pages do not belong here", (c) => { c.stages[0].pages = []; }, `unknown field "pages"`],
]) {
  const copy = structuredClone(dsa);
  change(copy.course, copy.lessons);
  const { errors } = checkCourse(copy.course, copy.lessons, { problemSlugs, dsa: true });
  const ok = expected === null ? errors.length === 0 : errors.some((e) => e.message.includes(expected));
  report(ok, `dsa: ${name}`, `: ${JSON.stringify(errors.slice(0, 3))}`);
}
{
  const { errors } = checkCourse(original.course, { ...original.lessons, "say-hello": { ...original.lessons["say-hello"], cost: dsa.lessons[PAY].cost } }, { conceptSlugs, problemSlugs });
  report(errors.some((e) => e.message.includes(`unknown field "cost"`)), "dsa: Learn Go has no cost", "");
}

console.log(`\n${total - failed} of ${total} checks passed (the rough data was tried ${roughRuns} times inside them).`);
process.exit(failed ? 1 : 0);
