// Breaks a correct "go test" concept one rule at a time and checks the right error appears.
// Usage: node scripts/test-validate-tests.js
// It breaks copies of data/concepts/go-test.json and, for examples and checks of numbers, integers.json.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkTestContent } from "./validate-tests.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const load = (name) => JSON.parse(fs.readFileSync(path.join(root, "data", "concepts", name), "utf8"));
const original = load("go-test.json");
const integers = load("integers.json");
const writers = load("dependency-injection.json");
const spies = load("mocking.json");
const servers = load("race-websites.json");

function run(d) {
  const errors = [];
  checkTestContent(d, (m) => errors.push(m));
  return errors;
}

// The stages of the sample: A and AG are "go test" (red, green), B/BG/BR build-failed, green, refactor,
// C and CG are "go test -v" with two subtests (red, green).
const stageAt = (r, s) => (d) => d.rounds[r].stages[s];
const A = stageAt(0, 0), AG = stageAt(0, 1), B = stageAt(1, 0), BG = stageAt(1, 1), BR = stageAt(1, 2), C = stageAt(2, 0), CG = stageAt(2, 1);
const last = (stage) => stage.steps[stage.steps.length - 1];
const each = (stage, from, to, f) => { for (let i = from; i <= to; i += 1) f(stage.steps[i], i); };
const dropLines = (stage, test) => each(stage, 0, stage.steps.length - 1, (s) => { s.output = s.output.filter((l) => !test(l)); });
const mapLines = (stage, f) => each(stage, 0, stage.steps.length - 1, (s) => { s.output = s.output.map(f); });
const renameTest = (stage, from, to, firstStep = 0) => each(stage, firstStep, stage.steps.length - 1, (s) => { s.tests.forEach((t) => { if (t.name === from) t.name = to; }); });
const cloneStage = (st, id, phase) => ({ ...structuredClone(st), id, phase: phase ?? st.phase });
const cloneRound = (r, n) => ({ ...structuredClone(r), stages: r.stages.map((s) => ({ ...structuredClone(s), id: `${s.id}-copy${n}` })) });
const project = () => ({ text: "What it does.", file: { name: "main.go", code: "package main\n" }, runs: [{ command: "go run .", output: "ok", meaning: "It works." }] });
const code = (stage) => stage.files[1];
const testFile = (stage) => stage.files[0];

// [name, change, text the error must contain (or null: no error at all)]
const cases = [
  // ---- the concept ----
  ["concept is null", () => null, "a test concept must be an object"],
  ["concept is a string", () => "go test", "a test concept must be an object"],
  ...["tour", "program", "traces", "guaranteed", "varies", "versions", "comparison"].map((key) => [
    `${key} is not allowed`, (d) => { d[key] = key === "traces" ? [] : "x"; }, `"${key}" is not used by a test concept`,
  ]),
  ["chapter missing", (d) => { delete d.chapter; }, `"chapter" must be an object`],
  ["chapter is a string", (d) => { d.chapter = "Hello, World"; }, `"chapter" must be an object`],
  ["chapter page empty", (d) => { d.chapter.page = ""; }, `chapter: "page" must be a non-empty string`],
  ["chapter url missing", (d) => { delete d.chapter.url; }, `chapter: "url" must start with`],
  ["chapter url on another site", (d) => { d.chapter.url = "https://example.com/hello-world"; }, `chapter: "url" must start with`],
  ["chapter url is only the start", (d) => { d.chapter.url = "https://quii.gitbook.io/learn-go-with-tests/"; }, `chapter: "url" must start with`],
  ["a project in place of a chapter", (d) => { delete d.chapter; d.project = project(); }, null],
  ["chapter and project together", (d) => { d.project = project(); }, `"chapter" and "project" cannot both be there`],
  ["project is a string", (d) => { delete d.chapter; d.project = "wordstat"; }, `"project" must be an object`],
  ["project without text", (d) => { delete d.chapter; d.project = project(); delete d.project.text; }, `project: "text" must be`],
  ["project without code", (d) => { delete d.chapter; d.project = project(); d.project.file.code = ""; }, `project: "file" needs a name and code`],
  ["project without runs", (d) => { delete d.chapter; d.project = project(); d.project.runs = []; }, `project: "runs" must be a non-empty array`],
  ["project run without output", (d) => { delete d.chapter; d.project = project(); delete d.project.runs[0].output; }, `project, run 1: "output" must be`],
  ["programNote is optional", (d) => { delete d.programNote; }, null],
  ["programNote empty", (d) => { d.programNote = ""; }, `"programNote" must be a non-empty string`],
  ["programNote is a number", (d) => { d.programNote = 3; }, `"programNote" must be a non-empty string`],
  ["reading missing", (d) => { delete d.reading; }, `"reading" must be a non-empty array`],
  ["reading empty", (d) => { d.reading = []; }, `"reading" must be a non-empty array`],
  ["reading is a string", (d) => { d.reading = "x"; }, `"reading" must be a non-empty array`],
  ["reading item is null", (d) => { d.reading[1] = null; }, "reading 2: must be an object"],
  ["reading text empty", (d) => { d.reading[0].text = ""; }, `reading 1: "text" must be a non-empty string`],
  ["reading meaning missing", (d) => { delete d.reading[2].meaning; }, `reading 3: "meaning" must be a non-empty string`],

  // ---- rounds ----
  ["rounds missing", (d) => { delete d.rounds; }, `"rounds" must be an array of 1 to 8`],
  ["rounds empty", (d) => { d.rounds = []; }, `"rounds" must be an array of 1 to 8`],
  ["rounds is an object", (d) => { d.rounds = {}; }, `"rounds" must be an array of 1 to 8`],
  ["eight rounds are fine", (d) => { d.rounds.push(cloneRound(d.rounds[0], 1), cloneRound(d.rounds[1], 2)); }, null],
  ["nine rounds", (d) => { d.rounds.push(cloneRound(d.rounds[0], 1), cloneRound(d.rounds[1], 2), cloneRound(d.rounds[0], 3)); }, `"rounds" must be an array of 1 to 8`],
  ["round is null", (d) => { d.rounds[0] = null; }, "round 1: must be an object"],
  ["round title missing", (d) => { delete d.rounds[1].title; }, `round 2: "title" must be a non-empty string`],
  ["round without stages", (d) => { d.rounds[1].stages = []; }, "round 2: \"stages\" must be an array of 1 to 4 stages"],
  ["round stages is a string", (d) => { d.rounds[1].stages = "x"; }, "1 to 4 stages"],
  ["four stages are fine", (d) => { d.rounds[2].stages.push(cloneStage(CG(d), "extra-1"), cloneStage(CG(d), "extra-2")); }, null],
  ["five stages", (d) => { d.rounds[2].stages.push(cloneStage(CG(d), "extra-1"), cloneStage(CG(d), "extra-2"), cloneStage(CG(d), "extra-3")); }, "1 to 4 stages"],

  // ---- a stage ----
  ["stage is null", (d) => { d.rounds[0].stages[1] = null; }, "round 1, stage 2: must be an object"],
  ["stage id missing", (d) => { delete A(d).id; }, `"id" must be a non-empty string`],
  ["stage id repeated in another round", (d) => { B(d).id = "r1-red"; }, `duplicate stage id "r1-red"`],
  ["stage phase unknown", (d) => { A(d).phase = "blue"; }, "phase must be one of red, green, refactor"],
  ["first stage of a round is green", (d) => { A(d).phase = "green"; }, "the first stage of a round cannot be green"],
  ["first stage of all is refactor", (d) => { A(d).phase = "refactor"; }, "a refactor stage must come after a green stage"],
  ["a round may start with a refactor after a green one", (d) => { d.rounds.length = 4; }, null],
  ["refactor straight after red", (d) => { AG(d).phase = "refactor"; }, "a refactor stage must come after a green stage"],
  ["refactor after refactor is fine", (d) => { d.rounds[1].stages.push(cloneStage(BR(d), "r2-refactor-2")); }, null],
  ["refactor after a try that passed is fine", (d) => { BG(d).phase = "try"; }, null],
  ["refactor after a try that failed", (d) => { A(d).phase = "try"; AG(d).phase = "refactor"; }, "a refactor stage must come after a green stage (or a try stage that passed)"],
  ["green after green is fine", (d) => { d.rounds[1].stages.push(cloneStage(BG(d), "r2-green-2")); }, null],
  ["stage note missing", (d) => { delete A(d).note; }, `"note" must be a non-empty string`],
  ["stage note 111 characters", (d) => { A(d).note = "x".repeat(111); }, "note is longer than 110"],
  ["stage note 110 characters is fine", (d) => { A(d).note = "x".repeat(110); }, null],
  ["command unknown", (d) => { A(d).command = "go build"; }, `command must be "go test" or "go test -v"`],
  ["command missing", (d) => { delete A(d).command; }, "command must be"],

  // ---- the two files ----
  ["files missing", (d) => { delete A(d).files; }, `"files" must hold exactly two files`],
  ["one file", (d) => { A(d).files.pop(); }, `"files" must hold exactly two files`],
  ["three files", (d) => { A(d).files.push({ name: "x.go", code: "package main" }); }, `"files" must hold exactly two files`],
  ["file is null", (d) => { A(d).files[1] = null; }, "file 2: must be an object"],
  ["file name missing", (d) => { delete code(A(d)).name; }, `"name" must be a non-empty string`],
  ["file code is empty", (d) => { code(A(d)).code = ""; }, `"code" must be a non-empty string`],
  ["test file name does not end in _test.go", (d) => { testFile(A(d)).name = "hello.go"; code(A(d)).name = "main.go"; }, "must end in _test.go"],
  ["code file name ends in _test.go", (d) => { code(A(d)).name = "other_test.go"; }, "must not end in _test.go"],
  ["both files have one name", (d) => { code(A(d)).name = testFile(A(d)).name; }, "both files are called"],
  ["Windows line ends", (d) => { testFile(A(d)).code = testFile(A(d)).code.replaceAll("\n", "\r\n"); }, "Windows line ends"],
  ["code line 85 wide", (d) => { code(A(d)).code += `\n// ${"x".repeat(82)}`; }, "is 85 characters wide"],
  ["code line 84 wide is fine", (d) => { code(A(d)).code += `\n// ${"x".repeat(81)}`; }, null],
  ["a tab counts as 4: 82 characters with a tab", (d) => { code(A(d)).code += `\n\t${"x".repeat(81)}`; }, "is 85 characters wide"],
  ["a tab counts as 4: 84 wide is fine", (d) => { code(A(d)).code += `\n\t${"x".repeat(80)}`; }, null],
  ["test file line too wide", (d) => { testFile(A(d)).code += `\n\t\t\t${"x".repeat(73)}`; }, "hello_test.go\", line 13: is 85 characters wide"],

  // ---- steps in general ----
  ["steps missing", (d) => { delete A(d).steps; }, `"steps" must be an array of at least 2 steps`],
  ["one step", (d) => { A(d).steps = [A(d).steps[0]]; }, "at least 2 steps"],
  ["step is null", (d) => { A(d).steps[3] = null; }, "step 4: must be an object"],
  ["explain missing", (d) => { delete A(d).steps[2].explain; }, `step 3: "explain" must be a non-empty string`],
  ["explain 111 characters", (d) => { A(d).steps[2].explain = "x".repeat(111); }, "explain is longer than 110"],
  ["explain 110 characters is fine", (d) => { A(d).steps[2].explain = "x".repeat(110); }, null],
  ["file is not one of the two", (d) => { A(d).steps[2].file = "other.go"; }, "file must be hello_test.go, hello.go or null"],
  ["file missing", (d) => { delete A(d).steps[2].file; }, "file must be hello_test.go, hello.go or null"],
  ["file null with a line", (d) => { A(d).steps[0].line = 1; }, "line must be null when file is null"],
  ["first step runs a line", (d) => { Object.assign(A(d).steps[0], { file: "hello_test.go", line: 1 }); }, "the first step must have file null"],
  ["last step runs a line", (d) => { Object.assign(last(A(d)), { file: "hello_test.go", line: 1 }); }, "the last step must have file null"],
  ["middle step with file null", (d) => { Object.assign(A(d).steps[6], { file: null, line: null }); }, "only the first and last step may have file null"],
  ["line is 0", (d) => { A(d).steps[2].line = 0; }, "line 0 is not a line of hello_test.go"],
  ["line beyond the file", (d) => { A(d).steps[2].line = 13; }, "line 13 is not a line of hello_test.go"],
  ["line beyond the code file", (d) => { A(d).steps[3].line = 12; }, "line 12 is not a line of hello.go"],
  ["line is a string", (d) => { A(d).steps[2].line = "6"; }, `line "6" is not a line of hello_test.go`],
  ["file set but line null", (d) => { A(d).steps[2].line = null; }, "line null is not a line of hello_test.go"],

  // ---- ending, phase and result ----
  ["last step without ending", (d) => { delete last(A(d)).ending; }, "the last step needs an \"ending\""],
  ["ending is a string", (d) => { last(A(d)).ending = "fail"; }, "the last step needs an \"ending\""],
  ["ending kind unknown", (d) => { last(A(d)).ending.kind = "crash"; }, "ending.kind must be one of pass, fail, build-failed"],
  ["ending on a middle step", (d) => { A(d).steps[5].ending = { kind: "fail" }; }, `only the last step has an "ending"`],
  ["red stage ends in pass", (d) => { last(A(d)).ending.kind = "pass"; }, "a red stage must end in fail or build-failed, not pass"],
  ["green stage ends in fail", (d) => { last(AG(d)).ending.kind = "fail"; }, "a green stage must end in pass, not fail"],
  ["green stage ends in build-failed", (d) => { last(AG(d)).ending.kind = "build-failed"; }, "a green stage must end in pass, not build-failed"],
  ["refactor stage ends in fail", (d) => { last(BR(d)).ending.kind = "fail"; }, "a refactor stage must end in pass, not fail"],

  // ---- tests ----
  ["tests missing", (d) => { delete A(d).steps[2].tests; }, `"tests" must be an array`],
  ["test is null", (d) => { A(d).steps[2].tests[0] = null; }, "test 1: must be an object"],
  ["test name missing", (d) => { delete A(d).steps[2].tests[0].name; }, `"name" must be a non-empty string`],
  ["test depth 2", (d) => { A(d).steps[2].tests[0].depth = 2; }, "depth must be 0 or 1"],
  ["test state unknown", (d) => { A(d).steps[2].tests[0].state = "paused"; }, "state must be one of running, waiting, done"],
  ["failed is a string", (d) => { A(d).steps[2].tests[0].failed = "yes"; }, "failed must be true or false when present"],
  ["failed false is fine", (d) => { A(d).steps[2].tests[0].failed = false; }, null],
  ["first test is a subtest", (d) => { C(d).steps[1].tests[0].depth = 1; }, "a subtest needs a test of depth 0 before it"],
  ["two tests running", (d) => { C(d).steps[2].tests[0].state = "running"; }, "more than one test is running"],
  ["a test disappears", (d) => { A(d).steps[3].tests = []; }, "a test disappeared"],
  ["a test changes its name", (d) => { A(d).steps[5].tests[0].name = "TestHallo"; }, `the name changed from "TestHello"`],
  ["two tests swap places", (d) => { const t = C(d).steps[10].tests; [t[1], t[2]] = [t[2], t[1]]; }, "the name changed from"],
  ["a test changes its depth", (d) => { C(d).steps[9].tests[1].depth = 0; }, "the depth changed from 1 to 0"],
  ["done goes back to running", (d) => { C(d).steps[10].tests[1].state = "running"; C(d).steps[10].tests[2].state = "waiting"; }, "was done in the step before, but is running now"],
  ["failed goes away", (d) => { delete A(d).steps[8].tests[0].failed; }, "was failed in the step before, but is not failed now"],
  ["failed goes away (false)", (d) => { A(d).steps[8].tests[0].failed = false; }, "was failed in the step before, but is not failed now"],
  ["done and passed becomes failed", (d) => { C(d).steps[17].tests[1].failed = true; }, "was done and passed in the step before, but is failed now"],
  ["parent not waiting while a subtest runs", (d) => { C(d).steps[3].tests[0].state = "running"; }, "has a subtest that is not done, so it must be waiting"],
  ["parent done while a subtest runs", (d) => { C(d).steps[3].tests[0].state = "done"; }, "has a subtest that is not done, so it must be waiting"],
  ["parent waits with all subtests done", (d) => { C(d).steps[9].tests[0].state = "waiting"; }, "is waiting, but it has no subtest that is not done"],
  ["parent waits without any subtest", (d) => { A(d).steps[2].tests[0].state = "waiting"; }, "is waiting, but it has no subtest that is not done"],
  ["subtest failed, parent not", (d) => { delete C(d).steps[17].tests[0].failed; }, `a subtest of "TestHello" failed, so "TestHello" must be failed too`],
  ["new test in the code file", (d) => { Object.assign(C(d).steps[2], { file: "hello.go", line: 5 }); }, "a new test may only appear in a step in hello_test.go"],
  ["new test in a step with no file", (d) => { Object.assign(A(d).steps[0], { tests: [{ name: "TestHello", depth: 0, state: "running" }] }); }, "a new test may only appear in a step in hello_test.go"],
  ["new test not named on its line", (d) => { renameTest(A(d), "TestHello", "TestHallo", 1); }, `named in quotes or as "func TestHallo("`],
  ["new subtest not named on its line", (d) => { renameTest(C(d), "saying hello to people", "saying goodbye", 2); }, `named in quotes or as "func saying goodbye("`],
  ["failed turns true on a line without t.Error", (d) => { C(d).steps[16].tests[2].failed = true; }, "turns failed in a step whose line has no t.Error or t.Fatal"],
  ["failed may turn true on a t.Fatal line", (d) => {
    // the same run, but with t.Fatalf on the failing line
    const t = C(d); t.files[0].code = t.files[0].code.replace("\t\t\tt.Errorf(\"got %q want %q\", got, want)\n\t\t}\n\t})\n}", "\t\t\tt.Fatalf(\"got %q want %q\", got, want)\n\t\t}\n\t})\n}");
  }, null],

  // ---- compare ----
  ["compare missing", (d) => { delete A(d).steps[2].compare; }, `"compare" must be an object`],
  ["got is a number", (d) => { A(d).steps[2].compare.got = 3; }, "compare.got must be a string or null"],
  ["want is undefined", (d) => { delete A(d).steps[2].compare.want; }, "compare.want must be a string or null"],
  ["result unknown", (d) => { A(d).steps[6].compare.result = "maybe"; }, "compare.result must be same or different"],
  ["result without got", (d) => { A(d).steps[2].compare.result = "same"; }, "compare.result needs both got and want"],
  ["result says same, values differ", (d) => { A(d).steps[6].compare.result = "same"; }, `compare.result says "same"`],
  ["result says different, values equal", (d) => { AG(d).steps[6].compare.result = "different"; }, `compare.result says "different"`],
  ["got set on a line without got :=", (d) => { each(A(d), 1, 3, (s) => { s.compare.got = "hello world"; }); }, `compare.got is set in a step whose line has no "got :=" or "got ="`],
  ["want set on a line without want :=", (d) => { A(d).steps[4].compare.want = "Hello, world"; }, `compare.want is set in a step whose line has no "want :=" or "want ="`],
  ["want value not in quotes on its line", (d) => { each(A(d), 5, 9, (s) => { s.compare.want = "Hello, wurld"; }); }, "does not appear in quotes on its line"],
  ["got = counts like got :=", (d) => { testFile(A(d)).code = testFile(A(d)).code.replace("got := Hello()", "got = Hello()"); }, null],
  ["got changes to another value", (d) => { A(d).steps[7].compare.got = "hello wurld"; }, `compare.got changed from "hello world" to "hello wurld"`],
  ["got goes back to null", (d) => { A(d).steps[6].compare.got = null; }, "compare.got went back to null, but no test starts in this step"],
  ["want goes back to null", (d) => { A(d).steps[6].compare.want = null; }, "compare.want went back to null, but no test starts in this step"],

  // ---- call ----
  ["call is a string", (d) => { A(d).steps[2].call = "Hello()"; }, `"call" must be an object`],
  ["call text empty", (d) => { A(d).steps[2].call.text = ""; }, "call.text must be a non-empty string"],
  ["call line is 0", (d) => { each(A(d), 2, 3, (s) => { s.call.line = 0; }); }, "call.line must be a line of hello_test.go"],
  ["call line beyond the test file", (d) => { A(d).steps[2].call.line = 13; }, "call.line must be a line of hello_test.go"],
  ["call text not on its line", (d) => { each(A(d), 2, 3, (s) => { s.call.text = "Hellp()"; }); }, `call.text "Hellp()" is not on line 6 of hello_test.go`],
  ["call on another test line", (d) => { A(d).steps[1].call = { text: "Hello()", line: 6 }; }, `"call" is only allowed while hello.go runs or on line 6 of hello_test.go`],
  ["call in the step with no file", (d) => { A(d).steps[0].call = { text: "Hello()", line: 6 }; }, `"call" is only allowed while hello.go runs or on line 6 of hello_test.go`],
  ["no call while the code runs", (d) => { delete A(d).steps[3].call; }, `a step in hello.go needs a "call"`],
  ["returned empty", (d) => { A(d).steps[3].call.returned = ""; }, "call.returned must be a non-empty string"],
  ["returned in a test file step", (d) => { A(d).steps[2].call.returned = "\"x\""; }, "call.returned is only allowed in a step on a line of hello.go that has \"return\""],
  ["returned on a line without return", (d) => { C(d).steps[4].call.returned = "\"Hello, Chris\""; }, "call.returned is only allowed in a step on a line of hello.go that has \"return\""],
  ["step after returned is on another line", (d) => { A(d).steps[4].line = 7; }, `the step after "returned" must be on line 6 of hello_test.go`],
  ["step after returned is in the code file", (d) => { Object.assign(A(d).steps[4], { file: "hello.go", line: 6 }); A(d).steps[4].call = { text: "Hello()", line: 6 }; }, `the step after "returned" must be on line 6 of hello_test.go`],
  ["got is not what returned", (d) => { A(d).steps[3].call.returned = "\"hello wurld\""; }, `compare.got must be the answer "hello wurld" the step before returned`],
  ["got is null after returned", (d) => { C(d).steps[6].compare.got = null; }, "compare.got must be the answer"],

  // ---- notes ----
  ["notes missing", (d) => { delete A(d).steps[4].notes; }, `"notes" must be an array`],
  ["note is null", (d) => { A(d).steps[4].notes[0] = null; }, "note 1: must be an object"],
  ["note file unknown", (d) => { A(d).steps[4].notes[0].file = "x.go"; }, "file must be hello_test.go or hello.go"],
  ["note line is 0", (d) => { A(d).steps[4].notes[0].line = 0; }, "is not a line of hello_test.go"],
  ["note line beyond the file", (d) => { A(d).steps[4].notes[0].line = 13; }, "line 13 is not a line of hello_test.go"],
  ["note line in the code file is checked there", (d) => { A(d).steps[4].notes[0].file = "hello.go"; A(d).steps[4].notes[0].line = 12; }, "line 12 is not a line of hello.go"],
  ["note tone unknown", (d) => { A(d).steps[4].notes[0].tone = "blue"; }, "tone must be one of var, true, false"],
  ["note text empty", (d) => { A(d).steps[4].notes[0].text = ""; }, `"text" must be a non-empty string`],
  ["two notes on one line", (d) => { A(d).steps[4].notes.push({ ...A(d).steps[4].notes[0], text: "again" }); }, "a second note on line 6 of hello_test.go"],
  ["same line in the two files is fine", (d) => { A(d).steps[4].notes.push({ file: "hello.go", line: 6, text: "x", tone: "var" }); }, null],

  // ---- output ----
  ["output missing", (d) => { delete A(d).steps[2].output; }, `"output" must be an array of strings`],
  ["output line is a number", (d) => { A(d).steps[2].output = [3]; }, `"output" must be an array of strings`],
  ["output shrinks", (d) => { last(A(d)).output = last(A(d)).output.slice(1); }, "output must only grow"],
  ["an earlier output line changes", (d) => { last(A(d)).output[0] = "--- FAIL: TestHellp (0.00s)"; }, "output must only grow, but line 1 is different"],
  ["tab written as backslash t", (d) => { last(A(d)).output[4] = "FAIL\\texample/lgwt/hello\\t0.398s"; }, "tabs must be real tab characters"],

  // ---- what the last step says ----
  ["pass without a PASS line", (d) => { last(AG(d)).output[0] = "Pass"; }, "a pass must have the line PASS as one of its last two lines"],
  ["pass with PASS in the second last line is fine", (d) => { last(AG(d)).output = ["PASS", last(AG(d)).output[1]]; }, null],
  ["pass whose last line is not ok", (d) => { last(AG(d)).output[1] = "ok example/lgwt/hello 0.400s"; }, `a pass must end with a line "ok", a tab and the package`],
  ["pass whose last line is ok with no package", (d) => { last(AG(d)).output[1] = "ok\t"; }, `a pass must end with a line "ok", a tab and the package`],
  ["pass with a failed test", (d) => { each(AG(d), 7, 8, (s) => { s.tests[0].failed = true; }); }, "a pass cannot have a failed test"],
  ["test not done in the last step", (d) => { last(AG(d)).tests[0].state = "running"; }, "every test must be done in the last step"],
  ["fail whose last line is not FAIL", (d) => { last(A(d)).output = last(A(d)).output.slice(0, 4); }, "a fail must end with a line that starts with FAIL"],
  ["fail without a --- FAIL line", (d) => { dropLines(A(d), (l) => l.startsWith("--- FAIL")); }, `no "--- FAIL: TestHello" line for the failed test`],
  ["fail line points to a line without t.Error", (d) => { mapLines(A(d), (l) => l.replace("hello_test.go:10:", "hello_test.go:9:")); }, "points to line 9 of hello_test.go, which has no t.Error or t.Fatal"],
  ["fail line points beyond the file", (d) => { mapLines(A(d), (l) => l.replace("hello_test.go:10:", "hello_test.go:99:")); }, "points to line 99 of hello_test.go"],
  ["fail with no failed test", (d) => { each(A(d), 0, 9, (s) => s.tests.forEach((t) => { delete t.failed; })); }, "a fail needs at least one failed test"],
  ["build-failed whose last line is not [build failed]", (d) => { last(B(d)).output[4] = "FAIL\texample/lgwt/hello"; }, "must end with a line that ends in [build failed]"],
  ["build-failed that started a test", (d) => { B(d).steps[1].tests = [{ name: "TestHello", depth: 0, state: "running" }]; }, "a build-failed stage cannot have started a test"],
  ["build-failed that set got", (d) => { each(B(d), 1, 2, (s) => { s.compare.got = "x"; }); }, "a build-failed stage cannot set got or want"],
  ["build-failed that has a result", (d) => { each(B(d), 1, 2, (s) => { s.compare.result = "same"; }); }, "a build-failed stage cannot set got or want"],

  // ---- go test and go test -v ----
  ["go test prints === RUN", (d) => { each(A(d), 8, 9, (s) => { s.output.unshift("=== RUN   TestHello"); }); }, `without -v does not print "=== RUN" lines`],
  ["go test prints --- PASS", (d) => { last(AG(d)).output.unshift("--- PASS: TestHello (0.00s)"); }, `without -v does not print "--- PASS" lines`],
  ["go test -v misses a === RUN line when the subtest starts", (d) => { C(d).steps[2].output = C(d).steps[2].output.slice(0, 1); }, `the test "saying hello to people" starts here, so the output needs the line "=== RUN   TestHello/saying_hello_to_people"`],
  ["go test -v misses the === RUN line of the second subtest", (d) => { C(d).steps[10].output = C(d).steps[10].output.slice(0, 2); }, `output needs the line "=== RUN   TestHello/empty_name_says_World"`],
  ["go test -v misses the === RUN line of the first test", (d) => { dropLines(C(d), (l) => l === "=== RUN   TestHello"); }, `output needs the line "=== RUN   TestHello"`],
  ["=== RUN line with the wrong name", (d) => { mapLines(C(d), (l) => l.replace("=== RUN   TestHello/saying_hello_to_people", "=== RUN   TestHello/saying hello to people")); }, `output needs the line "=== RUN   TestHello/saying_hello_to_people"`],
  ["go test -v misses a --- PASS line", (d) => { each(CG(d), 21, 22, (s) => { s.output = s.output.filter((l) => !l.includes("--- PASS: TestHello/saying_hello_to_people")); }); }, "no result line for TestHello/saying_hello_to_people"],
  ["go test -v prints --- FAIL for a passed test", (d) => { each(CG(d), 21, 22, (s) => { s.output = s.output.map((l) => l.replace("--- PASS: TestHello/saying_hello_to_people", "--- FAIL: TestHello/saying_hello_to_people")); }); }, `has "--- FAIL: TestHello/saying_hello_to_people" for TestHello/saying_hello_to_people, which passed`],
  ["go test -v prints --- PASS for a failed test", (d) => { each(C(d), 19, 20, (s) => { s.output = s.output.map((l) => l.replace("--- FAIL: TestHello/empty_name_says_World", "--- PASS: TestHello/empty_name_says_World")); }); }, `no "--- FAIL: TestHello/empty_name_says_World" line for the failed test`],
  ["go test -v: a test that passed has a --- FAIL line", (d) => { each(C(d), 17, 20, (s) => { delete s.tests[2].failed; }); }, "which passed"],
];

// ---- wrong types must be reported, never thrown ----
// Every few values of the sample are replaced by something of the wrong type, one at a time.
// ---- rounds, helpers and skipped steps (the later rounds of go-test.json) ----
const H0 = stageAt(3, 0), NOHELP = stageAt(3, 1), HELP = stageAt(3, 2), CALLS = stageAt(4, 1), S = stageAt(4, 2), SW = stageAt(5, 2);
const skips = (stage) => stage.steps.find((s) => s.skipped && s.tests.length > 2);
cases.push(
  ["round date missing is fine", (d) => { delete d.rounds[0].date; }, null],
  ["round date is not a date", (d) => { d.rounds[0].date = "2026-02-31"; }, `round 1: "date" must be a real date`],
  ["updatedOn is not a date", (d) => { d.updatedOn = "17 Dec"; }, `"updatedOn" must be a real date`],
  ["updatedOn is optional", (d) => { delete d.updatedOn; }, null],
  ["commit is not a hash", (d) => { H0(d).commit = "latest"; }, `"commit" must be a commit hash`],
  ["label empty", (d) => { HELP(d).label = ""; }, `"label" must be 1 to 20 characters`],
  ["label too long", (d) => { HELP(d).label = "x".repeat(21); }, `"label" must be 1 to 20 characters`],
  ["label is optional", (d) => { delete HELP(d).label; }, null],
  ["focus unknown", (d) => { HELP(d).focus = "code"; }, `"focus" must be "test"`],
  ["an experiment may pass", (d) => { H0(d).phase = "try"; }, null],
  ["names without want", (d) => { A(d).names = { got: "got" }; }, `"names" needs got and want`],
  ["names that the test does not use", (d) => { A(d).names = { got: "sum", want: "expected" }; }, `compare.got is set in a step whose line has no "sum :="`],

  ["skipped is false", (d) => { S(d).steps[3].skipped = false; }, "skipped must be true when present"],
  ["the go test tool skips lines", (d) => { S(d).steps[0].skipped = true; }, "a step of the go test tool cannot skip lines"],
  ["several tests at once without skipping", (d) => { delete skips(S(d)).skipped; }, "a new test must be named in quotes"],
  ["a skipping step still needs the start of every test", (d) => { mapLines(S(d), (l) => l.replace("=== RUN   TestHello/empty", "=== RUN   TestHello/full")); }, "so the output needs the line"],
  ["a skipping step cannot fail a test", (d) => { const i = S(d).steps.indexOf(skips(S(d))); each(S(d), i, S(d).steps.length - 1, (s) => { s.tests[0].failed = true; s.tests[1].failed = true; }); }, "turns failed in a step whose line has no t.Error"],

  ["waits is empty", (d) => { SW(d).steps.find((s) => s.waits).waits = []; }, `"waits" must be a non-empty array`],
  ["waits for a line that does not exist", (d) => { SW(d).steps.find((s) => s.waits).waits[0].line = 99; }, "line 99 is not a line of hello.go"],
  ["waits in another file", (d) => { SW(d).steps.find((s) => s.waits).waits[0].file = "main.go"; }, "wait 1: file must be hello_test.go or hello.go"],
  ["waits item is null", (d) => { SW(d).steps.find((s) => s.waits).waits[0] = null; }, "wait 1: must be an object"],
  ["the line that runs cannot wait", (d) => { const s = SW(d).steps.find((x) => x.waits); s.waits[0].line = s.line; }, "so it cannot wait"],

  ["with t.Helper() the message names the calling line", (d) => { mapLines(HELP(d), (l) => l.replace("hello_test.go:10:", "hello_test.go:8:")); }, "which has no t.Error or t.Fatal and calls no helper"],
  ["without t.Helper() the calling line is wrong", (d) => { mapLines(NOHELP(d), (l) => l.replace("hello_test.go:22:", "hello_test.go:10:")); }, "which has no t.Error or t.Fatal and calls no helper"],
  ["a compiler message in the code file needs no call", (d) => { d.rounds = [d.rounds[0], { title: "x", stages: [CALLS(d)] }]; }, null],
  ["a normal step in the code file needs a call", (d) => { delete S(d).steps.find((s) => s.file === "hello.go").call; }, `a step in hello.go needs a "call"`],
);

// ---- integers.json: numbers, other names than got and want, two checks in one test, and an example ----
const U = stageAt(0, 0), STUB = stageAt(0, 1), BOTH = stageAt(1, 1), SEVEN = stageAt(2, 0), SIX = stageAt(2, 1);
const at = (stage, line, nth = 0) => stage.steps.filter((s) => s.file === "adder_test.go" && s.line === line)[nth];
const intCases = [
  ["a number must be on its line", (d) => { const i = STUB(d).steps.indexOf(at(STUB(d), 7)); each(STUB(d), i, STUB(d).steps.length - 1, (s) => { s.compare.want = "5"; }); }, "compare.want \"5\" does not appear in quotes on its line"],
  ["a second check may give sum a new value", (d) => d, null],
  ["4.0 on the line may show as 4, as %g prints it", (d) => { testFile(STUB(d)).code = testFile(STUB(d)).code.replace("expected := 4", "expected := 4.0"); }, null],
  ["4.5 on the line is not 4", (d) => { testFile(STUB(d)).code = testFile(STUB(d)).code.replace("expected := 4", "expected := 4.5"); }, "compare.want \"4\" does not appear in quotes on its line"],
  ["a slice []int{4} shows as [4], as %v prints it", (d) => { testFile(STUB(d)).code = testFile(STUB(d)).code.replace("expected := 4", "expected := []int{4}"); const i = STUB(d).steps.indexOf(at(STUB(d), 7)); each(STUB(d), i, STUB(d).steps.length - 1, (x) => { x.compare.want = "[4]"; }); }, null],
  ["a conversion Metres(4) shows as 4", (d) => { testFile(STUB(d)).code = testFile(STUB(d)).code.replace("expected := 4", "expected := Metres(4)"); const i = STUB(d).steps.indexOf(at(STUB(d), 7)); each(STUB(d), i, STUB(d).steps.length - 1, (x) => { x.compare.want = "4"; }); }, null],
  ["a conversion with a String method shows its text", (d) => { testFile(STUB(d)).code = testFile(STUB(d)).code.replace("expected := 4", "expected := Metres(4)"); const i = STUB(d).steps.indexOf(at(STUB(d), 7)); each(STUB(d), i, STUB(d).steps.length - 1, (x) => { x.compare.want = "4 m"; }); }, null],
  ["a conversion with another number", (d) => { testFile(STUB(d)).code = testFile(STUB(d)).code.replace("expected := 4", "expected := Metres(4)"); const i = STUB(d).steps.indexOf(at(STUB(d), 7)); each(STUB(d), i, STUB(d).steps.length - 1, (x) => { x.compare.want = "5 m"; }); }, 'compare.want "5 m" does not appear'],
  ["a slice []int{4, 5} is not shown as [4]", (d) => { testFile(STUB(d)).code = testFile(STUB(d)).code.replace("expected := 4", "expected := []int{4, 5}"); const i = STUB(d).steps.indexOf(at(STUB(d), 7)); each(STUB(d), i, STUB(d).steps.length - 1, (x) => { x.compare.want = "[4]"; }); }, "compare.want \"[4]\" does not appear in quotes on its line"],
  ["sum changes on a line that does not set it", (d) => { const i = BOTH(d).steps.indexOf(at(BOTH(d), 17)); each(BOTH(d), i, BOTH(d).steps.length - 1, (s) => { s.compare.got = "1"; }); }, "compare.got changed from \"0\" to \"1\""],
  ["the answer must arrive in sum", (d) => { const s = at(STUB(d), 6, 1); s.compare.got = "3"; }, "compare.got must be the answer 0"],
  ["got may be the answer that just came back, on a line without sum :=", (d) => { const s = at(STUB(d), 6, 1); testFile(STUB(d)).code = testFile(STUB(d)).code.replace("sum := Add(2, 2)", "if Add(2, 2) != 4 {"); s.notes = []; }, null],
  ["got on a line without sum := must be the answer that came back", (d) => { const s = at(STUB(d), 6, 1); testFile(STUB(d)).code = testFile(STUB(d)).code.replace("sum := Add(2, 2)", "if Add(2, 2) != 4 {"); s.compare.got = "3"; each(STUB(d), STUB(d).steps.indexOf(s) + 1, STUB(d).steps.length - 1, (x) => { x.compare.got = "3"; }); }, "compare.got is set in a step whose line has no"],
  ["undefined name: no test may start", (d) => { U(d).steps[1].tests = [{ name: "TestIntegers", depth: 0, state: "running" }]; }, "a build-failed stage cannot have started a test"],
  ["an example fails at its Output comment only", (d) => { at(SEVEN(d), 26).tests[1].failed = true; }, "turns failed in a step whose line has no t.Error"],
  ["the Output comment says something else", (d) => { each(SEVEN(d), 7, 8, (s) => { s.compare.want = "8"; }); }, "compare.want \"8\" is not in the Output comment"],
  ["what an example printed is set on another line", (d) => { at(SIX(d), 25, 1).compare.got = "6"; }, "compare.got is set in a step whose line has no \"printed :=\""],
  ["an example needs its result line", (d) => { dropLines(SIX(d), (l) => l.startsWith("--- PASS: ExampleAdd")); }, "for ExampleAdd, which passed"],
  ["an example needs its start line", (d) => { dropLines(SIX(d), (l) => l.startsWith("=== RUN   ExampleAdd")); }, "so the output needs the line \"=== RUN   ExampleAdd\""],
];


// ---- benchmarks, panics, closure helpers and Output comments ----
// Two small made-up concepts (the real pages come later): one benchmark run and one panic run.
const frame = (slug, stage) => ({ ...structuredClone(original), slug, rounds: [{ title: slug, stages: [stage] }] });
const base = (o) => ({ explain: "x", file: null, line: null, tests: [], compare: { got: null, want: null }, notes: [], output: [], ...o });
const T = (name, state, more = {}) => ({ name, depth: 0, state, ...more });
const SUB = (name, state, more = {}) => ({ name, depth: 1, state, ...more });
const TAB = "\t";
const BENCH_OUT = ["goos: windows", "goarch: amd64", "pkg: example/lgwt/iteration", "cpu: Intel(R) Core(TM) i5-10300H CPU @ 2.50GHz",
  "BenchmarkRepeat-8" + TAB + "48983390" + TAB + "        22.46 ns/op" + TAB + "       8 B/op" + TAB + "       1 allocs/op"];
const benchStage = () => ({
  id: "bench", phase: "try", note: "Measure Repeat.", command: "go test -bench=. -benchmem",
  files: [
    { name: "repeat_test.go", code: 'package iteration\n\nimport "testing"\n\nfunc TestRepeat(t *testing.T) {\n\tgot := Repeat("a")\n\twant := "aaaaa"\n\n\tif got != want {\n\t\tt.Errorf("got %q want %q", got, want)\n\t}\n}\n\nfunc BenchmarkRepeat(b *testing.B) {\n\tfor b.Loop() {\n\t\tRepeat("a")\n\t}\n}' },
    { name: "repeat.go", code: 'package iteration\n\nfunc Repeat(c string) string {\n\treturn "aaaaa"\n}' },
  ],
  steps: [
    base({ explain: "go test builds the files, runs the tests, then the benchmarks." }),
    base({ file: "repeat_test.go", line: 5, tests: [T("TestRepeat", "running")] }),
    base({ file: "repeat_test.go", line: 12, tests: [T("TestRepeat", "done")] }),
    base({ file: "repeat_test.go", line: 14, tests: [T("TestRepeat", "done"), T("BenchmarkRepeat", "running")] }),
    base({ file: "repeat_test.go", line: 15, tests: [T("TestRepeat", "done"), T("BenchmarkRepeat", "running")] }),
    base({ file: "repeat_test.go", line: 18, tests: [T("TestRepeat", "done"), T("BenchmarkRepeat", "done", { measured: "22.46 ns/op, 8 B/op, 1 allocs/op" })], output: BENCH_OUT }),
    base({ tests: [T("TestRepeat", "done"), T("BenchmarkRepeat", "done", { measured: "22.46 ns/op, 8 B/op, 1 allocs/op" })], output: [...BENCH_OUT, "PASS", "ok  " + TAB + "example/lgwt/iteration" + TAB + "1.536s"], ending: { kind: "pass" } }),
  ],
});
const panicStage = () => {
  const dead = [T("TestSumAllTails", "done", { failed: true }), SUB("safely sum empty slices", "done", { failed: true, panicked: true })];
  const out = ["--- FAIL: TestSumAllTails (0.00s)", "    --- FAIL: TestSumAllTails/safely_sum_empty_slices (0.00s)",
    "panic: runtime error: slice bounds out of range [1:0] [recovered, repanicked]", "", "goroutine 13 [running]:", "exit status 2", "FAIL" + TAB + "example/lgwt/arrays" + TAB + "0.433s"];
  return {
    id: "panic", phase: "red", note: "A slice of an empty slice panics.", command: "go test",
    files: [
      { name: "sum_test.go", code: 'package arrays\n\nimport "testing"\n\nfunc TestSumAllTails(t *testing.T) {\n\tt.Run("safely sum empty slices", func(t *testing.T) {\n\t\tgot := SumAllTails([]int{})\n\t\tif got != 0 {\n\t\t\tt.Errorf("got %d want 0", got)\n\t\t}\n\t})\n}' },
      { name: "sum.go", code: "package arrays\n\nfunc SumAllTails(v []int) int {\n\treturn len(v[1:])\n}" },
    ],
    steps: [
      base({}),
      base({ file: "sum_test.go", line: 5, tests: [T("TestSumAllTails", "running")] }),
      base({ file: "sum_test.go", line: 6, tests: [T("TestSumAllTails", "waiting"), SUB("safely sum empty slices", "running")] }),
      base({ file: "sum_test.go", line: 7, tests: [T("TestSumAllTails", "waiting"), SUB("safely sum empty slices", "running")], call: { text: "SumAllTails([]int{})", line: 7 } }),
      base({ file: "sum.go", line: 4, tests: structuredClone(dead), call: { text: "SumAllTails([]int{})", line: 7 }, panic: true }),
      base({ tests: structuredClone(dead), output: out, ending: { kind: "fail" } }),
    ],
  };
};
const bench = frame("bench-fixture", benchStage());
const panic = frame("panic-fixture", panicStage());
const BS = (d) => d.rounds[0].stages[0];
const lastOf = (d) => last(BS(d));
const benchIn = (d, f) => each(BS(d), 5, 6, f); // the steps that hold the finished benchmark
const resultAt = (out) => out.findIndex((l) => l.startsWith("BenchmarkRepeat-"));
const wide = (d) => lastOf(d).output;

const benchCases = [
  ["bench: go test -bench=. without B/op is fine", (d) => {
    BS(d).command = "go test -bench=.";
    benchIn(d, (st) => { st.output = st.output.map((l) => l.startsWith("Benchmark") ? "BenchmarkRepeat-8" + TAB + "48983390" + TAB + "        22.46 ns/op" : l); st.tests[1].measured = "22.46 ns/op"; });
  }, null],
  ["bench: measured is optional", (d) => { benchIn(d, (st) => { delete st.tests[1].measured; }); }, null],
  ["bench: another number of processors is fine", (d) => { benchIn(d, (st) => { st.output = st.output.map((l) => l.replace("BenchmarkRepeat-8", "BenchmarkRepeat-12")); }); }, null],
  ["bench: a benchmark needs a -bench command", (d) => { BS(d).command = "go test"; }, "is a benchmark, which only runs in a stage whose command has -bench"],
  ["bench: a benchmark with go test -v is refused too", (d) => { BS(d).command = "go test -v"; }, "is a benchmark, which only runs in a stage whose command has -bench"],
  ["bench: unknown command still refused", (d) => { BS(d).command = "go test -bench"; }, "command must be"],
  ["bench: measured not in the result line", (d) => { benchIn(d, (st) => { st.tests[1].measured = "22.47 ns/op"; }); }, `measured says "22.47 ns/op", which is not in the result line`],
  ["bench: one part of measured is wrong", (d) => { benchIn(d, (st) => { st.tests[1].measured = "22.46 ns/op, 9 B/op"; }); }, `measured says "9 B/op"`],
  ["bench: measured with spaces collapsed", (d) => { benchIn(d, (st) => { st.tests[1].measured = "22.46   ns/op,8 B/op"; }); }, null],
  ["bench: measured is empty", (d) => { benchIn(d, (st) => { st.tests[1].measured = ""; }); }, `"measured" must be a non-empty string`],
  ["bench: measured on a test that is not a benchmark", (d) => { benchIn(d, (st) => { st.tests[0].measured = "1 ns/op"; }); }, `"measured" is only for a test whose name starts with Benchmark`],
  ["bench: measured while the benchmark still runs", (d) => { BS(d).steps[4].tests[1].measured = "22.46 ns/op"; }, `"measured" is only for a benchmark that is done and did not fail`],
  ["bench: measured on a failed benchmark", (d) => { benchIn(d, (st) => { st.tests[1].failed = true; }); }, `"measured" is only for a benchmark that is done and did not fail`],
  ["bench: no result line", (d) => { each(BS(d), 5, 6, (st) => { st.output = st.output.filter((l) => !l.startsWith("BenchmarkRepeat-")); }); }, "no result line for the benchmark BenchmarkRepeat"],
  ["bench: result line without the dash and number", (d) => { each(BS(d), 5, 6, (st) => { st.output = st.output.map((l) => l.replace("BenchmarkRepeat-8", "BenchmarkRepeat")); }); }, "no result line for the benchmark BenchmarkRepeat"],
  ["bench: the header needs goos", (d) => { each(BS(d), 5, 6, (st) => { st.output = st.output.filter((l) => !l.startsWith("goos: ")); }); }, `needs a line that starts with "goos: " before it`],
  ["bench: the header needs goarch", (d) => { each(BS(d), 5, 6, (st) => { st.output = st.output.filter((l) => !l.startsWith("goarch: ")); }); }, `needs a line that starts with "goarch: " before it`],
  ["bench: the header needs pkg", (d) => { each(BS(d), 5, 6, (st) => { st.output = st.output.filter((l) => !l.startsWith("pkg: ")); }); }, `needs a line that starts with "pkg: " before it`],
  ["bench: the header comes after the result", (d) => { each(BS(d), 5, 6, (st) => { const r = st.output.splice(resultAt(st.output), 1)[0]; st.output.unshift(r); }); }, `needs a line that starts with "goos: " before it`],
  ["bench: a failed benchmark still needs its --- FAIL line", (d) => { benchIn(d, (st) => { st.tests[1].failed = true; delete st.tests[1].measured; }); lastOf(d).ending.kind = "fail"; }, `no "--- FAIL: BenchmarkRepeat" line for the failed test`],
  ["bench: a failed benchmark with b.Fatal and its --- FAIL line is fine", (d) => {
    testFile(BS(d)).code = testFile(BS(d)).code.replace("\t\tRepeat(\"a\")", "\t\tb.Fatal(\"slow\")");
    BS(d).steps[4].line = 16; BS(d).steps[4].tests[1].failed = true;
    benchIn(d, (st) => { st.tests[1].failed = true; delete st.tests[1].measured; });
    each(BS(d), 5, 6, (st) => { st.output = ["--- FAIL: BenchmarkRepeat-8", "    repeat_test.go:16: slow"]; });
    lastOf(d).output.push("FAIL", "exit status 1", "FAIL" + TAB + "example/lgwt/iteration" + TAB + "0.2s");
    BS(d).steps[4].output = []; lastOf(d).ending.kind = "fail"; BS(d).phase = "try";
  }, null],
  ["bench: a failed benchmark whose line has no b.Fatal", (d) => {
    BS(d).steps[4].tests[1].failed = true; benchIn(d, (st) => { st.tests[1].failed = true; delete st.tests[1].measured; });
    each(BS(d), 5, 6, (st) => { st.output = ["--- FAIL: BenchmarkRepeat-8"]; });
    lastOf(d).output.push("FAIL", "FAIL" + TAB + "example/x" + TAB + "0.2s"); lastOf(d).ending.kind = "fail";
  }, "turns failed in a step whose line has no t.Error or t.Fatal"],
  ["bench: go test -bench does not print --- PASS", (d) => { lastOf(d).output.unshift("--- PASS: TestRepeat (0.00s)"); }, `without -v does not print "--- PASS" lines`],
];

const PS = (d) => d.rounds[0].stages[0];
const panicCases = [
  ["panic: the unchanged panic stage passes", (d) => d, null],
  ["panic: more than one panic step", (d) => { PS(d).steps[3].panic = true; }, "more than one panic step"],
  ["panic: not the second-to-last step", (d) => { PS(d).steps[4].panic = undefined; delete PS(d).steps[4].panic; PS(d).steps[3].panic = true; }, "the panic step must be the second-to-last step"],
  ["panic: the stage must end in fail", (d) => { lastOf(d).ending.kind = "pass"; }, "a stage with a panic must end in fail, not pass"],
  ["panic: the output needs a panic line", (d) => { lastOf(d).output = lastOf(d).output.filter((l) => !l.startsWith("panic: ")); }, `needs an output line that starts with "panic: "`],
  ["panic: a line that only contains panic: is not enough", (d) => { lastOf(d).output = lastOf(d).output.map((l) => l.replace(/^panic: /, "got panic: ")); }, `needs an output line that starts with "panic: "`],
  ["panic: false is refused", (d) => { PS(d).steps[4].panic = false; }, "panic must be true when present"],
  ["panic: a panic step has a file", (d) => { Object.assign(PS(d).steps[4], { file: null, line: null }); }, "so file cannot be null"],
  ["panic: a panic in the test file is fine", (d) => {
    const st = PS(d).steps; st[4].file = "sum_test.go"; st[4].line = 7; delete st[4].call;
  }, null],
  ["panic: a panic step needs a panicked test", (d) => { each(PS(d), 4, 5, (st) => { delete st.tests[1].panicked; }); }, `a panic step needs a test with "panicked": true`],
  ["panic: the test that was waiting must fail too", (d) => { delete PS(d).steps[4].tests[0].failed; }, "was waiting when the panic came, so it must be failed and done"],
  ["panic: the test that was running must be done", (d) => { PS(d).steps[4].tests[1].state = "running"; }, "so it must be failed and done in the panic step"],
  ["panic: panicked on a parent that was waiting", (d) => { each(PS(d), 4, 5, (st) => { st.tests[0].panicked = true; delete st.tests[1].panicked; }); }, "only the test that was running can panic"],
  ["panic: panicked is not a boolean", (d) => { PS(d).steps[4].tests[1].panicked = "yes"; }, "panicked must be true when present"],
  ["panic: panicked false is refused", (d) => { PS(d).steps[4].tests[1].panicked = false; }, "panicked must be true when present"],
  ["panic: panicked on a passed test", (d) => { PS(d).steps[4].tests[0].panicked = true; delete PS(d).steps[4].tests[0].failed; }, "a test that panicked must be failed and done"],
  ["panic: panicked before the panic step", (d) => { PS(d).steps[3].tests[1] = { ...PS(d).steps[3].tests[1], state: "done", failed: true, panicked: true }; }, "panicked is only allowed in the panic step or after it"],
  ["panic: panicked goes away in the last step", (d) => { delete lastOf(d).tests[1].panicked; }, "panicked in the step before, but not now"],
  ["panic: panicked in a stage without a panic step", (d) => { delete PS(d).steps[4].panic; }, "panicked is only allowed in the panic step or after it"],
  ["panic: without the flag, failing needs t.Error", (d) => { each(PS(d), 4, 5, (st) => { delete st.panic; delete st.tests[1].panicked; }); }, "turns failed in a step whose line has no t.Error or t.Fatal"],
  ["panic: a test that never started is not listed (fine)", (d) => d, null],
];

// closure helpers
const HELPS = (d) => d.rounds[3].stages[2];
const closure = "\tassertCorrectMessage := func(t testing.TB, a, b string) {";
const helperCases = [
  ["helper: a closure with t.Helper() takes the failure line", (d) => { testFile(HELPS(d)).code = testFile(HELPS(d)).code.replace("func assertCorrectMessage(t testing.TB, got, want string) {", closure); }, null],
  ["helper: a closure indented with spaces", (d) => { testFile(HELPS(d)).code = testFile(HELPS(d)).code.replace("func assertCorrectMessage(t testing.TB, got, want string) {", "    assertCorrectMessage := func(t testing.TB, a, b string) {").replace("\tt.Helper()", "    t.Helper()"); }, null],
  ["helper: a closure without t.Helper() is no helper", (d) => { testFile(HELPS(d)).code = testFile(HELPS(d)).code.replace("func assertCorrectMessage(t testing.TB, got, want string) {\n\tt.Helper()", closure + "\n\t// no helper call"); }, "which has no t.Error or t.Fatal and calls no helper"],
  ["helper: t.Helper() two lines below is no helper", (d) => { testFile(HELPS(d)).code = testFile(HELPS(d)).code.replace("func assertCorrectMessage(t testing.TB, got, want string) {\n\tt.Helper()", closure + "\n\t// first\n\tt.Helper()"); }, "which has no t.Error or t.Fatal and calls no helper"],
];

// Output comments of an example, in every spelling Go accepts
const SEVENS = (d) => d.rounds[2].stages[0];
const outputWith = (comment) => (d) => { testFile(SEVENS(d)).code = testFile(SEVENS(d)).code.replace("// Output: 7", comment); };
const outputCases = [
  ["output comment: // Output: (as before)", outputWith("// Output: 7"), null],
  ["output comment: //Output:", outputWith("//Output: 7"), null],
  ["output comment: // output:", outputWith("// output: 7"), null],
  ["output comment: //output:", outputWith("//output: 7"), null],
  ["output comment: // Unordered output:", outputWith("// Unordered output: 7"), null],
  ["output comment: //   OUTPUT:", outputWith("//   OUTPUT: 7"), null],
  ["output comment: // Outputs: is not one", outputWith("// Outputs: 7"), "turns failed in a step whose line has no t.Error"],
  ["output comment: // Result: is not one", outputWith("// Result: 7"), "turns failed in a step whose line has no t.Error"],
  ["output comment: want must be in a //output: comment", (d) => { outputWith("//output: 9")(d); }, "is not in the Output comment"],
];

function junkRuns(base) {
  const junk = [null, 7, "text", [], {}];
  const paths = [];
  const walk = (node, p) => {
    if (node === null || typeof node !== "object") return;
    for (const k of Object.keys(node)) { paths.push([...p, k]); walk(node[k], [...p, k]); }
  };
  walk(base, []);
  const stride = Math.max(1, Math.floor((paths.length * junk.length) / 4000));
  let runs = 0;
  let n = 0;
  for (const p of paths) {
    for (const j of junk) {
      n += 1;
      if (n % stride) continue;
      const d = structuredClone(base);
      let at = d;
      for (const k of p.slice(0, -1)) at = at[k];
      at[p[p.length - 1]] = structuredClone(j);
      runs += 1;
      try { run(d); } catch (e) { return { runs, bad: `${p.join(".")} = ${JSON.stringify(j)}: ${e.message}` }; }
      const gone = structuredClone(base);
      let g = gone;
      for (const k of p.slice(0, -1)) g = g[k];
      if (Array.isArray(g)) g.splice(Number(p[p.length - 1]), 1); else delete g[p[p.length - 1]];
      runs += 1;
      try { run(gone); } catch (e) { return { runs, bad: `${p.join(".")} removed: ${e.message}` }; }
    }
  }
  return { runs, bad: null };
}

let failed = 0;
let alsoOthers = 0;
const report = (ok, name, extra = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "pass" : "FAIL"} ${name}${extra}`);
};

// ---- mocking.json and dependency-injection.json: texts over several lines, durations, printing without a line end ----
const stageOf = (d, id) => d.rounds.flatMap((r) => r.stages).find((s) => s.id === id);
const wantFrom = (stage, now) => stage.steps.forEach((s) => { if (s.compare.want !== null) { s.compare.want = now; delete s.compare.result; } });
const spyCases = [
  ["a text over several lines with one line missing", (d) => wantFrom(stageOf(d, "m2-slow"), "3\\n2\\nGo!"), "does not appear in quotes on its line"],
  ["5 * time.Second is not shown as 6s", (d) => wantFrom(stageOf(d, "m4-green"), "6s"), 'compare.want "6s" does not appear in quotes'],
];
const writerCases = [
  ["a printed line without an end changes its start", (d) => { const s = stageOf(d, "d-red").steps; s.forEach((x) => { if (x.output.length === 2 && x.output[1] === "Hello, Chris") x.output[1] = "Hello, Chros"; }); }, "output must only grow, but line 2 is different"],
];
const serverCases = [
  ["a server address that is not on this computer", (d) => wantFrom(stageOf(d, "s-select"), "http://example.com"), 'compare.want "http://example.com" does not appear in quotes'],
];
const extra = [...serverCases.map((c) => [...c, servers]), ...spyCases.map((c) => [...c, spies]), ...writerCases.map((c) => [...c, writers]), ...benchCases.map((c) => [...c, bench]), ...panicCases.map((c) => [...c, panic]), ...helperCases.map((c) => [...c, original]), ...outputCases.map((c) => [...c, integers])];
let total = 7;
for (const base of [original, integers, bench, panic, writers, spies, servers]) {
  const clean = run(structuredClone(base));
  report(clean.length === 0, `the unchanged data (${base.slug}.json) passes`, clean.length ? `: ${clean.slice(0, 5).join(" | ")}` : "");
}
for (const [name, change, expected, base] of [...cases.map((c) => [...c, original]), ...intCases.map((c) => [...c, integers]), ...extra]) {
  total += 1;
  let copy = structuredClone(base);
  let errors;
  try {
    const replaced = change(copy);
    if (replaced !== undefined) copy = replaced;
    errors = run(copy);
  } catch (e) {
    report(false, name, `: validator threw: ${e.message}`);
    continue;
  }
  if (expected === null) { report(errors.length === 0, name, errors.length ? `: ${errors.slice(0, 3).join(" | ")}` : ""); continue; }
  const hit = errors.some((m) => m.includes(expected));
  if (hit && errors.length > 1) alsoOthers += 1;
  report(hit, name, hit ? (errors.length > 1 ? ` (+${errors.length - 1} more)` : "") : `: wanted "${expected}", got ${errors.length ? errors.slice(0, 3).join(" | ") : "no errors"}`);
}
for (const base of [original, integers, bench, panic]) {
  total += 1;
  const fuzz = junkRuns(base);
  report(fuzz.bad === null, `${base.slug}.json: wrong types and removed values never throw (${fuzz.runs} runs)`, fuzz.bad ? `: ${fuzz.bad}` : "");
}

console.log(`\n${total - failed}/${total} passed. ${alsoOthers} of the broken cases also trigger other messages (shown as "+n more").`);
process.exit(failed ? 1 : 0);
