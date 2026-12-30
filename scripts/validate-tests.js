// Checks for a concept of kind "test" (a "go test" page: rounds of red, green, refactor and try stages,
// each with a test file, a code file and the steps of one `go test` run).
// Used by validate-concepts.js and test-validate-tests.js. Never throws on wrong types.
const isInt = (n) => Number.isInteger(n);
const isStr = (s) => typeof s === "string" && s.trim().length > 0;
const isObj = (o) => o !== null && typeof o === "object" && !Array.isArray(o);
const URL_START = "https://quii.gitbook.io/learn-go-with-tests/";
const NOT_USED = ["tour", "program", "traces", "guaranteed", "varies", "versions", "comparison"];
const PHASES = ["red", "green", "refactor", "try"]; // try: an experiment, it may end in any way
const COMMANDS = ["go test", "go test -v", "go test -bench=.", "go test -bench=. -benchmem"];
const STATES = ["running", "waiting", "done"];
const NOTE_TONES = ["var", "true", "false"];
const ENDINGS = ["pass", "fail", "build-failed"];
const END_OF = { red: ["fail", "build-failed"], green: ["pass"], refactor: ["pass"], try: ENDINGS }; // what each phase may end in
const MAX_NOTE = 110; // the note under the track
const MAX_EXPLAIN = 110;
const MAX_LABEL = 20; // the name of an experiment, on its tab
const MAX_WIDTH = 84; // wider lines do not fit the code pane, even with a wider column and smaller code
const TAB_WIDTH = 4;

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const quote = (s) => `"${s}"`;
const words = (list) => list.join(", ");
// want := 72.0 shows as 72, and want := []int{3, 9} as [3 9]: the way %v and %g print them.
// want := Bitcoin(10) shows as 10, or as "10 BTC" when the type has a String method that adds a unit.
// want := 5 * time.Second shows as 5s, and want := fastURL as the address of a test server.
function printsAs(line, shown) {
  const rhs = /(?::=|=) (.+)$/.exec(line.trim())?.[1];
  if (!rhs) return false;
  if (/^-?\d+(\.\d+)?$/.test(rhs) && /^-?\d+(\.\d+)?$/.test(shown)) return Number(rhs) === Number(shown);
  const typed = /^[A-Z]\w*\((-?\d+(?:\.\d+)?)\)$/.exec(rhs);
  if (typed) return shown === typed[1] || shown.startsWith(`${typed[1]} `);
  const seconds = /^(\d+) \* time\.Second$/.exec(rhs);
  if (seconds) return shown === `${seconds[1]}s`;
  if (/^\w*URL$/.test(rhs)) return /^http:\/\/127\.0\.0\.1:\d+$/.test(shown);
  const items = /^\[\]\w+\{(.*)\}$/.exec(rhs);
  return !!items && `[${items[1].split(",").map((x) => x.trim()).filter(Boolean).join(" ")}]` === shown;
}
// A text between backticks that starts on this line and may go over several: its line ends show as \n, the way %q prints them.
function rawText(lines, at) {
  const rest = lines.slice(at - 1).join("\n");
  return /^.*?(?::=|=) `([^`]*)`/.exec(rest)?.[1].replace(/\n/g, "\\n") ?? null;
}
// The line gives the variable a value: "got := f()", "got = f()" or, for two results, "got, err := f()".
const isSet = (name, line) => new RegExp(`\\b${escape(name)}\\s*(, *\\w+\\s*)?:?=`).test(line);
const hasError = (line) => /[tb]\.(Error|Fatal)/.test(line); // b is the benchmark's t
// What an example must print. Go accepts "// Output:", "//Output:", "// output:" and "// Unordered output:" (any case, any spaces after //).
const isOutputComment = (line) => /^\s*\/\/\s*(unordered )?output:/i.test(line);
const isBenchmark = (name) => typeof name === "string" && name.startsWith("Benchmark"); // Go runs these only with -bench
const BENCH_LINE = /^Benchmark\S*-\d+\s/; // the result line of a benchmark: its name, a dash and the number of processors
const squash = (s) => s.replace(/[ \t]+/g, " "); // go test pads columns with spaces and tabs

function isRealDate(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

// The functions of the test file that start with t.Helper(): their failures are reported at the line that calls them.
// A helper is "func name(" or a closure inside a test ("name := func("), with t.Helper() on the next line.
function helpers(lines) {
  return lines.flatMap((l, i) => {
    const m = /^func (\w+)\(/.exec(l) ?? /^\s*(\w+) := func\(/.exec(l);
    return m && /^\s*t\.Helper\(\)/.test(lines[i + 1] ?? "") ? [m[1]] : [];
  });
}

// "TestHello/saying_hello_to_people": the test, a slash, the subtest with spaces as underscores.
function fullName(tests, j) {
  const underscored = (n) => String(n).replace(/ /g, "_");
  if (tests[j].depth !== 1) return underscored(tests[j].name);
  for (let k = j - 1; k >= 0; k -= 1) if (tests[k].depth === 0) return `${underscored(tests[k].name)}/${underscored(tests[j].name)}`;
  return underscored(tests[j].name);
}

// The two files of a stage, or null when they cannot be used for the checks that need them.
function checkFiles(stage, at, err) {
  const files = stage.files;
  if (!Array.isArray(files) || files.length !== 2) return err(`${at}: "files" must hold exactly two files (the test file, then the code file)`), null;
  let usable = true;
  files.forEach((f, i) => {
    const ft = `${at}, file ${i + 1}`;
    if (!isObj(f)) return err(`${ft}: must be an object`), (usable = false);
    if (!isStr(f.name)) err(`${ft}: "name" must be a non-empty string`), (usable = false);
    if (typeof f.code !== "string" || !f.code.trim()) err(`${ft}: "code" must be a non-empty string`), (usable = false);
  });
  if (!usable) return null;
  const [test, code] = files;
  if (!test.name.endsWith("_test.go")) err(`${at}: the first file "${test.name}" is the test file, so its name must end in _test.go`);
  if (code.name.endsWith("_test.go")) err(`${at}: the second file "${code.name}" is the code file, so its name must not end in _test.go`);
  if (test.name === code.name) err(`${at}: both files are called "${test.name}"`);
  for (const f of files) {
    const ft = `${at}, file "${f.name}"`;
    if (f.code.includes("\r")) err(`${ft}: the code has Windows line ends (use \\n only)`);
    f.code.split("\n").forEach((line, i) => {
      const width = line.replace(/\r$/, "").replace(/\t/g, " ".repeat(TAB_WIDTH)).length;
      if (width > MAX_WIDTH) err(`${ft}, line ${i + 1}: is ${width} characters wide (a tab counts as ${TAB_WIDTH}), the pane fits ${MAX_WIDTH}`);
    });
  }
  return { test: { name: test.name, lines: test.code.split("\n") }, code: { name: code.name, lines: code.code.split("\n") } };
}

// Everything from the step before that the next step is compared with.
const START = { tests: [], compare: { got: null, want: null }, call: undefined, output: [] };

function checkTests(s, prev, sat, ctx, err) {
  if (!Array.isArray(s.tests)) return err(`${sat}: "tests" must be an array`), null;
  const tests = s.tests;
  let usable = true;
  tests.forEach((t, j) => {
    const tt = `${sat}, test ${j + 1}`;
    if (!isObj(t)) return err(`${tt}: must be an object`), (usable = false);
    if (!isStr(t.name)) err(`${tt}: "name" must be a non-empty string`), (usable = false);
    if (![0, 1].includes(t.depth)) err(`${tt}: depth must be 0 or 1`), (usable = false);
    else if (t.depth === 1 && !tests.slice(0, j).some((x) => isObj(x) && x.depth === 0)) err(`${tt}: a subtest needs a test of depth 0 before it`);
    if (!STATES.includes(t.state)) err(`${tt}: state must be one of ${words(STATES)}`), (usable = false);
    if (t.failed !== undefined && typeof t.failed !== "boolean") err(`${tt}: failed must be true or false when present`), (usable = false);
    if (isStr(t.name) && isBenchmark(t.name) && !ctx.bench) err(`${tt}: "${t.name}" is a benchmark, which only runs in a stage whose command has -bench`);
    if (t.measured !== undefined) {
      if (!isStr(t.measured)) err(`${tt}: "measured" must be a non-empty string when present`);
      else if (!isBenchmark(t.name)) err(`${tt}: "measured" is only for a test whose name starts with Benchmark`);
      else if (t.state !== "done" || t.failed === true) err(`${tt}: "measured" is only for a benchmark that is done and did not fail`);
    }
    if (t.panicked !== undefined) {
      if (t.panicked !== true) err(`${tt}: panicked must be true when present`);
      else if (t.failed !== true || t.state !== "done") err(`${tt}: a test that panicked must be failed and done`);
      else if (!ctx.afterPanic) err(`${tt}: panicked is only allowed in the panic step or after it`);
    }
  });
  if (!usable) return null;
  if (tests.filter((t) => t.state === "running").length > 1) err(`${sat}: more than one test is running`);

  // a test waits exactly while one of its subtests is not done; a failed subtest fails its test
  tests.forEach((t, j) => {
    if (t.depth !== 0) return;
    const subs = [];
    for (let k = j + 1; k < tests.length && tests[k].depth === 1; k += 1) subs.push(tests[k]);
    const open = subs.some((x) => x.state !== "done");
    if (open && t.state !== "waiting") err(`${sat}: test "${t.name}" has a subtest that is not done, so it must be waiting (it is ${t.state})`);
    if (!open && t.state === "waiting") err(`${sat}: test "${t.name}" is waiting, but it has no subtest that is not done`);
    if (subs.some((x) => x.failed === true) && t.failed !== true) err(`${sat}: a subtest of "${t.name}" failed, so "${t.name}" must be failed too`);
  });

  if (ctx.panic && !tests.some((t) => t.panicked === true)) err(`${sat}: a panic step needs a test with "panicked": true (the one that was running)`);
  if (!prev) return tests;
  if (tests.length < prev.length) err(`${sat}: a test disappeared (${prev.length} tests before, ${tests.length} now)`);
  tests.forEach((t, j) => {
    const tt = `${sat}, test ${j + 1} ("${t.name}")`;
    const before = prev[j];
    const failedNow = t.failed === true;
    if (before === undefined) {
      if (!ctx.files) return;
      // a step that skips ahead may pass whole tests
      if (ctx.fileName !== ctx.testName) err(`${tt}: a new test may only appear in a step in ${ctx.testName}`);
      else if (!ctx.skipped && !ctx.lineText.includes(quote(t.name)) && !ctx.lineText.includes(`func ${t.name}(`)) {
        err(`${tt}: a new test must be named in quotes or as "func ${t.name}(" on the line that starts it`);
      }
    } else {
      if (before.name !== t.name) err(`${tt}: the name changed from "${before.name}" (tests keep their name and order)`);
      if (before.depth !== t.depth) err(`${tt}: the depth changed from ${before.depth} to ${t.depth}`);
      if (before.state === "done" && t.state !== "done") err(`${tt}: was done in the step before, but is ${t.state} now`);
      if (before.failed === true && !failedNow) err(`${tt}: was failed in the step before, but is not failed now`);
      if (before.state === "done" && before.failed !== true && failedNow) err(`${tt}: was done and passed in the step before, but is failed now`);
    }
    const newlyFailed = failedNow && !(before && before.failed === true);
    if (ctx.panic && before && (before.state === "running" || before.state === "waiting") && !(failedNow && t.state === "done")) {
      err(`${tt}: was ${before.state} when the panic came, so it must be failed and done in the panic step`);
    }
    if (before && before.panicked === true && t.panicked !== true) err(`${tt}: panicked in the step before, but not now`);
    if (t.panicked === true && !(before && before.panicked === true)) {
      if (!ctx.panic) err(`${tt}: panicked may only turn true in the panic step`);
      else if (!before || before.state !== "running") err(`${tt}: only the test that was running can panic`);
    }
    if (newlyFailed && !ctx.panic && !hasError(ctx.lineText) && !(isOutputComment(ctx.lineText) && t.name.startsWith("Example"))) err(`${tt}: turns failed in a step whose line has no t.Error or t.Fatal`);
  });
  return tests;
}

function checkCompare(s, prev, sat, ctx, startsTest, err) {
  const c = s.compare;
  if (!isObj(c)) return err(`${sat}: "compare" must be an object`), null;
  let usable = true;
  for (const k of ["got", "want"]) {
    if (c[k] !== null && typeof c[k] !== "string") err(`${sat}: compare.${k} must be a string or null`), (usable = false);
  }
  if (c.result !== undefined) {
    if (!["same", "different"].includes(c.result)) err(`${sat}: compare.result must be same or different`);
    else if (typeof c.got !== "string" || typeof c.want !== "string") err(`${sat}: compare.result needs both got and want`);
    else if ((c.got === c.want) !== (c.result === "same")) err(`${sat}: compare.result says "${c.result}", but got ${quote(c.got)} and want ${quote(c.want)} are ${c.got === c.want ? "equal" : "not equal"}`);
  }
  if (!usable) return null;
  if (!prev) return c;
  for (const k of ["got", "want"]) {
    const before = prev[k];
    const now = c[k];
    if (before === now || ctx.skipped) continue;
    const name = ctx.names[k]; // what the test calls it: got and want, or for example sum and expected
    const assigned = isSet(name, ctx.lineText);
    if (now === null) {
      if (!startsTest) err(`${sat}: compare.${k} went back to null, but no test starts in this step`);
    } else if (k === "got" ? /\bfmt\.Print/.test(ctx.lineText) : isOutputComment(ctx.lineText)) {
      // an example: got is what it prints, want is what its comment says
      if (k === "want" && !ctx.lineText.includes(now)) err(`${sat}: compare.want ${quote(now)} is not in the Output comment`);
    } else if (k === "got" && ctx.answered === now && !/^\s*[\w.]+\s*:?=/.test(ctx.lineText)) {
      // the answer of a call, used right where it came back and kept in no variable (as in `if shape.Area() != want`)
    } else if (!assigned) {
      err(before === null ? `${sat}: compare.${k} is set in a step whose line has no "${name} :=" or "${name} ="` : `${sat}: compare.${k} changed from ${quote(before)} to ${quote(now)}`);
    } else if (k === "want" && !ctx.lineText.includes(quote(now)) && !new RegExp(`= ${escape(now)}$`).test(ctx.lineText) && !printsAs(ctx.lineText, now) && ctx.raw !== now) err(`${sat}: compare.want ${quote(now)} does not appear in quotes on its line`);
  }
  return c;
}

function checkCall(s, prev, sat, ctx, got, err) {
  const inCode = ctx.fileName === ctx.codeName;
  const call = s.call;
  if (call === undefined) {
    if (inCode && !ctx.broken) err(`${sat}: a step in ${ctx.codeName} needs a "call"`); // a compiler message has no call
  } else if (!isObj(call)) err(`${sat}: "call" must be an object`);
  else {
    if (!isStr(call.text)) err(`${sat}: call.text must be a non-empty string`);
    if (!isInt(call.line) || call.line < 1 || (ctx.files && call.line > ctx.files.test.lines.length)) {
      err(`${sat}: call.line must be a line of ${ctx.testName ?? "the test file"}`);
    } else if (ctx.files && isStr(call.text) && !ctx.files.test.lines[call.line - 1].includes(call.text)) {
      err(`${sat}: call.text "${call.text}" is not on line ${call.line} of ${ctx.testName}`);
    }
    if (call.returned !== undefined) {
      if (!isStr(call.returned)) err(`${sat}: call.returned must be a non-empty string`);
      else if (!inCode || !ctx.lineText.includes("return")) err(`${sat}: call.returned is only allowed in a step on a line of ${ctx.codeName} that has "return"`);
    }
    const onCallLine = ctx.fileName === ctx.testName && ctx.line === call.line;
    if (!inCode && !onCallLine) err(`${sat}: "call" is only allowed while ${ctx.codeName} runs or on line ${call.line} of ${ctx.testName}`);
  }
  // the step after the answer is back in the test, and the answer is in got
  const answered = prev && isObj(prev.call) && isStr(prev.call.returned) ? prev.call : null;
  if (answered) {
    if (!(ctx.fileName === ctx.testName && ctx.line === answered.line)) err(`${sat}: the step after "returned" must be on line ${answered.line} of ${ctx.testName}`);
    const said = (/^"([^"]*)", /.exec(answered.returned) ?? /^"(.*)"$/s.exec(answered.returned))?.[1] ?? answered.returned; // of two results, the first
    const kept = isSet(ctx.names.got, ctx.lineText); // an example has no got of its own
    if (kept && got !== said) err(`${sat}: compare.got must be the answer ${answered.returned} the step before returned (it is ${got === null ? "null" : quote(got)})`);
  }
  return call;
}

// Lines that wait while something they called is running, such as a helper.
function checkWaits(s, sat, ctx, err) {
  if (s.waits === undefined) return;
  if (!Array.isArray(s.waits) || !s.waits.length) return err(`${sat}: "waits" must be a non-empty array when present`);
  s.waits.forEach((w, j) => {
    const wt = `${sat}, wait ${j + 1}`;
    if (!isObj(w)) return err(`${wt}: must be an object`);
    const file = ctx.files && [ctx.files.test, ctx.files.code].find((f) => f.name === w.file);
    if (ctx.files && !file) err(`${wt}: file must be ${ctx.testName} or ${ctx.codeName}`);
    else if (!isInt(w.line) || w.line < 1 || (file && w.line > file.lines.length)) err(`${wt}: line ${JSON.stringify(w.line)} is not a line of ${w.file}`);
    else if (w.file === ctx.fileName && w.line === ctx.line) err(`${wt}: line ${w.line} runs in this step, so it cannot wait`);
  });
}

function checkNotes(s, sat, ctx, err) {
  if (!Array.isArray(s.notes)) return err(`${sat}: "notes" must be an array`);
  const seen = new Set();
  s.notes.forEach((n, j) => {
    const nt = `${sat}, note ${j + 1}`;
    if (!isObj(n)) return err(`${nt}: must be an object`);
    if (!isStr(n.text)) err(`${nt}: "text" must be a non-empty string`);
    if (!NOTE_TONES.includes(n.tone)) err(`${nt}: tone must be one of ${words(NOTE_TONES)}`);
    const file = ctx.files && [ctx.files.test, ctx.files.code].find((f) => f.name === n.file);
    if (ctx.files && !file) err(`${nt}: file must be ${ctx.testName} or ${ctx.codeName}`);
    else if (!isInt(n.line) || n.line < 1 || (file && n.line > file.lines.length)) err(`${nt}: line ${JSON.stringify(n.line)} is not a line of ${n.file}`);
    else {
      const key = `${n.file}:${n.line}`;
      if (seen.has(key)) err(`${nt}: a second note on line ${n.line} of ${n.file}`);
      seen.add(key);
    }
  });
}

function checkOutput(s, prev, sat, err) {
  if (!Array.isArray(s.output) || !s.output.every((l) => typeof l === "string")) return err(`${sat}: "output" must be an array of strings`), null;
  s.output.forEach((l, j) => {
    if (l.includes("\\t")) err(`${sat}: output line ${j + 1} holds a backslash and a t; tabs must be real tab characters`);
  });
  if (prev) {
    if (s.output.length < prev.length) err(`${sat}: output must only grow (${prev.length} lines before, ${s.output.length} now)`);
    else {
      // a program may print without a line end; what comes next then lands on the same line
      const at = prev.findIndex((l, j) => l !== s.output[j] && !(j === prev.length - 1 && l && s.output[j].startsWith(l)));
      if (at >= 0) err(`${sat}: output must only grow, but line ${at + 1} is different from the step before`);
    }
  }
  return s.output;
}

function checkStep(s, i, count, prev, files, stage, sat, err) {
  if (!isObj(s)) return err(`${sat}: must be an object`), null;
  const first = i === 0;
  const last = i === count - 1;
  if (!isStr(s.explain)) err(`${sat}: "explain" must be a non-empty string`);
  else if (s.explain.length > MAX_EXPLAIN) err(`${sat}: explain is longer than ${MAX_EXPLAIN} characters`);

  // file and line: what runs now (both null when the tool itself acts)
  const ctx = {
    files, testName: files?.test.name ?? null, codeName: files?.code.name ?? null, fileName: null, line: null, lineText: "",
    skipped: s.skipped === true, broken: stage.broken, names: stage.names,
    bench: stage.bench, panic: s.panic === true, afterPanic: stage.panicAt >= 0 && i >= stage.panicAt,
  };
  if (s.panic !== undefined && s.panic !== true) err(`${sat}: panic must be true when present`);
  else if (s.panic && s.file === null) err(`${sat}: a panic happens on a line of a file, so file cannot be null`);
  if (s.skipped !== undefined && s.skipped !== true) err(`${sat}: skipped must be true when present`);
  else if (s.skipped && s.file === null) err(`${sat}: a step of the go test tool cannot skip lines`);
  if (s.file === null) {
    if (s.line !== null) err(`${sat}: line must be null when file is null`);
    if (!first && !last) err(`${sat}: only the first and last step may have file null`);
  } else {
    const file = files && [files.test, files.code].find((f) => f.name === s.file);
    if (!isStr(s.file) || (files && !file)) err(`${sat}: file must be ${files ? `${ctx.testName}, ${ctx.codeName}` : "a file name"} or null`);
    else if (first || last) err(`${sat}: the ${first ? "first" : "last"} step must have file null (the go test tool acts)`);
    if (!isInt(s.line) || s.line < 1 || (file && s.line > file.lines.length)) err(`${sat}: line ${JSON.stringify(s.line)} is not a line of ${s.file}`);
    else if (file) ctx.lineText = file.lines[s.line - 1];
    if (file) ctx.fileName = file.name;
    ctx.line = s.line;
    if (file) ctx.raw = rawText(file.lines, s.line);
  }

  const tests = checkTests(s, prev?.tests, sat, ctx, err);
  const startsTest = !!tests && !!prev?.tests && tests.length > prev.tests.length;
  ctx.answered = isObj(prev?.call) && isStr(prev.call.returned) ? prev.call.returned.replace(/^"(.*)"$/s, "$1") : null;
  const compare = checkCompare(s, prev?.compare, sat, ctx, startsTest, err);
  const call = checkCall(s, prev, sat, ctx, compare ? compare.got : null, err);
  checkWaits(s, sat, ctx, err);
  checkNotes(s, sat, ctx, err);
  const output = checkOutput(s, prev?.output, sat, err);

  if (s.ending !== undefined && !last) err(`${sat}: only the last step has an "ending"`);
  else if (last && !isObj(s.ending)) err(`${sat}: the last step needs an "ending"`);
  else if (last && !ENDINGS.includes(s.ending.kind)) err(`${sat}: ending.kind must be one of ${words(ENDINGS)}`);
  return { tests, compare, call, output };
}

// A panic ends the run early: one step, just before the tool's last step, and the stage fails with the panic message.
function checkPanic(steps, at, err) {
  const hits = steps.flatMap((s, i) => (isObj(s) && s.panic === true ? [i] : []));
  if (!hits.length) return;
  if (hits.length > 1) err(`${at}: more than one panic step (steps ${hits.map((i) => i + 1).join(", ")}); a stage can panic only once`);
  if (hits[0] !== steps.length - 2) err(`${at}, step ${hits[0] + 1}: the panic step must be the second-to-last step (only the last step of the go test tool follows it)`);
  const last = steps[steps.length - 1];
  if (isObj(last) && isObj(last.ending) && ENDINGS.includes(last.ending.kind) && last.ending.kind !== "fail") err(`${at}: a stage with a panic must end in fail, not ${last.ending.kind}`);
  const out = isObj(last) && Array.isArray(last.output) ? last.output : [];
  if (!out.some((l) => typeof l === "string" && l.startsWith("panic: "))) err(`${at}, step ${steps.length}: a stage with a panic needs an output line that starts with "panic: "`);
}

// What the last step says must agree with the phase, the tests and the output.
function checkEnd(stage, steps, files, at, err) {
  const last = steps[steps.length - 1];
  if (!isObj(last) || !isObj(last.ending) || !ENDINGS.includes(last.ending.kind)) return;
  const kind = last.ending.kind;
  if (PHASES.includes(stage.phase) && !END_OF[stage.phase].includes(kind)) {
    err(`${at}: a ${stage.phase} stage must end in ${END_OF[stage.phase].join(" or ")}, not ${kind}`);
  }
  const out = Array.isArray(last.output) && last.output.every((l) => typeof l === "string") ? last.output : null;
  const tests = Array.isArray(last.tests) && last.tests.every((t) => isObj(t) && isStr(t.name) && [0, 1].includes(t.depth)) ? last.tests : null;
  const lat = `${at}, step ${steps.length}`;
  const verbose = stage.command === "go test -v";

  if (out && out.length) {
    const end = out[out.length - 1];
    if (kind === "pass") {
      if (!out.slice(-2).includes("PASS")) err(`${lat}: a pass must have the line PASS as one of its last two lines`);
      const parts = end.split("\t");
      if (!end.startsWith("ok") || parts.length < 2 || !parts[1].trim()) err(`${lat}: a pass must end with a line "ok", a tab and the package`);
    }
    if (kind === "fail" && !end.startsWith("FAIL")) err(`${lat}: a fail must end with a line that starts with FAIL`);
    const resultAt = out.findIndex((l) => BENCH_LINE.test(l));
    if (resultAt >= 0) {
      // go prints the machine header before the first benchmark result
      for (const key of ["goos: ", "goarch: ", "pkg: "]) {
        const h = out.findIndex((l) => l.startsWith(key));
        if (h < 0 || h > resultAt) err(`${lat}: a benchmark result needs a line that starts with "${key}" before it`);
      }
    }
    if (kind === "build-failed" && !end.endsWith("[build failed]")) err(`${lat}: a build-failed must end with a line that ends in [build failed]`);
  } else if (out) err(`${lat}: the last step has no output`);
  if (kind === "build-failed") {
    const started = steps.some((s) => isObj(s) && Array.isArray(s.tests) && s.tests.length);
    if (started) err(`${at}: a build-failed stage cannot have started a test`);
    const set = steps.some((s) => isObj(s) && isObj(s.compare) && (s.compare.got !== null || s.compare.want !== null || s.compare.result !== undefined));
    if (set) err(`${at}: a build-failed stage cannot set got or want`);
  }
  if (kind === "fail" && out) {
    // a failed check prints its line: that line must really have t.Error or t.Fatal, or call a helper with t.Helper()
    const names = files ? helpers(files.test.lines) : [];
    const reports = (text) => hasError(text) || names.some((h) => text.includes(`${h}(t`));
    for (const l of out) {
      for (const m of l.matchAll(/(\S*_test\.go):(\d+):/g)) {
        const n = Number(m[2]);
        const text = files ? files.test.lines[n - 1] : undefined;
        if (files && !reports(text ?? "")) err(`${lat}: output line ${JSON.stringify(l.trim())} points to line ${n} of ${files.test.name}, which has no t.Error or t.Fatal and calls no helper`);
      }
    }
  }
  if (!tests) return;
  const failed = tests.filter((t) => t.failed === true);
  if (kind === "pass" && failed.length) err(`${lat}: a pass cannot have a failed test ("${failed[0].name}")`);
  if (kind === "fail" && !failed.length) err(`${lat}: a fail needs at least one failed test`);
  if (kind !== "build-failed" && tests.some((t) => t.state !== "done")) err(`${lat}: every test must be done in the last step`);
  if (!out) return;

  // a failed benchmark prints its name with the number of processors: "--- FAIL: BenchmarkRepeat-8"
  const resultLine = (name) => new RegExp(`^ *--- (PASS|FAIL): ${escape(name)}${isBenchmark(name) ? "(-\\d+)?" : ""}( |$)`);
  tests.forEach((t, j) => {
    const name = fullName(tests, j);
    if (isBenchmark(t.name) && t.failed !== true) {
      // a benchmark that passed prints no "--- PASS" and no "=== RUN": its result line starts with its name
      const line = out.find((l) => new RegExp(`^${escape(name)}-\\d+\\s`).test(l));
      if (line === undefined) err(`${lat}: the output has no result line for the benchmark ${name} (it starts with "${name}-" and a number)`);
      else if (typeof t.measured === "string") {
        const squashed = squash(line);
        for (const part of t.measured.split(",").map((p) => squash(p).trim()).filter(Boolean)) {
          if (!squashed.includes(part)) err(`${lat}: measured says "${part}", which is not in the result line of ${name}`);
        }
      }
      return;
    }
    const found = out.find((l) => resultLine(name).test(l));
    const word = found ? resultLine(name).exec(found)[1] : null;
    const want = t.failed === true ? "FAIL" : "PASS";
    if (t.failed === true && word !== "FAIL") err(`${lat}: the output has no "--- FAIL: ${name}" line for the failed test`);
    else if (verbose && word !== want) {
      err(`${lat}: the output has ${word ? `"--- ${word}: ${name}"` : "no result line"} for ${name}, which ${t.failed === true ? "failed" : "passed"} (expected "--- ${want}: ${name}")`);
    }
    if (verbose) {
      const appears = isBenchmark(t.name) ? -1 : steps.findIndex((s) => isObj(s) && Array.isArray(s.tests) && s.tests.length > j);
      const there = isObj(steps[appears]) && Array.isArray(steps[appears].output) ? steps[appears].output : [];
      if (appears >= 0 && !there.includes(`=== RUN   ${name}`)) err(`${at}, step ${appears + 1}: the test "${t.name}" starts here, so the output needs the line "=== RUN   ${name}"`);
    }
  });
  if (!verbose && out.some((l) => /^=== RUN/.test(l))) err(`${lat}: "go test" without -v does not print "=== RUN" lines`);
  if (!verbose && out.some((l) => /^ *--- PASS/.test(l))) err(`${lat}: "go test" without -v does not print "--- PASS" lines`);
}

function checkStage(stage, at, round, ctx, err) {
  if (!isObj(stage)) return err(`${at}: must be an object`);
  if (!isStr(stage.id)) err(`${at}: "id" must be a non-empty string`);
  else if (ctx.ids.has(stage.id)) err(`${at}: duplicate stage id "${stage.id}"`);
  else ctx.ids.add(stage.id);
  if (!PHASES.includes(stage.phase)) err(`${at}: phase must be one of ${words(PHASES)}`);
  else if (ctx.first && stage.phase === "green") err(`${at}: the first stage of a round cannot be green`);
  // a refactor needs passing code before it: a green or refactor stage, or an experiment that passed
  else if (stage.phase === "refactor" && !["green", "refactor", "try-pass"].includes(ctx.before)) err(`${at}: a refactor stage must come after a green stage (or a try stage that passed)`);
  if (!isStr(stage.note)) err(`${at}: "note" must be a non-empty string`);
  else if (stage.note.length > MAX_NOTE) err(`${at}: note is longer than ${MAX_NOTE} characters`);
  if (stage.label !== undefined && (!isStr(stage.label) || stage.label.length > MAX_LABEL)) err(`${at}: "label" must be 1 to ${MAX_LABEL} characters when present`);
  if (stage.commit !== undefined && !/^[0-9a-f]{7,40}$/.test(stage.commit)) err(`${at}: "commit" must be a commit hash`);
  if (stage.focus !== undefined && stage.focus !== "test") err(`${at}: "focus" must be "test" when present`);
  const named = isObj(stage.names) && isStr(stage.names.got) && isStr(stage.names.want);
  if (stage.names !== undefined && !named) err(`${at}: "names" needs got and want`);
  if (!COMMANDS.includes(stage.command)) err(`${at}: command must be ${COMMANDS.map(quote).join(" or ")}`);
  const ended = Array.isArray(stage.steps) ? stage.steps.at(-1)?.ending?.kind : undefined;
  ctx.before = stage.phase === "try" && ended === "pass" ? "try-pass" : PHASES.includes(stage.phase) ? stage.phase : "";
  ctx.first = false;
  const files = checkFiles(stage, at, err);
  if (!Array.isArray(stage.steps) || stage.steps.length < 2) return err(`${at}: "steps" must be an array of at least 2 steps (the build and the result)`);
  let prev = START;
  const about = {
    broken: stage.steps.at(-1)?.ending?.kind === "build-failed", names: named ? stage.names : { got: "got", want: "want" },
    bench: typeof stage.command === "string" && stage.command.includes("-bench"),
    panicAt: stage.steps.findIndex((x) => isObj(x) && x.panic === true), // -1 when nothing panics
  };
  stage.steps.forEach((s, i) => {
    prev = checkStep(s, i, stage.steps.length, prev, files, about, `${at}, step ${i + 1}`, err);
  });
  checkPanic(stage.steps, at, err);
  checkEnd(stage, stage.steps, files, at, err);
}

function checkRound(round, i, ctx, err) {
  const at = `round ${i + 1}`;
  if (!isObj(round)) return err(`${at}: must be an object`);
  if (!isStr(round.title)) err(`${at}: "title" must be a non-empty string`);
  if (round.date !== undefined && !isRealDate(round.date)) err(`${at}: "date" must be a real date (YYYY-MM-DD)`);
  if (!Array.isArray(round.stages) || round.stages.length < 1 || round.stages.length > 4) return err(`${at}: "stages" must be an array of 1 to 4 stages`);
  ctx.first = true;
  round.stages.forEach((st, j) => checkStage(st, `${at}, stage ${isObj(st) && isStr(st.id) ? quote(st.id) : j + 1}`, round, ctx, err));
}

function checkProject(p, err) {
  if (!isObj(p)) return err(`"project" must be an object`);
  if (!isStr(p.text)) err(`project: "text" must be a non-empty string`);
  if (!isObj(p.file) || !isStr(p.file.name) || !isStr(p.file.code)) err(`project: "file" needs a name and code`);
  if (!Array.isArray(p.runs) || !p.runs.length) return err(`project: "runs" must be a non-empty array`);
  p.runs.forEach((r, i) => {
    for (const key of ["command", "output", "meaning"]) if (!isStr(r?.[key])) err(`project, run ${i + 1}: "${key}" must be a non-empty string`);
  });
}

export function checkTestContent(c, err) {
  if (!isObj(c)) return err(`a test concept must be an object`);
  for (const key of NOT_USED) {
    if (c[key] !== undefined) err(`"${key}" is not used by a test concept`);
  }
  // a page is about a chapter of the book, or about a project of the author's own
  if (c.project !== undefined) {
    if (c.chapter !== undefined) err(`"chapter" and "project" cannot both be there`);
    checkProject(c.project, err);
  } else if (!isObj(c.chapter)) err(`"chapter" must be an object with a page and a url`);
  else {
    if (!isStr(c.chapter.page)) err(`chapter: "page" must be a non-empty string`);
    if (typeof c.chapter.url !== "string" || !c.chapter.url.startsWith(URL_START) || c.chapter.url.length === URL_START.length) {
      err(`chapter: "url" must start with ${URL_START}`);
    }
  }
  if (c.updatedOn !== undefined && !isRealDate(c.updatedOn)) err(`"updatedOn" must be a real date (YYYY-MM-DD)`);
  if (c.programNote !== undefined && !isStr(c.programNote)) err(`"programNote" must be a non-empty string when present`);
  if (!Array.isArray(c.reading) || !c.reading.length) err(`"reading" must be a non-empty array`);
  else {
    c.reading.forEach((r, i) => {
      if (!isObj(r)) return err(`reading ${i + 1}: must be an object`);
      if (!isStr(r.text)) err(`reading ${i + 1}: "text" must be a non-empty string`);
      if (!isStr(r.meaning)) err(`reading ${i + 1}: "meaning" must be a non-empty string`);
    });
  }
  if (!Array.isArray(c.rounds) || c.rounds.length < 1 || c.rounds.length > 8) return err(`"rounds" must be an array of 1 to 8 rounds`);
  const ctx = { ids: new Set(), before: null };
  c.rounds.forEach((r, i) => checkRound(r, i, ctx, err));
}
