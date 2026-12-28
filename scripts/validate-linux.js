// Checks the course "Learn Linux": data/linux/course.json and data/linux/lessons/*.json. The format is in README.md,
// "Learn Linux". No files are read here; validate-data.js does that.
// checkLinux(course, lessons) returns { errors, warnings }, each a list of { where, message }, as checkCourse does.
// Whether the commands really answer what the page says is checked by run-shell.js.
import { checkList, checkQuiz, isInt, isObj, isStr, list, makeChecks, show } from "./validate-course.js";

const EXPLAIN_MAX = 130;
const COMMON = ["id", "remember", "prepare", "fixed", "terminal"];
const LESSON = [...COMMON, "idea", "picture", "words", "setup", "apart", "tryit", "change", "mistakes", "task", "check"];
const PROJECT = [...COMMON, "brief", "given", "uses", "plan", "hints", "proof", "test", "extra"];
const TRY = { walk: ["goals"], paths: [], danger: ["options"] };

// lines for Bash that are not explained on the page
function script(value, at, name, c) {
  if (value === undefined) return;
  if (!isStr(value) || value !== value.trim()) c.say(at, `${name} must be a text without a space or line break around it`);
  else if (value.includes("\r")) c.say(at, `${name} has Windows line ends (\\r)`);
}

function run(o, at, c) {
  if (!isStr(o.run) || o.run !== o.run.trim() || /[\r\n]/.test(o.run)) c.say(at, `"run" must be one line without a space around it`);
  if (o.answer !== undefined && !isStr(o.answer)) c.say(at, `"answer" must be a non-empty string when present`);
  for (const f of ["stop", "clear", "varies", "norun"]) if (o[f] !== undefined && o[f] !== true) c.say(at, `"${f}" must be true or left out`);
}

function command(o, at, c) {
  if (!c.object(o, ["run", "see", "answer", "varies", "norun"], at)) return;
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

function state(s, at, way, watch, c) {
  if (typeof s.cwd !== "string") c.say(at, `"cwd" is missing: run node scripts/run-shell.js --write`);
  if (way) return;
  tree(s.tree, at, c);
  if (watch.length && !isObj(s.files)) c.say(at, `"files" is missing, because the lesson has "watch"`);
}

function player(t, c) {
  if (!c.object(t, ["view", "watch", "begin", "steps"], "terminal")) return;
  if (!["way", "tree"].includes(t.view)) c.say("terminal", `"view" must be "way" or "tree"`);
  const way = t.view === "way";
  const watch = t.watch === undefined ? [] : c.array(t.watch, "terminal", `"watch"`, 1);
  if (isObj(t.begin)) state(t.begin, "terminal, begin", way, watch, c);
  else c.say("terminal", `"begin" is missing: run node scripts/run-shell.js --write`);
  c.array(t.steps, "terminal", `"steps"`, 3, 16).forEach((s, i) => {
    const at = `step ${i + 1}`;
    if (!c.object(s, ["run", "explain", "out", "exit", "cwd", "tree", "files", "answer", "stop", "clear", "varies"], at)) return;
    run(s, at, c);
    if (c.text(s.explain, at, `"explain"`) && s.explain.length > EXPLAIN_MAX) c.say(at, `"explain" has ${s.explain.length} characters, at most ${EXPLAIN_MAX} fit`);
    if (typeof s.out !== "string" || !isInt(s.exit)) c.say(at, `"out" and "exit" are missing: run node scripts/run-shell.js --write`);
    state(s, at, way, watch, c);
  });
}

function tryIt(t, begin, c) {
  if (!c.object(t, ["kind", "text", "cwd", ...(TRY[t?.kind] ?? [])], "tryit")) return;
  if (!Object.hasOwn(TRY, t.kind)) return c.say("tryit", `"kind" must be one of ${Object.keys(TRY).join(", ")}`);
  c.text(t.text, "tryit", `"text"`);
  const sizes = new Map([["", null], ...list(begin?.tree).filter(Array.isArray)]);
  const folder = (p) => sizes.get(p) === null;
  if (!folder(t.cwd)) c.say("tryit", `"cwd" ${show(t.cwd)} is not a folder of the lesson`);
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
  player(d.terminal, c);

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
    if (!c.object(s, ["title", "text", "link"], at)) return;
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
