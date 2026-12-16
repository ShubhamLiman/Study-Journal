// Checks for a concept of kind "test" (the "go test" page: rounds of red, green and refactor stages,
// each with a test file, a code file and the steps of one `go test` run).
// Used by validate-concepts.js and test-validate-tests.js. Never throws on wrong types.
const isInt = (n) => Number.isInteger(n);
const isStr = (s) => typeof s === "string" && s.trim().length > 0;
const isObj = (o) => o !== null && typeof o === "object" && !Array.isArray(o);
const URL_START = "https://quii.gitbook.io/learn-go-with-tests/";
const NOT_USED = ["tour", "program", "traces", "guaranteed", "varies", "versions", "comparison"];
const PHASES = ["red", "green", "refactor"];
const COMMANDS = ["go test", "go test -v"];
const STATES = ["running", "waiting", "done"];
const NOTE_TONES = ["var", "true", "false"];
const ENDINGS = ["pass", "fail", "build-failed"];
const END_OF = { red: ["fail", "build-failed"], green: ["pass"], refactor: ["pass"] }; // what each phase may end in
const MAX_NOTE = 110; // the note under the track
const MAX_EXPLAIN = 110;
const MAX_WIDTH = 60; // wider lines do not fit the code pane
const TAB_WIDTH = 4;

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const quote = (s) => `"${s}"`;
const words = (list) => list.join(", ");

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

  if (!prev) return tests;
  if (tests.length < prev.length) err(`${sat}: a test disappeared (${prev.length} tests before, ${tests.length} now)`);
  tests.forEach((t, j) => {
    const tt = `${sat}, test ${j + 1} ("${t.name}")`;
    const before = prev[j];
    const failedNow = t.failed === true;
    if (before === undefined) {
      if (!ctx.files) return;
      if (ctx.fileName !== ctx.testName) err(`${tt}: a new test may only appear in a step in ${ctx.testName}`);
      else if (!ctx.lineText.includes(quote(t.name)) && !ctx.lineText.includes(`func ${t.name}(`)) {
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
    if (newlyFailed && !/t\.(Error|Fatal)/.test(ctx.lineText)) err(`${tt}: turns failed in a step whose line has no t.Error or t.Fatal`);
  });
  return tests;
}

function checkCompare(s, prev, sat, ctx, startsSubtest, err) {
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
    if (before === now) continue;
    if (before === null) {
      if (!new RegExp(`\\b${k}\\s*:?=`).test(ctx.lineText)) err(`${sat}: compare.${k} is set in a step whose line has no "${k} :=" or "${k} ="`);
      else if (k === "want" && !ctx.lineText.includes(quote(now))) err(`${sat}: compare.want ${quote(now)} does not appear in quotes on its line`);
    } else if (now === null) {
      if (!startsSubtest) err(`${sat}: compare.${k} went back to null, but no subtest starts in this step`);
    } else err(`${sat}: compare.${k} changed from ${quote(before)} to ${quote(now)}`);
  }
  return c;
}

function checkCall(s, prev, sat, ctx, got, err) {
  const inCode = ctx.fileName === ctx.codeName;
  const call = s.call;
  if (call === undefined) {
    if (inCode) err(`${sat}: a step in ${ctx.codeName} needs a "call"`);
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
    const said = answered.returned.replace(/^"(.*)"$/s, "$1");
    if (got !== said) err(`${sat}: compare.got must be the answer ${answered.returned} the step before returned (it is ${got === null ? "null" : quote(got)})`);
  }
  return call;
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
      const at = prev.findIndex((l, j) => l !== s.output[j]);
      if (at >= 0) err(`${sat}: output must only grow, but line ${at + 1} is different from the step before`);
    }
  }
  return s.output;
}

function checkStep(s, i, count, prev, files, sat, err) {
  if (!isObj(s)) return err(`${sat}: must be an object`), null;
  const first = i === 0;
  const last = i === count - 1;
  if (!isStr(s.explain)) err(`${sat}: "explain" must be a non-empty string`);
  else if (s.explain.length > MAX_EXPLAIN) err(`${sat}: explain is longer than ${MAX_EXPLAIN} characters`);

  // file and line: what runs now (both null when the tool itself acts)
  const ctx = { files, testName: files?.test.name ?? null, codeName: files?.code.name ?? null, fileName: null, line: null, lineText: "" };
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
  }

  const tests = checkTests(s, prev?.tests, sat, ctx, err);
  const startsSubtest = !!tests && !!prev?.tests && tests.some((t, j) => t.depth === 1 && prev.tests[j] === undefined);
  const compare = checkCompare(s, prev?.compare, sat, ctx, startsSubtest, err);
  const call = checkCall(s, prev, sat, ctx, compare ? compare.got : null, err);
  checkNotes(s, sat, ctx, err);
  const output = checkOutput(s, prev?.output, sat, err);

  if (s.ending !== undefined && !last) err(`${sat}: only the last step has an "ending"`);
  else if (last && !isObj(s.ending)) err(`${sat}: the last step needs an "ending"`);
  else if (last && !ENDINGS.includes(s.ending.kind)) err(`${sat}: ending.kind must be one of ${words(ENDINGS)}`);
  return { tests, compare, call, output };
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
    if (kind === "build-failed" && !end.endsWith("[build failed]")) err(`${lat}: a build-failed must end with a line that ends in [build failed]`);
  } else if (out) err(`${lat}: the last step has no output`);
  if (kind === "build-failed") {
    const started = steps.some((s) => isObj(s) && Array.isArray(s.tests) && s.tests.length);
    if (started) err(`${at}: a build-failed stage cannot have started a test`);
    const set = steps.some((s) => isObj(s) && isObj(s.compare) && (s.compare.got !== null || s.compare.want !== null || s.compare.result !== undefined));
    if (set) err(`${at}: a build-failed stage cannot set got or want`);
  }
  if (kind === "fail" && out) {
    // a failed check prints its line: that line must really have t.Error or t.Fatal
    for (const l of out) {
      for (const m of l.matchAll(/(\S*_test\.go):(\d+):/g)) {
        const n = Number(m[2]);
        const text = files ? files.test.lines[n - 1] : undefined;
        if (files && !/t\.(Error|Fatal)/.test(text ?? "")) err(`${lat}: output line ${JSON.stringify(l.trim())} points to line ${n} of ${files.test.name}, which has no t.Error or t.Fatal`);
      }
    }
  }
  if (!tests) return;
  const failed = tests.filter((t) => t.failed === true);
  if (kind === "pass" && failed.length) err(`${lat}: a pass cannot have a failed test ("${failed[0].name}")`);
  if (kind === "fail" && !failed.length) err(`${lat}: a fail needs at least one failed test`);
  if (kind !== "build-failed" && tests.some((t) => t.state !== "done")) err(`${lat}: every test must be done in the last step`);
  if (!out) return;

  const resultLine = (name) => new RegExp(`^ *--- (PASS|FAIL): ${escape(name)}( |$)`);
  tests.forEach((t, j) => {
    const name = fullName(tests, j);
    const found = out.find((l) => resultLine(name).test(l));
    const word = found ? resultLine(name).exec(found)[1] : null;
    const want = t.failed === true ? "FAIL" : "PASS";
    if (t.failed === true && word !== "FAIL") err(`${lat}: the output has no "--- FAIL: ${name}" line for the failed test`);
    else if (verbose && word !== want) {
      err(`${lat}: the output has ${word ? `"--- ${word}: ${name}"` : "no result line"} for ${name}, which ${t.failed === true ? "failed" : "passed"} (expected "--- ${want}: ${name}")`);
    }
    if (verbose) {
      const appears = steps.findIndex((s) => isObj(s) && Array.isArray(s.tests) && s.tests.length > j);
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
  else if (ctx.before === null && stage.phase !== "red") err(`${at}: the first stage of a round must be red (it is ${stage.phase})`);
  else if (stage.phase === "refactor" && !["green", "refactor"].includes(ctx.before)) err(`${at}: a refactor stage must come after a green stage`);
  if (!isStr(stage.note)) err(`${at}: "note" must be a non-empty string`);
  else if (stage.note.length > MAX_NOTE) err(`${at}: note is longer than ${MAX_NOTE} characters`);
  if (!COMMANDS.includes(stage.command)) err(`${at}: command must be ${COMMANDS.map(quote).join(" or ")}`);
  ctx.before = PHASES.includes(stage.phase) ? stage.phase : "";
  const files = checkFiles(stage, at, err);
  if (!Array.isArray(stage.steps) || stage.steps.length < 2) return err(`${at}: "steps" must be an array of at least 2 steps (the build and the result)`);
  let prev = START;
  stage.steps.forEach((s, i) => {
    prev = checkStep(s, i, stage.steps.length, prev, files, `${at}, step ${i + 1}`, err);
  });
  checkEnd(stage, stage.steps, files, at, err);
}

function checkRound(round, i, ctx, err) {
  const at = `round ${i + 1}`;
  if (!isObj(round)) return err(`${at}: must be an object`);
  if (!isStr(round.title)) err(`${at}: "title" must be a non-empty string`);
  if (!Array.isArray(round.stages) || round.stages.length < 1 || round.stages.length > 4) return err(`${at}: "stages" must be an array of 1 to 4 stages`);
  ctx.before = null;
  round.stages.forEach((st, j) => checkStage(st, `${at}, stage ${isObj(st) && isStr(st.id) ? quote(st.id) : j + 1}`, round, ctx, err));
}

export function checkTestContent(c, err) {
  if (!isObj(c)) return err(`a test concept must be an object`);
  for (const key of NOT_USED) {
    if (c[key] !== undefined) err(`"${key}" is not used by a test concept`);
  }
  if (!isObj(c.chapter)) err(`"chapter" must be an object with a page and a url`);
  else {
    if (!isStr(c.chapter.page)) err(`chapter: "page" must be a non-empty string`);
    if (typeof c.chapter.url !== "string" || !c.chapter.url.startsWith(URL_START) || c.chapter.url.length === URL_START.length) {
      err(`chapter: "url" must start with ${URL_START}`);
    }
  }
  if (c.programNote !== undefined && !isStr(c.programNote)) err(`"programNote" must be a non-empty string when present`);
  if (!Array.isArray(c.reading) || !c.reading.length) err(`"reading" must be a non-empty array`);
  else {
    c.reading.forEach((r, i) => {
      if (!isObj(r)) return err(`reading ${i + 1}: must be an object`);
      if (!isStr(r.text)) err(`reading ${i + 1}: "text" must be a non-empty string`);
      if (!isStr(r.meaning)) err(`reading ${i + 1}: "meaning" must be a non-empty string`);
    });
  }
  if (!Array.isArray(c.rounds) || c.rounds.length < 1 || c.rounds.length > 6) return err(`"rounds" must be an array of 1 to 6 rounds`);
  const ctx = { ids: new Set(), before: null };
  c.rounds.forEach((r, i) => checkRound(r, i, ctx, err));
}
