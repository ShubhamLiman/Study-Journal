// Checks the course "Learn Go": data/course/course.json and data/course/lessons/*.json.
// The format is in README.md, "Learn Go (the course from zero)". No files are read here; validate-data.js does that.
// checkCourse(course, lessons, { conceptSlugs, problemSlugs }) returns { errors, warnings }, each a list of { where, message }.
// "lessons" is { "<file name without .json>": parsed content }, "where" is the file: "course.json" or "<id>.json".
// Whether programs really run as written is checked by run-course.js.

const COURSE_FILE = "course.json";
const WHERE = ["playground", "computer", "any"];
const FIRST_MET_ON = "2026-11-23";
const NOTE_MAX = 24;
const EXPLAIN_MAX = 130;
// where a program of the course is when it crashes
const CRASH_PLACE = /^\tC:\/Users\/asha\/hello\/main\.go:(\d+) \+0x[0-9a-f]+$/;

const COMMON = ["id", "where", "adds", "remember"];
const TEACHING = ["idea", "picture", "words", "typing", "change", "mistakes", "task", "check"];
const FILE = /^[a-z]+(_test)?\.go$/;
const RUNNING = ["program", "output", "trace", "waiting", "markers"];
const COUNTING = ["slow", "cost", "when", "solve"]; // only in Learn DSA
const KINDS = {
  normal: { name: "a normal lesson", fields: [...COMMON, ...TEACHING, ...RUNNING] },
  setup: { name: "a lesson with setup", fields: [...COMMON, ...TEACHING, "setup", "folder", "startsFrom"] },
  project: { name: "a project", fields: [...COMMON, "brief", "given", "expected", "uses", "plan", "hints", "solution", "test", "extra"] },
};
const ALL_FIELDS = new Set(Object.values(KINDS).flatMap((k) => k.fields));

export const isObj = (o) => o !== null && typeof o === "object" && !Array.isArray(o);
export const isStr = (s) => typeof s === "string" && s.length > 0;
export const isInt = (n) => Number.isInteger(n);
export const list = (v) => (Array.isArray(v) ? v : []);
const has = (o, key) => isObj(o) && Object.hasOwn(o, key);
export const show = (v) => (typeof v === "string" ? `"${v}"` : String(JSON.stringify(v)));
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const unmarked = (s) => s.replace(/`|\*\*/g, "");
// the code without its texts and comments, to look for words and brackets that Go really reads
const bare = (code) => code.replace(/\/\/.*|"(?:\\.|[^"\\\n])*"|`[^`]*`|'(?:\\.|[^'\\\n])*'/g, "");

function isRealDate(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

// Small checks that all report to one err function. "at" is the place, such as `trace step 3`.
export function makeChecks(err) {
  const say = (at, message) => err(at ? `${at}: ${message}` : message);

  function known(o, fields, at) {
    for (const key of Object.keys(o)) if (!fields.includes(key)) say(at, `unknown field "${key}"`);
  }

  // a text shown on the page
  function text(value, at, name) {
    if (!isStr(value)) return say(at, `${name} must be a non-empty string`), false;
    if ((value.match(/`/g)?.length ?? 0) % 2) say(at, `${name} has an odd number of backticks`);
    const outside = value.replace(/`[^`]*`/g, "`code`");
    if ((outside.match(/\*\*/g)?.length ?? 0) % 2) say(at, `${name} has an odd number of **`);
    if (value !== value.trim()) say(at, `${name} has a space or line break at the start or end`);
    if (outside.includes("  ")) say(at, `${name} has a double space`);
    if (value.includes("\u2014")) say(at, `${name} has an em dash`);
    return true;
  }

  function object(value, fields, at) {
    if (!isObj(value)) return say(at, "must be an object"), false;
    known(value, fields, at);
    return true;
  }

  // a list with min to max entries; returns the entries that can be looked at
  function array(value, at, name, min, max = Infinity) {
    const many = min === max ? `exactly ${min}` : max === Infinity ? `at least ${min}` : `${min} to ${max}`;
    if (!Array.isArray(value)) return say(at, `${name} must be a list of ${many}`), [];
    if (value.length < min || value.length > max) say(at, `${name} must have ${many} entries, it has ${value.length}`);
    return value;
  }

  // a list of objects whose fields are all texts, such as words or change
  function pairs(value, name, fields, min, max) {
    array(value, "", `"${name}"`, min, max).forEach((item, i) => {
      const at = `${name} ${i + 1}`;
      if (object(item, fields, at)) for (const f of fields) text(item[f], at, `"${f}"`);
    });
  }

  function code(value, at, name) {
    if (!isStr(value)) return say(at, `${name} must be a non-empty string`), false;
    if (!value.startsWith("package main\n")) say(at, `${name} must start with "package main" and a new line`);
    if (!value.endsWith("\n") || value.endsWith("\n\n")) say(at, `${name} must end with exactly one newline`);
    if (value.includes("\r")) say(at, `${name} has Windows line ends (\\r)`);
    value.split("\n").forEach((line, i) => {
      const l = line.replace(/\r$/, "");
      if (/^\t* /.test(l)) say(at, `${name} line ${i + 1} is indented with spaces (use tabs)`);
      if (/[ \t]$/.test(l)) say(at, `${name} line ${i + 1} has spaces or tabs at the end`);
    });
    return true;
  }

  // what a program prints, compared letter by letter
  function printed(value, at, name) {
    if (!isStr(value)) return say(at, `${name} must be a non-empty string`), false;
    if (/\s$/.test(value)) say(at, `${name} has a space or newline at the end`);
    return true;
  }

  function commands(value, at) {
    array(value, at, `"commands"`, 1).forEach((c, i) => {
      const ct = `${at ? `${at}, ` : ""}command ${i + 1}`;
      if (!object(c, ["run", "see"], ct)) return;
      if (!isStr(c.run) || !c.run.trim()) say(ct, `"run" must be a non-empty string`);
      else if (/[\r\n]/.test(c.run)) say(ct, `"run" must be on one line`);
      if (c.see !== undefined && !isStr(c.see)) say(ct, `"see" must be a non-empty string when present`);
    });
  }

  // several files of one program: { "price.go": code }
  function files(value, at) {
    if (!isObj(value) || !Object.keys(value).length) return say(at, `"files" must be an object from file name to code`);
    for (const [name, content] of Object.entries(value)) {
      if (!FILE.test(name)) say(at, `"files": ${show(name)} is not a file name such as "price.go"`);
      code(content, at, name);
    }
  }

  return { say, known, text, object, array, pairs, code, printed, commands, files };
}

// A pointer: the box it goes to. A box of another function is not in "vars", so its content is given here.
function checkPointer(v, at, earlier, s, c) {
  const { to } = v;
  if (!c.object(to, ["name", "in", "value", "fields"], `${at}, to`)) return;
  if (!isStr(to.name)) return c.say(at, `"to" needs the "name" of a box`);
  if (to.in === undefined) {
    if (!earlier.some((b) => isObj(b) && b.name === to.name)) c.say(at, `"to": there is no box ${show(to.name)} before this one`);
    if (to.value !== undefined || to.fields !== undefined) c.say(at, `"to": the content is only for a box of another function`);
    return;
  }
  if (!isStr(to.in) || to.in === s.in) return c.say(at, `"to": "in" must name another function`);
  const { name, in: other, ...content } = to;
  if ((content.value === undefined) === (content.fields === undefined)) return c.say(at, `"to": a box of another function needs "value" or "fields"`);
  checkInside(content, `${at}, to`, [], s, c);
}

/** What one box holds. "earlier" are the boxes before it, "s" is the step. */
function checkInside(v, at, earlier, s, c) {
  const kinds = ["value", "node", "items", "letters", "pairs", "fields", "rows", "to"].filter((k) => v[k] !== undefined);
  if (kinds.length !== 1) return c.say(at, `needs exactly one of "value", "node", "items", "letters", "pairs", "fields", "rows" and "to"`);
  const kind = kinds[0];
  for (const f of ["look", "part"]) if (["value", "to", "node"].includes(kind) && v[f] !== undefined) c.say(at, `"${f}" does not belong to a "${kind}"`);
  if (v.columns !== undefined && kind !== "rows") c.say(at, `"columns" is only for "rows"`);
  if (kind === "node") {
    const nodes = list(s.nodes?.chain ?? s.nodes?.tree);
    if (!isInt(v.node) || v.node < 0 || v.node >= nodes.length) c.say(at, `"node" ${show(v.node)} is not the number of a node of this step`);
    return;
  }
  if (kind === "to") return checkPointer(v, at, earlier, s, c);
  if (kind === "value") return isStr(v.value) || c.say(at, `"value" must be a non-empty string`);

  const pieces = c.array(v[kind], at, `"${kind}"`, 0);
  const byName = kind === "pairs" || kind === "fields";
  if (byName) {
    const what = kind === "pairs" ? "key" : "field";
    const ok = pieces.every((p) => Array.isArray(p) && p.length === 2 && p.every(isStr));
    if (!ok) return c.say(at, `"${kind}" must hold pairs of a ${what} and a value`);
    if (new Set(pieces.map((p) => p[0])).size < pieces.length) c.say(at, `a ${what} is there twice`);
  } else if (kind === "rows") {
    const columns = c.array(v.columns, at, `"columns"`, 1);
    if (!columns.every(isStr)) return c.say(at, `"columns" must hold the names of the fields`);
    if (!pieces.every((r) => Array.isArray(r) && r.length === columns.length && r.every(isStr))) return c.say(at, `every row needs a value for each of the ${columns.length} columns`);
  } else if (!pieces.every(isStr)) return c.say(at, `"${kind}" must hold non-empty strings`);

  if (v.look !== undefined) {
    const look = c.array(v.look, at, `"look"`, 1);
    look.forEach((l, i) => {
      const there = byName ? pieces.some((p) => p[0] === l) : isInt(l) && l >= 0 && l < pieces.length;
      if (!there) c.say(at, `"look": ${show(l)} is not ${kind === "pairs" ? "a key" : kind === "fields" ? "a field" : "a position"} in the box`);
      if (look.indexOf(l) < i) c.say(at, `"look" has ${show(l)} twice`);
    });
  }
  if (v.part === undefined) return;
  if (kind !== "items") return c.say(at, `"part" is only for a list`);
  if (!c.object(v.part, ["of", "from"], `${at}, part`)) return;
  const whole = earlier.find((b) => isObj(b) && b.name === v.part.of);
  if (!whole || !Array.isArray(whole.items)) return c.say(at, `"part": there is no list ${show(v.part.of)} before this box`);
  const from = v.part.from;
  if (!isInt(from) || from < 0) return c.say(at, `"part": "from" must be a position`);
  if (!pieces.every((p, i) => p === whole.items[from + i])) c.say(at, `"part": the values are not those of ${show(v.part.of)} from position ${from} on`);
}

// the structs that point to each other: { chain: [[value, next]] } or { tree: [[value, left, right]] }
function checkNodes(nodes, at, c) {
  if (!c.object(nodes, ["chain", "tree"], `${at}, nodes`)) return;
  const kinds = Object.keys(nodes);
  if (kinds.length !== 1) return c.say(at, `"nodes" needs either "chain" or "tree"`);
  const size = kinds[0] === "chain" ? 2 : 3;
  const all = c.array(nodes[kinds[0]], at, `"nodes"`, 1);
  all.forEach((n, i) => {
    const ok = Array.isArray(n) && n.length === size && isStr(n[0]) && n.slice(1).every((to) => to === null || (isInt(to) && to >= 0 && to < all.length));
    if (!ok) c.say(at, `node ${i} must be a value and ${size - 1 === 1 ? "the number of the next node" : "the numbers of two nodes"}, or null`);
  });
}

function checkTrace(d, typesTaught, c, warn) {
  const steps = c.array(d.trace, "", `"trace"`, 2);
  const program = typeof d.program === "string" ? d.program : null;
  const lines = program === null ? [] : program.replace(/\n$/, "").split("\n");
  const source = program === null ? "" : bare(program);
  const loops = /\bfor\b/.test(source);
  const mainStart = lines.findIndex((l) => /^func main\(/.test(l));
  let mainEnd = lines.findIndex((l, i) => i >= mainStart && /^\}|^func main\(.*\}\s*$/.test(l));
  if (mainEnd < 0) mainEnd = lines.length - 1;
  if (program !== null && mainStart < 0) c.say("program", `has no "func main"`);
  // only in a program with one function and no { } blocks in it can a box never go away before the end
  const functions = [...source.matchAll(/^func (?:\([^)]*\) )?(\w+)\(/gm)].map((m) => m[1]);
  const manyFunctions = functions.length > 1;
  const recursive = source.split(/^(?=func )/m).some((f) => { const name = f.match(/^func (\w+)\(/)?.[1]; return name && new RegExp(`(?<![\\w.])${name}\\(`).test(f.slice(5 + name.length)); });
  const flat = mainStart >= 0 && (source.match(/\bfunc\b/g) ?? []).length === 1 && !bare(lines.slice(mainStart + 1, mainEnd).join("\n")).includes("{");

  if (d.markers !== undefined) {
    c.array(d.markers, "", `"markers"`, 1, 3).forEach((m) => {
      if (!list(d.trace).some((s) => list(s?.vars).some((v) => v?.name === m && /^-?\d+$/.test(v?.value)))) c.say("", `"markers": no step has a box ${show(m)} with a position in it`);
    });
  }
  if (d.waiting !== undefined && d.waiting !== true) c.say("", `"waiting" must be true when present`);
  if (d.waiting && !manyFunctions) c.say("", `"waiting" is only for a program with more than one function`);

  const seen = new Set();
  const printedLines = [];
  let withVars = 0;
  let objects = 0;
  let boxes = 0;
  let typed = 0;
  let before = null;

  steps.forEach((s, i) => {
    const at = `trace step ${i + 1}`;
    if (!c.object(s, ["line", "in", "explain", "vars", "note", "print", "nodes", "depth"], at)) return void (before = null);
    objects += 1;

    let line = null;
    if (!isInt(s.line)) c.say(at, `"line" must be a whole number`);
    else if (program !== null) {
      if (s.line < 1 || s.line > lines.length) c.say(at, `line ${s.line} is not a line of the program (1 to ${lines.length})`);
      else {
        line = lines[s.line - 1];
        if (!line.trim()) c.say(at, `line ${s.line} is blank`);
        else if (line.trim().startsWith("//")) c.say(at, `line ${s.line} is only a comment`);
        if (i === 0 && mainStart >= 0 && (s.line - 1 < mainStart || s.line - 1 > mainEnd)) c.say(at, `the first step must be at or inside "func main", line ${s.line} is not`);
        if (seen.has(s.line) && !loops && !manyFunctions) c.say(at, `line ${s.line} runs twice, but the program has no "for" and no second function`);
        seen.add(s.line);
      }
    }

    if (program !== null) {
      if (manyFunctions && !functions.includes(s.in)) c.say(at, `"in" must name the function that runs (${functions.join(", ")})`);
      if (!manyFunctions && s.in !== undefined) c.say(at, `"in" is only for a program with more than one function`);
    }

    if (c.text(s.explain, at, `"explain"`)) {
      const length = s.explain.replace(/`/g, "").length;
      if (length > EXPLAIN_MAX) c.say(at, `"explain" is ${length} characters, ${EXPLAIN_MAX} at most`);
      if (!/[.?!]$/.test(unmarked(s.explain))) c.say(at, `"explain" must end with . ? or !`);
    }
    if (s.note !== undefined && c.text(s.note, at, `"note"`)) {
      const length = s.note.replace(/`/g, "").length;
      if (length > NOTE_MAX) c.say(at, `"note" is ${length} characters, ${NOTE_MAX} at most`);
    }

    if (s.nodes !== undefined) checkNodes(s.nodes, at, c);
    if (recursive ? !isInt(s.depth) || s.depth < 1 : s.depth !== undefined) c.say(at, recursive ? `needs "depth", the number of open calls` : `"depth" is only for a program with a function that calls itself`);

    if (s.print !== undefined) {
      const out = c.array(s.print, at, `"print"`, 1);
      out.forEach((p) => {
        if (typeof p !== "string") c.say(at, `"print" must hold strings`);
        else printedLines.push(p);
      });
      if (line !== null && !line.includes("fmt.Print")) c.say(at, `it prints, but line ${s.line} has no "fmt.Print"`);
    }

    let names = null;
    if (s.vars !== undefined) {
      withVars += 1;
      if (!Array.isArray(s.vars)) c.say(at, `"vars" must be a list`);
      else {
        names = new Set();
        s.vars.forEach((v, j) => {
          const vt = `${at}, box ${j + 1}`;
          if (!c.object(v, ["name", "value", "items", "letters", "pairs", "fields", "columns", "rows", "to", "node", "look", "part", "type"], vt)) return;
          boxes += 1;
          if (!isStr(v.name)) c.say(vt, `"name" must be a non-empty string`);
          else {
            if (names.has(v.name)) c.say(vt, `two boxes are called "${v.name}"`);
            names.add(v.name);
            if (program !== null && !new RegExp(`(?<!\\w)${escape(v.name)}(?!\\w)`).test(program)) c.say(vt, `"${v.name}" is not a word of the program`);
          }
          checkInside(v, vt, s.vars.slice(0, j), s, c);
          if (v.type !== undefined) {
            typed += 1;
            if (!isStr(v.type)) c.say(vt, `"type" must be a non-empty string when present`);
          }
        });
      }
    }
    if (flat && before && names) {
      const gone = [...before].filter((n) => !names.has(n));
      const allGoneAtEnd = i === steps.length - 1 && names.size === 0;
      if (gone.length && !allGoneAtEnd) warn(`${at}: the box "${gone[0]}" is gone, but this program has no { } block that could end`);
    }
    before = names;
  });

  if (withVars && withVars < objects) c.say("trace", `"vars" must be in every step or in none (${withVars} of ${objects} have it)`);
  if (typed && typed < boxes) c.say("trace", `"type" must be given for all boxes or for none (${typed} of ${boxes} have it)`);
  if (typed && !typesTaught) c.say("trace", `"type" is given, but no lesson up to this one adds a "type:..."`);
  if (typeof d.output === "string" && printedLines.join("\n") !== d.output) c.say("trace", `the "print" lines together are not exactly "output"`);
}

function checkMistakes(d, c) {
  c.array(d.mistakes, "", `"mistakes"`, 1, 2).forEach((m, i) => {
    const at = `mistake ${i + 1}`;
    if (!c.object(m, ["title", "about", "fix", "metOn", "code", "shows", "fixed", "commands", "files"], at)) return;
    for (const f of ["title", "about", "fix"]) c.text(m[f], at, `"${f}"`);
    if (m.metOn !== undefined) {
      if (!isRealDate(m.metOn)) c.say(at, `"metOn" must be a real date YYYY-MM-DD`);
      else if (m.metOn < FIRST_MET_ON) c.say(at, `"metOn" ${m.metOn} is before ${FIRST_MET_ON}`);
    }
    if (m.files !== undefined) {
      c.files(m.files, at);
      if (m.commands === undefined) c.say(at, `"files" needs "commands"`);
    }
    const ofCode = ["code", "shows", "fixed"].filter((f) => m[f] !== undefined);
    if (m.commands !== undefined) {
      if (ofCode.length) c.say(at, `has "commands" and also "${ofCode[0]}": use one kind`);
      return c.commands(m.commands, at);
    }
    if (!ofCode.length) return c.say(at, `needs "code", "shows" and "fixed", or "commands"`);
    const codeOk = c.code(m.code, at, `"code"`);
    if (c.code(m.fixed, at, `"fixed"`) && m.fixed === m.code) c.say(at, `"fixed" is the same as "code"`);
    const shows = m.shows;
    if (!c.object(shows, ["kind", "text", "again"], `${at}, shows`)) return;
    if (!["error", "output", "endless", "crash", "varies"].includes(shows.kind)) c.say(at, `shows: "kind" must be "error", "output", "endless", "crash" or "varies"`);
    if (shows.kind !== "varies" && shows.again !== undefined) c.say(at, `shows: "again" is only for "varies"`);
    if (!isStr(shows.text)) return c.say(at, `shows: "text" must be a non-empty string`);
    if (shows.kind === "endless" && !/[^\n]\n\.\.\.$/.test(shows.text)) c.say(at, `shows: the text of an endless program must end with a line "..."`);
    const count = codeOk ? m.code.replace(/\n$/, "").split("\n").length : null;
    if (shows.kind === "varies") {
      const lines = (text) => text.split("\n").sort().join("\n");
      if (!isStr(shows.again)) c.say(at, `shows: "varies" needs "again", what it prints another time`);
      else if (shows.again === shows.text) c.say(at, `shows: "again" is the same as "text"`);
      else if (lines(shows.again) !== lines(shows.text)) c.say(at, `shows: "again" must have the lines of "text" in another order`);
    }
    if (shows.kind === "crash") {
      const lines = shows.text.split("\n");
      if (!lines.some((l) => /^(panic|fatal error): \S/.test(l))) c.say(at, `shows: a crash has a line that starts with "panic: " or "fatal error: "`);
      const place = lines.map((l) => CRASH_PLACE.exec(l)).find(Boolean);
      if (!place) c.say(at, `shows: a crash names the place in a line such as "\\tC:/Users/asha/hello/main.go:8 +0x92"`);
      else if (count !== null && (Number(place[1]) < 1 || Number(place[1]) > count)) c.say(at, `shows: names line ${place[1]}, but "code" has ${count} lines`);
      if (lines.at(-1) !== "exit status 2") c.say(at, `shows: a crash ends with the line "exit status 2"`);
    }
    if (shows.kind !== "error") return;
    const file = d.where === "playground" ? "./prog.go" : ".\\main.go";
    shows.text.split("\n").forEach((line, j) => {
      if (j > 0 && line.startsWith("\t")) return; // more about the message above, such as "have (string)"
      const found = new RegExp(`^${escape(file)}:(\\d+):(\\d+): \\S`).exec(line);
      if (!found) return c.say(at, `shows: line ${j + 1} must look like "${file}:LINE:COL: message"`);
      const n = Number(found[1]);
      if (count !== null && (n < 1 || n > count)) c.say(at, `shows: names line ${n}, but "code" has ${count} lines`);
    });
  });
}

// things to change, each with what happens then; "code" and "prints" are the changed program
function checkChange(d, c) {
  c.array(d.change, "", `"change"`, 1, 3).forEach((x, i) => {
    const at = `change ${i + 1}`;
    if (!c.object(x, ["do", "then", "code", "prints"], at)) return;
    for (const f of ["do", "then"]) c.text(x[f], at, `"${f}"`);
    if ((x.code === undefined) !== (x.prints === undefined)) c.say(at, `needs "code" and "prints" together`);
    if (x.code !== undefined && c.code(x.code, at, `"code"`) && x.code === d.program) c.say(at, `"code" is the same as "program"`);
    if (x.prints !== undefined) c.printed(x.prints, at, `"prints"`);
  });
}

export function checkQuiz(d, c, warn) {
  const answers = [];
  c.array(d.check, "", `"check"`, 3, 3).forEach((q, i) => {
    const at = `check ${i + 1}`;
    if (!c.object(q, ["question", "options", "answer", "why"], at)) return;
    c.text(q.question, at, `"question"`);
    c.text(q.why, at, `"why"`);
    const options = c.array(q.options, at, `"options"`, 2, 4);
    options.forEach((o, j) => c.text(o, at, `option ${j + 1}`));
    if (new Set(options).size < options.length) c.say(at, "two options are the same");
    if (!isInt(q.answer) || q.answer < 0 || q.answer >= options.length) c.say(at, `"answer" ${show(q.answer)} is not the index of an option`);
    else answers.push(q.answer);
  });
  if (answers.length === 3 && new Set(answers).size === 1) warn(`check: all three answers are option ${answers[0]} (counting from 0)`);
}

function checkTask(task, c) {
  if (!c.object(task, ["text", "given", "expected", "note", "hints", "solution", "commands", "files", "folder"], "task")) return;
  c.text(task.text, "task", `"text"`);
  c.printed(task.expected, "task", `"expected"`);
  if (task.note !== undefined) c.text(task.note, "task", `"note"`);
  c.array(task.hints, "task", `"hints"`, 2, 2).forEach((h, i) => c.text(h, "task", `hint ${i + 1}`));
  if (typeof task.given === "string") c.code(task.given, "task", `"given"`);
  else if (task.given !== undefined) c.files(task.given, "task");
  if (task.files === undefined) c.code(task.solution, "task", `"solution"`);
  else {
    c.files(task.files, "task");
    if (task.solution !== undefined) c.say("task", `has "files" and also "solution": use one kind`);
    if (!isStr(task.folder)) c.say("task", `"files" needs "folder", the name of the project`);
    if (task.commands === undefined) c.say("task", `"files" needs "commands"`);
  }
  if (task.commands !== undefined) c.commands(task.commands, "task");
}

// "slow": the first program anybody would write
function checkSlow(slow, c) {
  if (!c.object(slow, ["text", "code", "output"], "slow")) return;
  c.text(slow.text, "slow", `"text"`);
  c.code(slow.code, "slow", `"code"`);
  c.printed(slow.output, "slow", `"output"`);
}

// "cost": a table of the steps for three sizes, and the family (such as O(n)) once it is taught
function checkCost(cost, c) {
  if (!c.object(cost, ["text", "sizes", "rows"], "cost")) return;
  c.text(cost.text, "cost", `"text"`);
  const number = (v, at) => { if (typeof v !== "string" || !/^\d{1,3}(,\d{3})*$/.test(v)) c.say(at, `${show(v)} must be a number written like "1,000"`); };
  c.array(cost.sizes, "cost", `"sizes"`, 3, 3).forEach((v) => number(v, "cost, sizes"));
  c.array(cost.rows, "cost", `"rows"`, 1, 5).forEach((r, i) => {
    const at = `cost, row ${i + 1}`;
    if (!c.object(r, ["name", "counts", "time", "memory"], at)) return;
    c.text(r.name, at, `"name"`);
    c.array(r.counts, at, `"counts"`, 3, 3).forEach((v) => number(v, at));
    for (const f of ["time", "memory"]) if (r[f] !== undefined && (typeof r[f] !== "string" || !/^O\(.+\)$/.test(r[f]))) c.say(at, `"${f}" must look like "O(n)"`);
  });
}

function checkSetup(setup, c) {
  c.array(setup, "", `"setup"`, 1).forEach((s, i) => {
    const at = `setup ${i + 1}`;
    if (!c.object(s, ["title", "text", "link", "commands", "file", "code", "after"], at)) return;
    c.text(s.title, at, `"title"`);
    c.text(s.text, at, `"text"`);
    if (s.after !== undefined) c.text(s.after, at, `"after"`);
    if (s.link !== undefined && c.object(s.link, ["text", "url"], `${at}, link`)) {
      c.text(s.link.text, `${at}, link`, `"text"`);
      if (typeof s.link.url !== "string" || !s.link.url.startsWith("https://")) c.say(`${at}, link`, `"url" must start with https://`);
    }
    if (s.commands !== undefined) c.commands(s.commands, at);
    if (s.code !== undefined) c.code(s.code, at, `"code"`);
    if (s.file !== undefined && (typeof s.file !== "string" || !FILE.test(s.file))) c.say(at, `"file" must be a file name such as "price.go"`);
    if (s.file !== undefined && s.code === undefined) c.say(at, `"file" needs "code"`);
  });
}

// ctx: { index (place in the course list, or -1), isProject, earlier: Map id -> entry, added: Map name -> id, typesTaught }
function checkLesson(d, file, ctx, c, warn) {
  if (!isObj(d)) return c.say("", "the lesson must be an object");
  const kind = KINDS[ctx.isProject ? "project" : d.setup !== undefined ? "setup" : "normal"];
  for (const key of Object.keys(d)) {
    if (kind.fields.includes(key) || (ctx.dsa && kind === KINDS.normal && COUNTING.includes(key))) continue;
    c.say("", ALL_FIELDS.has(key) ? `"${key}" does not belong in ${kind.name}` : `unknown field "${key}"`);
  }
  if (d.id !== file) c.say("", `"id" is ${show(d.id)}, but the file is ${file}.json`);
  if (!WHERE.includes(d.where)) c.say("", `"where" must be one of ${WHERE.join(", ")}`);

  const adds = c.array(d.adds, "", `"adds"`, 0);
  adds.forEach((a, i) => {
    if (!isStr(a)) return c.say("", `"adds" entry ${i + 1} must be a non-empty string`);
    if (ctx.added.has(a)) c.say("", `"adds" has "${a}", which "${ctx.added.get(a)}" already adds`);
    else if (adds.indexOf(a) < i) c.say("", `"adds" has "${a}" twice`);
  });
  if (kind === KINDS.project && adds.length) c.say("", `"adds" of a project must be []`);

  if (d.remember === undefined) {
    if (ctx.index > 0) c.say("", `"remember" is missing (only the first lesson has none)`);
  } else if (c.object(d.remember, ["from", "question", "answer"], "remember")) {
    if (ctx.index >= 0 && !ctx.earlier.has(d.remember.from)) c.say("remember", `"from" ${show(d.remember.from)} is not an earlier lesson`);
    c.text(d.remember.question, "remember", `"question"`);
    c.text(d.remember.answer, "remember", `"answer"`);
  }

  if (kind === KINDS.project) {
    c.text(d.brief, "", `"brief"`);
    for (const f of ["given", "extra"]) if (d[f] !== undefined) c.text(d[f], "", `"${f}"`);
    c.printed(d.expected, "", `"expected"`);
    const uses = c.array(d.uses, "", `"uses"`, 1);
    uses.forEach((u, i) => {
      if (uses.indexOf(u) < i) c.say("uses", `${show(u)} is there twice`);
      if (ctx.index < 0) return;
      if (!ctx.earlier.has(u)) c.say("uses", `${show(u)} is not an earlier lesson`);
      else if (ctx.earlier.get(u).project === true) c.say("uses", `${show(u)} is a project, not a lesson`);
    });
    c.array(d.plan, "", `"plan"`, 3, 6).forEach((p, i) => c.text(p, "", `plan step ${i + 1}`));
    c.array(d.hints, "", `"hints"`, 2, 5).forEach((h, i) => c.text(h, "", `hint ${i + 1}`));
    c.code(d.solution, "", `"solution"`);
    c.pairs(d.test, "test", ["do", "then"], 1, 3);
    return;
  }

  c.text(d.idea, "", `"idea"`);
  c.text(d.picture, "", `"picture"`);
  if (d.typing !== undefined) c.text(d.typing, "", `"typing"`);
  c.pairs(d.words, "words", ["word", "meaning"], 1, 5);
  if (kind === KINDS.setup) {
    if (d.where !== "computer") c.say("", `a lesson with "setup" must have "where": "computer"`);
    checkSetup(d.setup, c);
    const several = list(d.setup).some((s) => has(s, "file"));
    if (several && !isStr(d.folder)) c.say("", `a lesson with several files needs "folder", the name of its project`);
    if (several && !has(d.task, "files")) c.say("task", `needs "files", because the lesson has several files`);
    if (d.startsFrom !== undefined && !ctx.earlier.has(d.startsFrom)) c.say("", `"startsFrom" ${show(d.startsFrom)} is not an earlier lesson`);
  } else {
    c.code(d.program, "", `"program"`);
    c.printed(d.output, "", `"output"`);
    checkTrace(d, ctx.typesTaught, c, warn);
  }
  if (ctx.dsa && d.slow !== undefined) checkSlow(d.slow, c);
  if (ctx.dsa && kind === KINDS.normal) checkCost(d.cost, c);
  if (ctx.dsa && d.solve !== undefined && c.object(d.solve, ["slug", "text"], "solve")) {
    c.text(d.solve.text, "solve", `"text"`);
    if (!ctx.problemSlugs.has(d.solve.slug)) c.say("solve", `there is no problem ${show(d.solve.slug)}`);
  }
  if (ctx.dsa && d.when !== undefined) c.text(d.when, "", `"when"`);
  checkChange(d, c);
  checkMistakes(d, c);
  checkTask(d.task, c);
  checkQuiz(d, c, warn);
}

// course.json itself. Returns the lesson entries that have a usable id, in course order.
// kind.fields: what a stage may have, for a course with rules of its own (validate-linux.js).
export function checkList(course, lessons, slugs, problemSlugs, kind, c) {
  const dsa = kind === true;
  if (!isObj(course)) return c.say("", "the course must be an object"), [];
  c.known(course, ["title", "stages", "lessons"], "");
  c.text(course.title, "", `"title"`);

  const stages = c.array(course.stages, "", `"stages"`, 1);
  const numbers = new Set();
  const listed = new Map(); // concept slug -> where it is listed
  stages.forEach((s, i) => {
    const at = `stage ${i + 1}`;
    if (!c.object(s, kind?.fields ?? (dsa ? ["number", "title", "goal", "needs", "problems"] : ["number", "title", "goal", "pages", "later", "problems"]), at)) return;
    if (dsa && (!isInt(s.needs) || s.needs < 1)) c.say(at, `"needs" must be the number of a stage of Learn Go`);
    if (s.number !== i + 1) c.say(at, `"number" is ${show(s.number)}, it must be ${i + 1}`);
    numbers.add(s.number);
    c.text(s.title, at, `"title"`);
    c.text(s.goal, at, `"goal"`);
    for (const key of ["pages", "later"]) {
      if (s[key] === undefined) continue;
      c.array(s[key], at, `"${key}"`, 0).forEach((slug) => {
        if (!slugs.has(slug)) c.say(at, `"${key}": there is no concept page ${show(slug)}`);
        if (listed.has(slug)) c.say(at, `"${key}": ${show(slug)} is listed already (${listed.get(slug)})`);
        else listed.set(slug, `${at}, "${key}"`);
      });
    }
  });

  for (const slug of slugs) if (!listed.has(slug)) c.say("", `the concept page "${slug}" is in no stage, so nobody can find it: add it to "pages" or "later"`);

  // DSA problems that can be read after this stage
  const solved = new Map();
  stages.forEach((s, i) => {
    if (!isObj(s) || s.problems === undefined) return;
    const at = `stage ${i + 1}`;
    c.array(s.problems, at, `"problems"`, 1).forEach((slug) => {
      if (!problemSlugs.has(slug)) c.say(at, `"problems": there is no problem ${show(slug)}`);
      if (solved.has(slug)) c.say(at, `"problems": ${show(slug)} is listed already (stage ${solved.get(slug)})`);
      else solved.set(slug, i + 1);
    });
  });

  const entries = [];
  const ids = new Set();
  const projects = new Map(); // stage number -> id of its project
  let lastStage = 0;
  let unwritten = null;
  c.array(course.lessons, "", `"lessons"`, 1).forEach((l, i) => {
    const at = isStr(l?.id) ? `lesson ${i + 1} (${l.id})` : `lesson ${i + 1}`;
    if (!c.object(l, ["id", "stage", "title", "goal", "project"], at)) return;
    if (typeof l.id !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(l.id)) c.say(at, `"id" must be in kebab-case, such as "part-of-a-list"`);
    if (ids.has(l.id)) c.say(at, `the id "${l.id}" is used twice`);
    c.text(l.title, at, `"title"`);
    c.text(l.goal, at, `"goal"`);
    if (l.project !== undefined && l.project !== true) c.say(at, `"project" must be true or left out`);
    if (!numbers.has(l.stage)) c.say(at, `there is no stage ${show(l.stage)}`);
    else {
      if (l.stage < lastStage) c.say(at, `stage ${l.stage} comes after stage ${lastStage}: stages must not go backwards`);
      if (projects.has(l.stage)) {
        const first = projects.get(l.stage);
        c.say(at, l.project === true ? `stage ${l.stage} has a second project ("${first}" is one)` : `comes after the project "${first}": the project must be the last lesson of stage ${l.stage}`);
      }
      if (l.project === true) projects.set(l.stage, l.id);
      lastStage = Math.max(lastStage, l.stage);
    }
    if (!isStr(l.id) || ids.has(l.id)) return;
    ids.add(l.id);
    if (slugs.has(l.id)) c.say(at, `the id "${l.id}" is also a concept page`);
    entries.push(l);
    if (!Object.hasOwn(lessons, l.id)) unwritten ??= l.id;
    else if (unwritten !== null) c.say(at, `is written, but "${unwritten}" before it is not`);
  });
  return entries;
}

/** The extra file of a concept page, data/course/practice/<slug>.json: a task, three questions and the author's notes. */
export function checkPractice(p, id, slugs, say, warn = () => {}) {
  const c = makeChecks(say);
  if (!c.object(p, ["id", "task", "check", "authorNotes"], "")) return;
  if (p.id !== id) c.say("", `"id" ${show(p.id)} must be the file name, "${id}"`);
  if (!slugs.has(id)) c.say("", "there is no concept page with this name");
  checkTask(p.task, c);
  checkQuiz(p, c, warn);
  if (p.authorNotes !== undefined) c.array(p.authorNotes, "", '"authorNotes"', 1).forEach((n, i) => c.text(n, "", `author note ${i + 1}`));
}

export function checkCourse(course, lessons, options) {
  const errors = [];
  const warnings = [];
  const checksFor = (where) => makeChecks((message) => errors.push({ where, message }));
  // the checks look at the types first, so this should never be needed
  const guard = (where, run) => {
    try {
      run();
    } catch (e) {
      errors.push({ where, message: `could not be checked: ${e?.message}` });
    }
  };

  const files = isObj(lessons) ? lessons : {};
  if (!isObj(lessons)) errors.push({ where: COURSE_FILE, message: "the lessons must be an object from file name to content" });
  const setOf = (given) => new Set(given instanceof Set || Array.isArray(given) ? given : []);
  const slugs = setOf(options?.conceptSlugs);
  const problemSlugs = setOf(options?.problemSlugs);
  const dsa = options?.dsa === true; // Learn DSA: it starts after stage 3 of Learn Go, so types are known

  let entries = [];
  guard(COURSE_FILE, () => {
    entries = checkList(course, files, slugs, problemSlugs, dsa, checksFor(COURSE_FILE));
  });

  // the written lessons in course order, then the files that are not listed
  const listed = new Set(entries.map((l) => l.id));
  const order = [...entries.map((l) => l.id), ...Object.keys(files).filter((id) => !listed.has(id)).sort()];
  const earlier = new Map();
  const added = new Map();
  let typesTaught = dsa;
  order.forEach((id, i) => {
    const entry = i < entries.length ? entries[i] : null;
    if (Object.hasOwn(files, id)) {
      const where = `${id}.json`;
      const d = files[id];
      guard(where, () => {
        const c = checksFor(where);
        if (!entry) c.say("", "not listed in course.json");
        const adds = list(d?.adds);
        const teachesTypes = typesTaught || adds.some((a) => typeof a === "string" && a.startsWith("type:"));
        const isProject = entry ? entry.project === true : has(d, "brief");
        const ctx = { index: entry ? i : -1, isProject, earlier, added: entry ? added : new Map(), typesTaught: teachesTypes, dsa, problemSlugs };
        checkLesson(d, id, ctx, c, (message) => warnings.push({ where, message }));
        if (!entry) return;
        typesTaught = teachesTypes;
        for (const a of adds) if (isStr(a) && !added.has(a)) added.set(a, id);
      });
    }
    if (entry) earlier.set(id, entry);
  });

  return { errors, warnings };
}
