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
  ["code line 63 wide", (d) => { code(A(d)).code += `\n// ${"x".repeat(60)}`; }, "is 63 characters wide"],
  ["code line 60 wide is fine", (d) => { code(A(d)).code += `\n// ${"x".repeat(57)}`; }, null],
  ["a tab counts as 4: 60 characters with a tab", (d) => { code(A(d)).code += `\n\t${"x".repeat(59)}`; }, "is 63 characters wide"],
  ["a tab counts as 4: 60 wide is fine", (d) => { code(A(d)).code += `\n\t${"x".repeat(56)}`; }, null],
  ["test file line too wide", (d) => { testFile(A(d)).code += `\n\t\t\t${"x".repeat(51)}`; }, "hello_test.go\", line 13: is 63 characters wide"],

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
  ["sum changes on a line that does not set it", (d) => { const i = BOTH(d).steps.indexOf(at(BOTH(d), 17)); each(BOTH(d), i, BOTH(d).steps.length - 1, (s) => { s.compare.got = "1"; }); }, "compare.got changed from \"0\" to \"1\""],
  ["the answer must arrive in sum", (d) => { const s = at(STUB(d), 6, 1); s.compare.got = "3"; }, "compare.got must be the answer 0"],
  ["undefined name: no test may start", (d) => { U(d).steps[1].tests = [{ name: "TestIntegers", depth: 0, state: "running" }]; }, "a build-failed stage cannot have started a test"],
  ["an example fails at its Output comment only", (d) => { at(SEVEN(d), 26).tests[1].failed = true; }, "turns failed in a step whose line has no t.Error"],
  ["the Output comment says something else", (d) => { each(SEVEN(d), 7, 8, (s) => { s.compare.want = "8"; }); }, "compare.want \"8\" is not in the Output comment"],
  ["what an example printed is set on another line", (d) => { at(SIX(d), 25, 1).compare.got = "6"; }, "compare.got is set in a step whose line has no \"printed :=\""],
  ["an example needs its result line", (d) => { dropLines(SIX(d), (l) => l.startsWith("--- PASS: ExampleAdd")); }, "for ExampleAdd, which passed"],
  ["an example needs its start line", (d) => { dropLines(SIX(d), (l) => l.startsWith("=== RUN   ExampleAdd")); }, "so the output needs the line \"=== RUN   ExampleAdd\""],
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

let total = 2;
for (const base of [original, integers]) {
  const clean = run(structuredClone(base));
  report(clean.length === 0, `the unchanged data (${base.slug}.json) passes`, clean.length ? `: ${clean.slice(0, 5).join(" | ")}` : "");
}
for (const [name, change, expected, base] of [...cases.map((c) => [...c, original]), ...intCases.map((c) => [...c, integers])]) {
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
for (const base of [original, integers]) {
  total += 1;
  const fuzz = junkRuns(base);
  report(fuzz.bad === null, `${base.slug}.json: wrong types and removed values never throw (${fuzz.runs} runs)`, fuzz.bad ? `: ${fuzz.bad}` : "");
}

console.log(`\n${total - failed}/${total} passed. ${alsoOthers} of the broken cases also trigger other messages (shown as "+n more").`);
process.exit(failed ? 1 : 0);
