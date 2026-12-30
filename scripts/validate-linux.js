// Checks the course "Learn Linux": data/linux/course.json and data/linux/lessons/*.json. The format is in README.md,
// "Learn Linux". No files are read here; validate-data.js does that.
// checkLinux(course, lessons) returns { errors, warnings }, each a list of { where, message }, as checkCourse does.
// Whether the commands really answer what the page says is checked by run-shell.js.
import { checkList, checkQuiz, isInt, isObj, isStr, list, makeChecks, show } from "./validate-course.js";

const EXPLAIN_MAX = 130;
const COMMON = ["id", "remember", "prepare", "fixed", "terminal", "machines", "online", "prepareServer"];
const LESSON = [...COMMON, "idea", "picture", "words", "setup", "apart", "tryit", "change", "mistakes", "task", "check"];
const PROJECT = [...COMMON, "brief", "given", "uses", "plan", "hints", "proof", "test", "extra"];
const VIEWS = ["way", "tree", "page", "flow", "hoses", "change", "rail", "vars", "script",
  "map", "rights", "people", "package", "processes", "disk", "doors", "keys", "service", "questions"];
// these pictures need a "scene", which is read on a real Linux (run-ubuntu.js)
const SCENE = ["rights", "people", "package", "processes", "disk", "doors", "keys", "service"];
// what a kind needs besides its text; optional fields end with a question mark
const TRY = {
  walk: ["cwd", "goals"], paths: ["cwd"], danger: ["cwd", "options"], wildcard: ["cwd", "start", "ideas"],
  pager: ["file", "goals"], grep: ["file", "start", "ideas"], pipe: ["stages", "results", "notes?"], rail: ["parts"],
  plug: ["run", "one", "two"], script: ["script", "names", "runs"], fits: ["line", "options"],
  rights: ["file", "people", "goals"], cases: ["checks", "cases"],
};
const WRITE = "run node scripts/run-shell.js --write";

// lines for Bash that are not explained on the page
function script(value, at, name, c) {
  if (value === undefined) return;
  if (!isStr(value) || value !== value.trim()) c.say(at, `${name} must be a text without a space or line break around it`);
  else if (value.includes("\r")) c.say(at, `${name} has Windows line ends (\\r)`);
}

function run(o, at, c) {
  if (!isStr(o.run) || o.run !== o.run.trim() || /[\r\n]/.test(o.run)) c.say(at, `"run" must be one line without a space around it`);
  if (o.answer !== undefined && !isStr(o.answer)) c.say(at, `"answer" must be a non-empty string when present`);
  script(o.write, at, `"write"`, c);
  if (o.wait !== undefined && !(o.wait > 0 && o.wait <= 5)) c.say(at, `"wait" must be a number of seconds up to 5`);
  for (const f of ["stop", "clear", "varies", "norun"]) if (o[f] !== undefined && o[f] !== true) c.say(at, `"${f}" must be true or left out`);
}

function command(o, at, c) {
  if (!c.object(o, ["run", "see", "answer", "varies", "norun", "write", "stop", "wait"], at)) return;
  run(o, at, c);
  if (o.see !== undefined && !isStr(o.see)) c.say(at, `"see" must be a non-empty string when present`);
  if (o.varies && !isStr(o.see)) c.say(at, `"varies" needs an example in "see"`);
}
const commands = (value, at, name, c) => c.array(value, at, `"${name}"`, 1).forEach((o, i) => command(o, `${at}, ${name} ${i + 1}`, c));

function tree(value, at, c) {
  const folders = new Set([""]);
  for (const row of c.array(value, at, `"tree"`, 0)) {
    if (!Array.isArray(row) || row.length !== 2 || !isStr(row[0]) || !(row[1] === null || (isInt(row[1]) && row[1] >= 0))) {
      c.say(at, `"tree" has ${show(row)}, it must be [path, size] or [path, null] for a folder`);
      continue;
    }
    const parent = row[0].split("/").slice(0, -1).join("/");
    if (!folders.has(parent)) c.say(at, `"tree": ${show(row[0])} comes before its folder`);
    if (row[1] === null) folders.add(row[0]);
  }
}

function state(s, at, { view, needsTree, machines }, watch, c) {
  if (machines && (!isStr(s.user) || !isStr(s.host))) c.say(at, `"user" and "host" are missing: ${WRITE}`);
  if (SCENE.includes(view) && s.scene === undefined) c.say(at, `"scene" is missing, and the picture needs it: ${WRITE}`);
  if (typeof s.cwd !== "string") c.say(at, `"cwd" is missing: run node scripts/run-shell.js --write`);
  if (needsTree) tree(s.tree, at, c);
  if (watch.length && !isObj(s.files)) c.say(at, `"files" is missing, because the picture shows files: ${WRITE}`);
}

// what the picture of a view needs in every step; run-shell.js measures it
const MEASURED = { flow: "flow", hoses: "streams", rail: "rail", vars: "vars" };

function trace(rows, at, code, c) {
  const last = String(code ?? "").split("\n").length;
  c.array(rows, at, `"trace"`, 1).forEach((r) => { if (!isInt(r?.line) || r.line < 1 || r.line > last || !isObj(r.vars) || typeof r.out !== "string") c.say(at, `"trace" has ${show(r)}, which is no line of the script`); });
}

function player(t, isProject, machines, c) {
  if (!c.object(t, ["view", "watch", "light", "page", "script", "names", "files", "folder", "folders", "questions", "on", "begin", "steps"], "terminal")) return;
  if (!VIEWS.includes(t.view)) c.say("terminal", `"view" must be one of ${VIEWS.join(", ")}`);
  if (!machines && SCENE.includes(t.view)) c.say("terminal", `the view "${t.view}" needs a real Linux: "machines" is missing`);
  const needsTree = !machines && (t.view === "tree" || isProject);
  const need = { view: t.view, needsTree, machines };
  const watch = t.watch === undefined ? [] : [...c.array(t.watch, "terminal", `"watch"`, 1)];
  if (t.light !== undefined && (t.light !== true || t.view !== "tree")) c.say("terminal", `"light" must be true, and only for the view "tree"`);
  for (const [field, views] of [["page", ["page", "change"]], ["script", ["script"]], ["names", ["vars", "script", "rights", "people", "package", "service"]],
    ["files", ["rights", "people", "keys"]], ["folder", ["disk"]], ["folders", ["map"]], ["questions", ["questions"]]]) {
    if (views.includes(t.view) !== (t[field] !== undefined)) c.say("terminal", `"${field}" belongs to the view ${views.join(" or ")}, and is needed there`);
  }
  for (const f of ["page", "script"]) if (t[f] !== undefined && c.text(t[f], "terminal", `"${f}"`)) watch.push(t[f]);
  for (const f of ["names", "files"]) if (t[f] !== undefined) c.array(t[f], "terminal", `"${f}"`, 1);
  if (t.folders !== undefined) c.pairs(t.folders, "terminal, folders", ["path", "what"], 4, 12);
  if (t.questions !== undefined) c.pairs(t.questions, "terminal, questions", ["ask", "run"], 3, 8);
  if (t.on !== undefined && !list(machines).includes(t.on)) c.say("terminal", `"on" must be one of the machines`);
  if (t.page !== undefined && typeof t.begin?.files?.[t.page] !== "string") c.say("terminal", `"page": ${show(t.page)} is not a practice file`);
  for (const f of watch) if (![t.begin, ...list(t.steps)].some((s) => typeof s?.files?.[f] === "string")) c.say("terminal", `${show(f)} never exists, so there is nothing to show`);
  if (isObj(t.begin)) state(t.begin, "terminal, begin", need, watch, c);
  else c.say("terminal", `"begin" is missing: ${WRITE}`);
  c.array(t.steps, "terminal", `"steps"`, 3, 16).forEach((s, i) => {
    const at = `step ${i + 1}`;
    if (!c.object(s, ["run", "explain", "out", "exit", "cwd", "tree", "files", "answer", "stop", "clear", "varies", "write", "find", "lit", "flow", "streams", "rail", "vars", "trace", "wait", "at", "says", "good", "user", "host", "scene"], at)) return;
    run(s, at, c);
    if (c.text(s.explain, at, `"explain"`) && s.explain.length > EXPLAIN_MAX) c.say(at, `"explain" has ${s.explain.length} characters, at most ${EXPLAIN_MAX} fit`);
    if (typeof s.out !== "string" || !isInt(s.exit)) c.say(at, `"out" and "exit" are missing: run node scripts/run-shell.js --write`);
    state(s, at, need, watch, c);
    if (t.view === "questions" && s.at !== undefined && (!isInt(s.at) || !list(t.questions)[s.at] || !isStr(s.says) || typeof s.good !== "boolean")) c.say(at, `"at" must be the number of a question, with "says" and "good"`);
    if (t.view !== "questions" && s.at !== undefined) c.say(at, `"at" is only for the view "questions"`);
    if (s.find !== undefined && (t.view !== "page" || !isStr(s.find))) c.say(at, `"find" must be a text, and only for the view "page"`);
    const field = MEASURED[t.view];
    if (field && !isObj(s[field]) && !list(s[field]).length) c.say(at, `"${field}" is missing: ${WRITE}`);
    if (s.trace !== undefined) trace(s.trace, at, s.files?.[t.script], c);
  });
}

function tryKind(t, files, c) {
  if (t.kind === "pager") c.array(t.goals, "tryit", `"goals"`, 1).forEach((g, i) => {
    const at = `tryit, goal ${i + 1}`;
    if (!c.object(g, ["text", "line"], at)) return;
    c.text(g.text, at, `"text"`);
    if (!isInt(g.line) || g.line < 1 || g.line > files[t.file].trimEnd().split("\n").length) c.say(at, `"line" ${show(g.line)} is not a line of the file`);
  });
  if (t.kind === "grep" || t.kind === "wildcard") {
    c.text(t.start, "tryit", `"start"`);
    c.pairs(t.ideas, "tryit, ideas", ["pattern", "note"], 2, 6);
  }
  if (t.kind === "pipe") {
    const stages = c.array(t.stages, "tryit", `"stages"`, 2, 5);
    const keys = Array.from({ length: 2 ** Math.max(0, stages.length - 1) }, (_, n) => `1${n.toString(2).padStart(stages.length - 1, "0")}`);
    if (!keys.every((k) => list(t.results?.[k]).length === [...k].filter((x) => x === "1").length)) c.say("tryit", `"results" do not fit the stages: ${WRITE}`);
    for (const k of Object.keys(t.notes ?? {})) if (!keys.includes(k)) c.say("tryit", `"notes": ${show(k)} is not a combination of the stages`);
  }
  if (t.kind === "rail") c.array(t.parts, "tryit", `"parts"`, 2, 5).forEach((p, i) => {
    const at = `tryit, part ${i + 1}`;
    if (!c.object(p, ["op", "run"], at)) return;
    c.text(p.run, at, `"run"`);
    if (i ? !["&&", "||", ";"].includes(p.op) : p.op !== null) c.say(at, `"op" must be ${i ? "&&, || or ;" : "null for the first part"}`);
  });
  if (t.kind === "script") c.array(t.runs, "tryit", `"runs"`, 1, 4).forEach((r, i) => {
    const at = `tryit, run ${i + 1}`;
    if (!c.object(r, ["run", "exit", "trace"], at)) return;
    if (!isInt(r.exit)) return c.say(at, `"exit" is missing: ${WRITE}`);
    trace(r.trace, at, files[t.script], c);
  });
  if (t.kind === "rights") {
    if (!c.object(t.file, ["name", "kind", "owner", "group", "mode"], "tryit, file")) return;
    if (!/^[0-7]{3}$/.test(t.file.mode)) c.say("tryit, file", `"mode" must be three digits from 0 to 7`);
    const names = c.array(t.people, "tryit", `"people"`, 2, 4).map((p) => p?.name);
    c.array(t.goals, "tryit", `"goals"`, 1).forEach((g, i) => {
      const at = `tryit, goal ${i + 1}`;
      if (!c.object(g, ["text", "want"], at)) return;
      c.text(g.text, at, `"text"`);
      const wants = Object.entries(g.want ?? {});
      if (!wants.length || !wants.every(([n, w]) => names.includes(n) && /^[r-][w-][x-]$/.test(w))) c.say(at, `"want" must say for people of the list what they may do, as in "rw-"`);
    });
  }
  if (t.kind === "cases") {
    c.pairs(t.checks, "tryit, checks", ["ask", "run"], 2, 8);
    c.array(t.cases, "tryit", `"cases"`, 2, 4).forEach((x, i) => {
      const at = `tryit, case ${i + 1}`;
      if (!c.object(x, ["name", "problem", "before", "results", "causes", "answer", "why"], at)) return;
      for (const f of ["name", "problem", "why"]) c.text(x[f], at, `"${f}"`);
      script(x.before, at, `"before"`, c);
      const causes = c.array(x.causes, at, `"causes"`, 2, 5);
      causes.forEach((s) => c.text(s, at, `"causes"`));
      if (!isInt(x.answer) || x.answer < 0 || x.answer >= causes.length) c.say(at, `"answer" must be the number of a cause`);
      if (list(x.results).length !== list(t.checks).length || !x.results.every((r) => typeof r?.out === "string" && isInt(r.exit))) c.say(at, `"results" do not fit the checks: ${WRITE}`);
    });
  }
  if (t.kind === "fits") c.array(t.options, "tryit", `"options"`, 2).forEach((o, i) => {
    const at = `tryit, option ${i + 1}`;
    if (!c.object(o, ["run", "fits", "note"], at)) return;
    c.text(o.run, at, `"run"`);
    c.text(o.note, at, `"note"`);
    if (typeof o.fits !== "boolean") c.say(at, `"fits" must be true or false`);
  });
}

function tryIt(t, begin, c) {
  if (!isObj(t)) return void c.object(t, [], "tryit");
  if (!Object.hasOwn(TRY, t.kind)) return c.say("tryit", `"kind" must be one of ${Object.keys(TRY).join(", ")}`);
  const fields = TRY[t.kind];
  if (!c.object(t, ["kind", "text", ...fields.map((f) => f.replace("?", ""))], "tryit")) return;
  const none = fields.filter((f) => !f.endsWith("?") && t[f] === undefined);
  if (none.length) return none.forEach((f) => c.say("tryit", `"${f}" is missing${["results", "one", "two"].includes(f) ? `: ${WRITE}` : ""}`));
  c.text(t.text, "tryit", `"text"`);
  const sizes = new Map([["", null], ...list(begin?.tree).filter(Array.isArray)]);
  const folder = (p) => sizes.get(p) === null;
  const files = isObj(begin?.files) ? begin.files : {};
  if (["pager", "grep", "script"].includes(t.kind)) {
    const f = t.kind === "script" ? "script" : "file";
    if (typeof files[t[f]] !== "string") return c.say("tryit", `"${f}" ${show(t[f])} is not a file that the player shows`);
  }
  tryKind(t, files, c);
  if (fields.includes("cwd") && !folder(t.cwd)) c.say("tryit", `"cwd" ${show(t.cwd)} is not a folder of the lesson`);
  if (t.kind === "walk") c.array(t.goals, "tryit", `"goals"`, 1).forEach((g, i) => {
    if (!c.object(g, ["text", "at"], `tryit, goal ${i + 1}`)) return;
    c.text(g.text, `tryit, goal ${i + 1}`, `"text"`);
    if (!folder(g.at)) c.say(`tryit, goal ${i + 1}`, `"at" ${show(g.at)} is not a folder of the lesson`);
  });
  if (t.kind === "danger") c.array(t.options, "tryit", `"options"`, 2).forEach((o, i) => {
    const at = `tryit, option ${i + 1}`;
    if (!c.object(o, ["run", "gone", "note"], at)) return;
    run(o, at, c);
    c.text(o.note, at, `"note"`);
    for (const p of c.array(o.gone, at, `"gone"`, 0)) if (!sizes.has(p)) c.say(at, `"gone": ${show(p)} is not in the folders of the lesson`);
  });
}

function checkLesson(d, id, { index, isProject, earlier }, c, warn) {
  if (!c.object(d, isProject ? PROJECT : LESSON, "")) return;
  if (d.id !== id) c.say("", `"id" is ${show(d.id)}, but the file is ${id}.json`);
  if (d.remember === undefined) {
    if (index > 0) c.say("", `"remember" is missing (only the first lesson has none)`);
  } else if (c.object(d.remember, ["from", "question", "answer"], "remember")) {
    if (!earlier.has(d.remember.from)) c.say("remember", `"from" ${show(d.remember.from)} is not an earlier lesson`);
    c.text(d.remember.question, "remember", `"question"`);
    c.text(d.remember.answer, "remember", `"answer"`);
  }
  script(d.prepare, "", `"prepare"`, c);
  script(d.fixed, "", `"fixed"`, c);
  script(d.prepareServer, "", `"prepareServer"`, c);
  if (d.machines !== undefined && ![["ubuntu"], ["laptop", "server"]].some((m) => JSON.stringify(m) === JSON.stringify(d.machines))) c.say("", `"machines" must be ["ubuntu"] or ["laptop", "server"]`);
  if (d.online !== undefined && (d.online !== true || !d.machines)) c.say("", `"online" must be true, and only with "machines"`);
  if (d.prepareServer !== undefined && list(d.machines).length !== 2) c.say("", `"prepareServer" needs two machines`);
  player(d.terminal, isProject, d.machines, c);

  if (isProject) {
    for (const f of ["brief", "given"]) c.text(d[f], "", `"${f}"`);
    if (d.extra !== undefined) c.text(d.extra, "", `"extra"`);
    c.array(d.uses, "", `"uses"`, 1).forEach((u) => { if (!earlier.has(u)) c.say("uses", `${show(u)} is not an earlier lesson`); });
    c.array(d.plan, "", `"plan"`, 3, 6).forEach((p, i) => c.text(p, "", `plan step ${i + 1}`));
    c.array(d.hints, "", `"hints"`, 2, 5).forEach((h, i) => c.text(h, "", `hint ${i + 1}`));
    c.pairs(d.test, "test", ["do", "then"], 1, 3);
    command(d.proof, "proof", c);
    return;
  }

  c.text(d.idea, "", `"idea"`);
  c.text(d.picture, "", `"picture"`);
  c.pairs(d.words, "words", ["word", "meaning"], 1, 5);
  if (d.setup !== undefined) c.array(d.setup, "", `"setup"`, 1).forEach((s, i) => {
    const at = `setup ${i + 1}`;
    if (!c.object(s, ["title", "text", "link", "commands"], at)) return;
    if (s.commands !== undefined) c.array(s.commands, at, `"commands"`, 1).forEach((x) => { if (c.object(x, ["run"], at)) run(x, at, c); });
    for (const f of ["title", "text"]) c.text(s[f], at, `"${f}"`);
    if (s.link !== undefined && !(isStr(s.link?.text) && /^https:\/\//.test(s.link?.url))) c.say(at, `"link" needs "text" and a "url" with https`);
  });
  c.array(d.apart, "", `"apart"`, 1, 3).forEach((a, i) => {
    const at = `apart ${i + 1}`;
    if (!c.object(a, ["run", "parts"], at)) return;
    run(a, at, c);
    const parts = c.array(a.parts, at, `"parts"`, 2);
    parts.forEach((p, j) => { if (c.object(p, ["text", "meaning"], `${at}, part ${j + 1}`)) c.text(p.meaning, `${at}, part ${j + 1}`, `"meaning"`); });
    if (parts.map((p) => p?.text).join(" ") !== a.run) c.say(at, `the parts together must be the command "${a.run}"`);
  });
  if (d.tryit !== undefined) tryIt(d.tryit, d.terminal?.begin, c);
  c.array(d.change, "", `"change"`, 2, 3).forEach((x, i) => {
    const at = `change ${i + 1}`;
    if (!c.object(x, ["do", "then", "before", "commands"], at)) return;
    for (const f of ["do", "then"]) c.text(x[f], at, `"${f}"`);
    script(x.before, at, `"before"`, c);
    if (x.commands !== undefined) commands(x.commands, at, "commands", c);
  });
  c.array(d.mistakes, "", `"mistakes"`, 1, 2).forEach((m, i) => {
    const at = `mistake ${i + 1}`;
    if (!c.object(m, ["title", "about", "before", "commands", "fix", "fixed"], at)) return;
    for (const f of ["title", "about", "fix"]) c.text(m[f], at, `"${f}"`);
    script(m.before, at, `"before"`, c);
    for (const f of ["commands", "fixed"]) if (m[f] !== undefined) commands(m[f], at, f, c);
  });
  if (c.object(d.task, ["text", "before", "hints", "commands", "proof", "check"], "task")) {
    c.text(d.task.text, "task", `"text"`);
    script(d.task.before, "task", `"before"`, c);
    c.array(d.task.hints, "task", `"hints"`, 2, 2).forEach((h, i) => c.text(h, "task", `hint ${i + 1}`));
    commands(d.task.commands, "task", "commands", c);
    if (d.task.proof !== undefined) command(d.task.proof, "task, proof", c);
    if (d.task.check !== undefined) c.text(d.task.check, "task", `"check"`);
    if (d.task.proof === undefined && d.task.check === undefined) c.say("task", `needs "proof" or "check", so that the student can see if it worked`);
  }
  checkQuiz(d, c, warn);
}

export function checkLinux(course, lessons) {
  const errors = [];
  const warnings = [];
  const checksFor = (where) => makeChecks((message) => errors.push({ where, message }));
  const guard = (where, work) => {
    try { work(); } catch (e) { errors.push({ where, message: `could not be checked: ${e?.message}` }); }
  };
  let entries = [];
  guard("course.json", () => {
    const c = checksFor("course.json");
    entries = checkList(course, lessons, new Set(), new Set(), { fields: ["number", "title", "goal", "card"] }, c);
    list(course?.stages).forEach((s, i) => {
      if (s?.card === undefined) {
        if (entries.some((l) => l.stage === i + 1 && Object.hasOwn(lessons, l.id))) c.say(`stage ${i + 1}`, `needs a "card" with its commands`);
        return;
      }
      c.array(s.card, `stage ${i + 1}`, `"card"`, 1).forEach((x, j) => {
        const at = `stage ${i + 1}, card ${j + 1}`;
        if (!c.object(x, ["run", "does"], at)) return;
        run(x, at, c);
        c.text(x.does, at, `"does"`);
      });
    });
  });
  const earlier = new Set();
  entries.forEach((entry, index) => {
    if (Object.hasOwn(lessons, entry.id)) {
      const where = `${entry.id}.json`;
      guard(where, () => checkLesson(lessons[entry.id], entry.id, { index, isProject: entry.project === true, earlier }, checksFor(where), (message) => warnings.push({ where, message })));
    }
    earlier.add(entry.id);
  });
  for (const id of Object.keys(lessons)) if (!earlier.has(id)) errors.push({ where: `${id}.json`, message: "not listed in course.json" });
  return { errors, warnings };
}
