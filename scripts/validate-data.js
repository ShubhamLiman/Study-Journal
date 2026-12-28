// Validates data/problems/*.json, data/concepts/*.json and the course in data/course. Usage: npm run validate
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getTracer } from "../client/src/tracers/index.js";
import { checkConcept } from "./validate-concepts.js";
import { checkCourse, checkPractice } from "./validate-course.js";
import { checkLinux } from "./validate-linux.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(root, "data", "problems");
const conceptsDir = path.join(root, "data", "concepts");
const courseDir = path.join(root, "data", "course");
const learnDir = path.resolve(root, "..", "LEARN_DSA");
const LANGS = ["go", "rust", "python", "java"];
const isInt = (n) => Number.isInteger(n);
const isStr = (s) => typeof s === "string" && s.length > 0;
const isObj = (o) => o && typeof o === "object" && !Array.isArray(o);
const isScalar = (v) => v === null || ["number", "string", "boolean"].includes(typeof v);

// Key-order-independent deep equality; returns a description of the first difference, or null.
function firstDiff(a, b, where) {
  if (a === b) return null;
  if (Array.isArray(a) !== Array.isArray(b) || !a || !b || typeof a !== "object" || typeof b !== "object") {
    return `${where}: tracer ${JSON.stringify(a)} vs json ${JSON.stringify(b)}`;
  }
  if (Array.isArray(a) && a.length !== b.length) return `${where}: length ${a.length} (tracer) vs ${b.length} (json)`;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!(k in a)) return `${where}.${k}: missing in tracer output`;
    if (!(k in b)) return `${where}.${k}: missing in json`;
    const d = firstDiff(a[k], b[k], `${where}.${k}`);
    if (d) return d;
  }
  return null;
}

// [[letter, count], ...]: one lowercase letter each, in alphabetical order, counts of at least 1 ([] is fine)
function checkLetterCounts(list) {
  if (!Array.isArray(list)) return false;
  return list.every((e, i) => Array.isArray(e) && e.length === 2 && typeof e[0] === "string" && /^[a-z]$/.test(e[0]) && isInt(e[1]) && e[1] >= 1 && (i === 0 || list[i - 1][0] < e[0]));
}

// Runs the tracer of one approach on every trace that has an "input" and compares with the JSON.
function checkTracer(slug, p, err, warnings) {
  const tracer = getTracer(slug, p.id);
  if (!tracer) return warnings.push(`no tracer${p.id ? ` for approach "${p.id}"` : ""}: custom inputs unavailable`);
  for (const f of ["inputName", "placeholder", "hint"]) if (!isStr(tracer[f])) err(`tracer.${f} must be a non-empty string`);
  p.traces.forEach((t, ti) => {
    if (!isObj(t?.input)) return;
    const tn = `trace "${t.id ?? ti}"`;
    let out;
    try {
      out = tracer.run(t.input);
    } catch (e) {
      return err(`${tn}: tracer threw: ${e.message}`);
    }
    if (out.label !== t.label) return err(`${tn}: label differs: tracer ${JSON.stringify(out.label)} vs json ${JSON.stringify(t.label)}`);
    if (out.steps.length !== t.steps.length) return err(`${tn}: tracer made ${out.steps.length} steps, json has ${t.steps.length}`);
    for (let si = 0; si < t.steps.length; si++) {
      const d = firstDiff(out.steps[si], t.steps[si], `step ${si + 1}`);
      if (d) return err(`${tn}: tracer differs at ${d}`);
    }
  });
}

function check(p, file, errors, warnings) {
  const err = (m) => errors.push(m);
  for (const f of ["slug", "title", "pattern", "solvedOn", "learnerCodePath", "statement"]) {
    if (!isStr(p[f])) err(`"${f}" must be a non-empty string`);
  }
  if (p.slug !== path.basename(file, ".json")) err(`slug "${p.slug}" does not match file name`);
  if (!isInt(p.number)) err(`"number" must be an integer`);
  if (!["Easy", "Medium", "Hard"].includes(p.difficulty)) err(`"difficulty" must be Easy, Medium or Hard`);
  if (!Array.isArray(p.tags) || !p.tags.every(isStr)) err(`"tags" must be an array of strings`);
  if (!isObj(p.source) || !isStr(p.source.name) || !isStr(p.source.url)) err(`"source" needs name and url`);
  if (!Array.isArray(p.constraints) || !p.constraints.every(isStr)) err(`"constraints" must be an array of strings`);
  if (!Array.isArray(p.examples) || !p.examples.length) err(`"examples" must be a non-empty array`);
  else p.examples.forEach((e, i) => { if (!isStr(e?.input) || !isStr(e?.output)) err(`examples[${i}] needs input and output`); });
  if (!Array.isArray(p.testCases) || !p.testCases.length) err(`"testCases" must be a non-empty array`);
  else p.testCases.forEach((t, i) => { if (typeof t?.input !== "string" || typeof t?.expected !== "string") err(`testCases[${i}] needs input and expected strings`); });

  // help for a reader who solves it first: three hints, and a program with the empty function
  if (!Array.isArray(p.hints) || p.hints.length !== 3 || !p.hints.every(isStr)) err('"hints" must be three strings, from a nudge to almost the whole idea');
  if (!isStr(p.starter) || !p.starter.startsWith("package main\n") || !p.starter.includes("// Write your code here.") || !p.starter.includes("func main() {")) {
    err('"starter" must be a Go program with "// Write your code here." in the empty function and a main that prints the results');
  }

  if (p.approaches !== undefined) checkApproaches(p, err, warnings);
  else {
    const a = p.approach;
    if (!isObj(a)) err(`"approach" missing`);
    else {
      checkIdea(a, "approach", err);
      checkAlternatives(a.alternatives, "approach.alternatives", err);
    }
    checkRuns(p, err);
    checkTracer(p.slug, { traces: Array.isArray(p.traces) ? p.traces : [] }, err, warnings);
  }

  if (isStr(p.learnerCodePath) && !fs.existsSync(path.resolve(learnDir, p.learnerCodePath))) {
    warnings.push(`learnerCodePath "${p.learnerCodePath}" not found in ../LEARN_DSA`);
  }
}

// summary, steps, time and space of an approach
function checkIdea(a, name, err) {
  if (!isStr(a.summary) || !isStr(a.time) || !isStr(a.space)) err(`${name} needs summary, time, space`);
  if (!Array.isArray(a.steps) || !a.steps.every(isStr)) err(`${name}.steps must be an array of strings`);
}

function checkAlternatives(list, name, err) {
  if (!Array.isArray(list)) return err(`${name} must be an array`);
  list.forEach((x, i) => { if (!isStr(x?.name) || !isStr(x?.time) || !isStr(x?.space)) err(`${name}[${i}] needs name, time, space`); });
}

// A problem solved in two or more ways: "approaches" and "comparison" replace approach, solutions and traces.
function checkApproaches(p, err, warnings) {
  for (const f of ["approach", "solutions", "traces"]) if (p[f] !== undefined) err(`"${f}" is not used together with "approaches"`);
  if (!Array.isArray(p.approaches) || p.approaches.length < 2) return err(`"approaches" needs at least two approaches`);
  const ids = new Set();
  const inputs = (a) => JSON.stringify((Array.isArray(a?.traces) ? a.traces : []).map((t) => [t?.id, t?.title, t?.input]));
  let code = null;
  try { code = fs.readFileSync(path.resolve(learnDir, p.learnerCodePath), "utf8"); } catch { /* the missing file gets its own warning */ }
  p.approaches.forEach((a, i) => {
    const an = `approach "${a?.id ?? i}"`;
    const aerr = (m) => err(`${an}: ${m}`);
    if (!isObj(a)) return err(`approaches[${i}] must be an object`);
    if (!isStr(a.id) || !isStr(a.name)) aerr("needs id and name");
    if (ids.has(a.id)) aerr("duplicate id");
    ids.add(a.id);
    checkIdea(a, "it", aerr);
    checkRuns(a, aerr);
    // The page keeps the input when the learner switches, so every approach needs the same ones.
    if (inputs(a) !== inputs(p.approaches[0])) aerr("its traces must have the same ids, titles and inputs as those of the first approach");
    (Array.isArray(a.traces) ? a.traces : []).forEach((t) => { if (!isObj(t?.input)) aerr(`trace "${t?.id}" needs an input`); });
    checkTracer(p.slug, { id: a.id, traces: Array.isArray(a.traces) ? a.traces : [] }, aerr, warnings);
    if (!isStr(a.note)) aerr("needs a note for the comparison table");
    if (a.learnerCommit !== undefined && !/^[0-9a-f]{7,40}$/.test(a.learnerCommit)) aerr("learnerCommit must be a commit hash");
    if (a.date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(a.date)) aerr("date must be YYYY-MM-DD");
    if (!isStr(a.learnerFunc)) aerr("needs learnerFunc");
    else if (a.learnerCommit === undefined && code !== null && !code.includes(`func ${a.learnerFunc}(`)) warnings.push(`${an}: func ${a.learnerFunc} not found in ${p.learnerCodePath}`);
  });
  const c = p.comparison;
  if (!isObj(c)) return err(`"comparison" missing`);
  if (!isStr(c.summary)) err("comparison needs a summary");
  checkAlternatives(c.alternatives, "comparison.alternatives", err);
  const g = c.growth;
  if (!isObj(g) || !isStr(g.note) || !Array.isArray(g.sizes) || !g.sizes.length || !g.sizes.every(isStr) || !Array.isArray(g.rows)) return err("comparison.growth needs note, sizes and rows");
  if (g.rows.map((r) => r?.approach).join() !== p.approaches.map((a) => a?.id).join()) err("comparison.growth.rows needs one row per approach, in the same order");
  g.rows.forEach((r, i) => {
    if (!isStr(r?.unit) || !Array.isArray(r?.counts) || r.counts.length !== g.sizes.length || !r.counts.every(isStr)) err(`comparison.growth.rows[${i}] needs a unit and one count per size`);
  });
}

// solutions in four languages, and the traces that run them (of a problem, or of one approach).
// A language can be left out when noSolution says why (the approach does not work there as it is).
function checkRuns(p, err) {
  const lineCount = {};
  const skipped = (l) => isObj(p.noSolution) && isStr(p.noSolution[l]);
  if (p.noSolution !== undefined && (!isObj(p.noSolution) || !Object.entries(p.noSolution).every(([l, t]) => LANGS.includes(l) && isStr(t)))) err(`noSolution must map languages to a reason`);
  const langs = LANGS.filter((l) => !skipped(l));
  if (!isObj(p.solutions)) err(`"solutions" missing`);
  else for (const l of LANGS) {
    if (skipped(l)) { if (p.solutions[l] !== undefined) err(`solutions.${l} is there, but noSolution says there is none`); }
    else if (!isStr(p.solutions[l])) err(`solutions.${l} must be a non-empty string`);
    else lineCount[l] = p.solutions[l].split("\n").length;
  }

  if (!Array.isArray(p.traces) || !p.traces.length) return err(`needs at least one trace`);
  p.traces.forEach((t, ti) => {
    const tn = `trace "${t?.id ?? ti}"`;
    if (!isStr(t?.id) || !isStr(t?.label)) err(`${tn}: needs id and label`);
    if (t?.title !== undefined && !isStr(t.title)) err(`${tn}: title must be a non-empty string`);
    if (!Array.isArray(t?.steps) || !t.steps.length) return err(`${tn}: needs at least one step`);
    t.steps.forEach((s, si) => {
      const sn = `${tn} step ${si + 1}`;
      if (!isObj(s.lines)) err(`${sn}: "lines" missing`);
      else for (const l of LANGS) {
        if (!langs.includes(l)) { if (s.lines[l] !== undefined) err(`${sn}: lines.${l} given, but there is no ${l} solution`); continue; }
        const n = s.lines[l];
        if (!isInt(n) || n < 1 || (lineCount[l] && n > lineCount[l])) err(`${sn}: lines.${l}=${n} not in 1..${lineCount[l]}`);
      }
      if (!isStr(s.explain)) err(`${sn}: "explain" missing`);
      if (s.vars !== undefined && (!isObj(s.vars) || !Object.values(s.vars).every(isScalar))) err(`${sn}: "vars" must map names to scalars`);
      if (s.check !== undefined && (!isStr(s.check?.expr) || typeof s.check?.value !== "boolean")) err(`${sn}: "check" needs expr and boolean value`);
      if (!Array.isArray(s.structures)) return err(`${sn}: "structures" must be an array`);
      s.structures.forEach((d, di) => {
        const dn = `${sn} structure ${di + 1}`;
        if (!isStr(d?.name)) err(`${dn}: needs name`);
        const hl = d?.highlight ?? [];
        if (!Array.isArray(hl)) return err(`${dn}: highlight must be an array`);
        switch (d?.kind) {
          case "array":
          case "stack":
            if (!Array.isArray(d.values)) return err(`${dn}: ${d.kind} needs values array`);
            hl.forEach((i) => { if (!isInt(i) || i < 0 || i >= d.values.length) err(`${dn}: highlight index ${i} out of range`); });
            if (d.kind === "stack" && d.plain !== undefined && d.plain !== true) err(`${dn}: plain must be true when present`);
            if (d.kind === "stack" && !d.values.every(isScalar)) err(`${dn}: stack values must be numbers, strings or booleans`);
            if (d.kind === "stack" && d.size !== undefined && (!isInt(d.size) || d.size < Math.max(1, d.values.length))) err(`${dn}: size must be a whole number, at least 1 and not smaller than the stack`);
            if (d.kind === "array" && d.pointers !== undefined) {
              if (!isObj(d.pointers)) err(`${dn}: pointers must be an object`);
              else for (const [k, i] of Object.entries(d.pointers)) if (!isInt(i) || i < 0 || i >= d.values.length) err(`${dn}: pointer "${k}"=${i} out of range`);
            }
            break;
          case "list": {
            if (d.layout !== undefined) {
              if (d.layout !== "rows" && d.layout !== "cycle") return err(`${dn}: layout must be "rows" or "cycle" when present`);
              if (d.layout === "rows") { checkRowsList(d, dn, err, hl); break; }
            }
            // nodes keep their place; next may only point to a neighbour, so every arrow can be drawn.
            // With layout "cycle", every node points to the one after it, and the last one to any node or to nil.
            if (!Array.isArray(d.nodes) || !d.nodes.every((n) => isObj(n) && isInt(n.id) && isScalar(n.val) && n.val !== null && (n.next === null || isInt(n.next)))) return err(`${dn}: list needs nodes [{ id, val, next }]`);
            const pos = new Map(d.nodes.map((n, i) => [n.id, i]));
            if (pos.size !== d.nodes.length) err(`${dn}: node ids must be different`);
            if (d.layout === "cycle") d.nodes.forEach((n, i) => {
              const after = d.nodes[i + 1];
              if (after ? n.next !== after.id : n.next !== null && !pos.has(n.next)) err(`${dn}: in a "cycle" list node ${n.id} must point to ${after ? `the next node, ${after.id}` : "a node of the list or to nil"}, not to ${n.next}`);
            });
            else d.nodes.forEach((n, i) => { if (n.next !== null && Math.abs((pos.get(n.next) ?? -9) - i) !== 1) err(`${dn}: node ${n.id} points to ${n.next}, which is not its neighbour`); });
            hl.forEach((id) => { if (!pos.has(id)) err(`${dn}: highlight ${id} is not a node`); });
            if (!isObj(d.pointers)) err(`${dn}: pointers must be an object`);
            else for (const [k, id] of Object.entries(d.pointers)) if (id !== null && !pos.has(id)) err(`${dn}: pointer "${k}" points to ${id}, which is not a node`);
            break;
          }
          case "tree":
            checkTree(d, dn, err, hl);
            break;
          case "range": {
            const n = Array.isArray(d.values) ? d.values.length : 0;
            if (!n) return err(`${dn}: range needs a non-empty values array`);
            if (d.target !== undefined && !isScalar(d.target)) err(`${dn}: target must be a number, string or boolean`);
            const inside = (i) => isInt(i) && i >= 0 && i < n;
            hl.forEach((i) => { if (!inside(i)) err(`${dn}: highlight index ${i} out of range`); });
            if (!isObj(d.pointers)) err(`${dn}: pointers must be an object`);
            else for (const [k, i] of Object.entries(d.pointers)) if (!inside(i)) err(`${dn}: pointer "${k}"=${i} out of range`);
            // an end may stand one place outside the list
            if (!isObj(d.ends) || Object.keys(d.ends).length > 2) err(`${dn}: ends must be an object with at most two names`);
            else for (const [k, i] of Object.entries(d.ends)) if (!isInt(i) || i < -1 || i > n) err(`${dn}: end "${k}"=${i} must be -1 to ${n}`);
            if (!Array.isArray(d.rounds) || !d.rounds.every((r) => Array.isArray(r) && r.length === 2 && r.every(inside) && r[0] <= r[1])) err(`${dn}: rounds must be a list of [first, last] indices`);
            else d.rounds.forEach((r, ri) => { if (ri && (r[0] < d.rounds[ri - 1][0] || r[1] > d.rounds[ri - 1][1])) err(`${dn}: round ${ri + 1} is not inside the round before`); });
            if (!isInt(d.size) || d.size < Math.max(1, d.rounds?.length ?? 0)) err(`${dn}: size must be a whole number, at least 1 and not smaller than the number of rounds`);
            break;
          }
          case "bars": {
            if (!Array.isArray(d.values) || !d.values.length || !d.values.every((v) => Number.isFinite(v) && v >= 0)) return err(`${dn}: bars needs a non-empty values array of numbers that are 0 or more`);
            const inside = (i) => isInt(i) && i >= 0 && i < d.values.length;
            hl.forEach((i) => { if (!inside(i)) err(`${dn}: highlight index ${i} out of range`); });
            if (!isObj(d.pointers)) err(`${dn}: pointers must be an object`);
            else for (const [k, i] of Object.entries(d.pointers)) if (!inside(i)) err(`${dn}: pointer "${k}"=${i} out of range`);
            if (d.compare !== undefined && !(Array.isArray(d.compare) && d.compare.length === 2 && d.compare.every(inside) && d.compare[0] < d.compare[1])) err(`${dn}: compare needs two indices [a, b] with a < b`);
            if (d.labels !== undefined && (!isObj(d.labels) || !isStr(d.labels.value) || !isStr(d.labels.index) || ![undefined, false].includes(d.labels.count))) err(`${dn}: labels needs value and index (and count may only be false)`);
            break;
          }
          case "string":
            if (typeof d.value !== "string") return err(`${dn}: string needs a "value" string`);
            hl.forEach((i) => { if (!isInt(i) || i < 0 || i >= d.value.length) err(`${dn}: highlight index ${i} out of range`); });
            if (d.pointers !== undefined) {
              if (!isObj(d.pointers)) err(`${dn}: pointers must be an object`);
              else for (const [k, i] of Object.entries(d.pointers)) if (!isInt(i) || i < 0 || i >= d.value.length) err(`${dn}: pointer "${k}"=${i} out of range`);
            }
            break;
          case "set":
            if (!Array.isArray(d.values)) return err(`${dn}: set needs values array`);
            hl.forEach((v) => { if (!d.values.includes(v)) err(`${dn}: highlight ${JSON.stringify(v)} is not in the set`); });
            break;
          case "map":
            if (!Array.isArray(d.entries) || !d.entries.every((e) => Array.isArray(e) && e.length === 2)) return err(`${dn}: map needs entries [[key, value], ...]`);
            hl.forEach((k) => { if (!d.entries.some((e) => e[0] === k)) err(`${dn}: highlight key ${JSON.stringify(k)} not in map`); });
            break;
          case "words":
            if (!Array.isArray(d.values) || !d.values.length || !d.values.every((v) => typeof v === "string")) return err(`${dn}: words needs a non-empty values array of strings`);
            hl.forEach((i) => { if (!isInt(i) || i < 0 || i >= d.values.length) err(`${dn}: highlight index ${i} out of range`); });
            if (!isInt(d.done) || d.done < 0 || d.done > d.values.length) err(`${dn}: done must be an integer from 0 to ${d.values.length}`);
            break;
          case "counts":
            if (!checkLetterCounts(d.entries)) return err(`${dn}: counts needs entries [[letter, count], ...], sorted by letter, each count at least 1`);
            hl.forEach((k) => { if (!d.entries.some((e) => e[0] === k)) err(`${dn}: highlight letter ${JSON.stringify(k)} not in counts`); });
            break;
          case "groups":
            if (!Array.isArray(d.entries) || !d.entries.every((e) => isObj(e) && Array.isArray(e.words) && e.words.length > 0 && e.words.every((w) => typeof w === "string"))) {
              return err(`${dn}: groups needs entries [{ key?, words }, ...] with non-empty arrays of strings as words`);
            }
            if (d.entries.some((e) => "key" in e) && !d.entries.every((e) => "key" in e)) err(`${dn}: key must be in all entries or in none`);
            d.entries.forEach((e, ei) => { if ("key" in e && !checkLetterCounts(e.key)) err(`${dn}: entries[${ei}].key needs [[letter, count], ...], sorted by letter, each count at least 1`); });
            hl.forEach((i) => { if (!isInt(i) || i < 0 || i >= d.entries.length) err(`${dn}: highlight index ${i} out of range`); });
            break;
          default:
            err(`${dn}: unsupported kind "${d?.kind}"`);
        }
      });
    });
    checkRowsRun(t.steps, tn, err);
  });

}

// A binary tree: the first node is the root, every other node is the child of exactly one node, at most 4 levels.
function checkTree(d, dn, err, hl) {
  const isId = (n) => n === null || isInt(n);
  if (!Array.isArray(d.nodes) || !d.nodes.every((n) => isObj(n) && isInt(n.id) && isScalar(n.val) && n.val !== null && isId(n.left) && isId(n.right))) return err(`${dn}: tree needs nodes [{ id, val, left, right }]`);
  const byId = new Map(d.nodes.map((n) => [n.id, n]));
  if (byId.size !== d.nodes.length) return err(`${dn}: node ids must be different`);
  const level = new Map();
  const visit = (id, l) => {
    if (id === null) return;
    if (!byId.has(id)) return err(`${dn}: child ${id} is not a node`);
    if (level.has(id)) return err(`${dn}: node ${id} is reached twice`);
    level.set(id, l);
    visit(byId.get(id).left, l + 1);
    visit(byId.get(id).right, l + 1);
  };
  if (d.nodes.length) visit(d.nodes[0].id, 1);
  if (level.size !== d.nodes.length) err(`${dn}: every node must hang below the first one, the root`);
  if (Math.max(0, ...level.values()) > 4) err(`${dn}: a tree may have at most 4 levels`);
  hl.forEach((id) => { if (!byId.has(id)) err(`${dn}: highlight ${id} is not a node`); });
  if (!Array.isArray(d.open) || !d.open.every((id) => byId.has(id))) err(`${dn}: open must be a list of node ids`);
  if (!Array.isArray(d.results) || !d.results.every((r) => Array.isArray(r) && r.length === 2 && byId.has(r[0]) && isScalar(r[1]))) err(`${dn}: results must be a list of [node id, value]`);
  if (d.legend !== undefined && !isStr(d.legend)) err(`${dn}: legend must be a line of text`);
  if (d.nil !== undefined) {
    if (!isObj(d.nil) || !["left", "right"].includes(d.nil.side)) err(`${dn}: nil needs parent and side ("left" or "right")`);
    else if (d.nil.parent === null ? d.nodes.length > 0 : byId.get(d.nil.parent)?.[d.nil.side] !== null) err(`${dn}: nil must be a missing child, or the root of an empty tree (parent null)`);
  }
}

// A list with layout "rows": each node has a fixed row (0 top, 1 middle, 2 bottom) and col, and next may be any node.
function checkRowsList(d, dn, err, hl) {
  if (!isInt(d.cols) || d.cols < 1 || d.cols > 8) return err(`${dn}: cols must be a whole number from 1 to 8`);
  if (!Array.isArray(d.nodes) || !d.nodes.every((n) => isObj(n) && isInt(n.id) && isScalar(n.val) && n.val !== null && (n.next === null || isInt(n.next)) && [0, 1, 2].includes(n.row) && isInt(n.col) && n.col >= 0 && n.col < d.cols)) {
    return err(`${dn}: a "rows" list needs nodes [{ id, val, next, row (0 to 2), col (0 to ${d.cols - 1}) }]`);
  }
  const ids = new Set(d.nodes.map((n) => n.id));
  if (ids.size !== d.nodes.length) err(`${dn}: node ids must be different`);
  if (new Set(d.nodes.map((n) => `${n.row},${n.col}`)).size !== d.nodes.length) err(`${dn}: two nodes share the same row and col`);
  d.nodes.forEach((n) => {
    if (n.next === n.id) err(`${dn}: node ${n.id} points to itself`);
    else if (n.next !== null && !ids.has(n.next)) err(`${dn}: node ${n.id} points to ${n.next}, which is not a node`);
  });
  hl.forEach((id) => { if (!ids.has(id)) err(`${dn}: highlight ${id} is not a node`); });
  if (!isObj(d.pointers)) err(`${dn}: pointers must be an object`);
  else for (const [k, id] of Object.entries(d.pointers)) if (id !== null && !ids.has(id)) err(`${dn}: pointer "${k}" points to ${id}, which is not a node`);
}

// Within one trace, a "rows" list never moves: the same id keeps its row, col and value, and cols stays the same.
function checkRowsRun(steps, tn, err) {
  const seen = new Map(); // structure name -> { cols, nodes: Map id -> "row,col,val" }
  steps.forEach((s, si) => {
    if (!Array.isArray(s?.structures)) return;
    s.structures.forEach((d) => {
      if (d?.kind !== "list" || d.layout !== "rows" || !Array.isArray(d.nodes)) return;
      const first = seen.get(d.name) ?? { cols: d.cols, nodes: new Map() };
      seen.set(d.name, first);
      const where = `${tn} step ${si + 1} "${d.name}"`;
      if (d.cols !== first.cols) err(`${where}: cols is ${d.cols}, but it was ${first.cols} in an earlier step`);
      d.nodes.forEach((n) => {
        if (!isObj(n)) return;
        const here = JSON.stringify([n.row, n.col, n.val]);
        const before = first.nodes.get(n.id);
        if (before === undefined) first.nodes.set(n.id, here);
        else if (before !== here) err(`${where}: node ${n.id} moved or changed value (row, col, val was ${before}, now ${here})`);
      });
    });
  });
}

// One ok or FAIL line for a file, with its errors and warnings under it.
function report(file, errors, warnings) {
  console.log(`${errors.length ? "FAIL" : "ok  "} ${file}  (${errors.length} errors, ${warnings.length} warnings)`);
  errors.forEach((m) => console.log(`   error: ${m}`));
  warnings.forEach((m) => console.log(`   warn:  ${m}`));
}

// Runs one checker over every JSON file of a folder; returns the file and error counts.
function checkFolder(folder, checker) {
  const files = fs.existsSync(folder) ? fs.readdirSync(folder).filter((f) => f.endsWith(".json")).sort() : [];
  let totalErrors = 0;
  for (const file of files) {
    const errors = [];
    const warnings = [];
    try {
      const p = JSON.parse(fs.readFileSync(path.join(folder, file), "utf8"));
      if (!isObj(p)) errors.push("top level must be an object");
      else checker(p, file, errors, warnings);
    } catch (e) {
      errors.push(`cannot parse: ${e.message}`);
    }
    report(file, errors, warnings);
    totalErrors += errors.length;
  }
  return { count: files.length, totalErrors };
}

console.log("Problems");
const problems = checkFolder(dir, check);
console.log("\nConcepts");
const seenNumbers = new Map();
const concepts = checkFolder(conceptsDir, (c, file, errors, warnings) => checkConcept(c, file, errors, warnings, seenNumbers));
// The course is checked as a whole (lessons refer to each other), then reported file by file.
function checkCourseFolder(courseDir, options = {}) {
  const lessonsDir = path.join(courseDir, "lessons");
  const names = fs.existsSync(lessonsDir) ? fs.readdirSync(lessonsDir).filter((f) => f.endsWith(".json")).sort() : [];
  const broken = new Map(); // file -> why it cannot be read
  const read = (file, full) => {
    try {
      return JSON.parse(fs.readFileSync(full, "utf8"));
    } catch (e) {
      broken.set(file, `cannot parse: ${e.message}`);
      return null;
    }
  };
  const course = read("course.json", path.join(courseDir, "course.json"));
  const lessons = Object.fromEntries(names.map((f) => [f.slice(0, -5), read(f, path.join(lessonsDir, f))]));
  const slugsIn = (folder) => (fs.existsSync(folder) ? fs.readdirSync(folder).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)) : []);
  // without course.json the lessons have no order, so there is nothing to check them against
  const found = broken.has("course.json") ? { errors: [], warnings: [] } : options.linux ? checkLinux(course, lessons) : checkCourse(course, lessons, { conceptSlugs: options.dsa ? [] : slugsIn(conceptsDir), problemSlugs: slugsIn(dir), ...options });
  const files = ["course.json", ...names];
  let totalErrors = 0;
  for (const file of files) {
    const of = (all) => all.filter((e) => e.where === file).map((e) => e.message);
    const errors = broken.has(file) ? [broken.get(file)] : of(found.errors);
    const warnings = broken.has(file) ? [] : of(found.warnings);
    report(file, errors, warnings);
    totalErrors += errors.length;
  }
  if (options.dsa || options.linux) return { count: files.length, totalErrors };
  // the task, quiz and author's notes of each concept page
  const practiceDir = path.join(courseDir, "practice");
  const slugs = new Set(slugsIn(conceptsDir));
  for (const id of slugsIn(practiceDir).sort()) {
    const file = `practice/${id}.json`;
    const errors = [], warnings = [];
    const p = read(file, path.join(practiceDir, `${id}.json`));
    if (broken.has(file)) errors.push(broken.get(file));
    else checkPractice(p, id, slugs, (at, m) => errors.push(m === undefined ? at : `${at}: ${m}`), (m) => warnings.push(m));
    report(file, errors, warnings);
    files.push(file);
    totalErrors += errors.length;
  }
  const missing = [...slugs].filter((s) => !files.includes(`practice/${s}.json`));
  if (missing.length) console.log(`warning: no task and quiz yet for ${missing.join(", ")}`);
  return { count: files.length, totalErrors };
}

console.log("\nCourse");
const course = checkCourseFolder(courseDir);
console.log("\nLearn DSA");
const dsa = checkCourseFolder(path.join(root, "data", "dsa"), { dsa: true });
console.log("\nLearn Linux");
const linux = checkCourseFolder(path.join(root, "data", "linux"), { linux: true });
const totalErrors = problems.totalErrors + concepts.totalErrors + course.totalErrors + dsa.totalErrors + linux.totalErrors;
console.log(`\n${problems.count + concepts.count + course.count + dsa.count + linux.count} file(s) checked (${problems.count} problems, ${concepts.count} concepts, ${course.count + dsa.count + linux.count} course files), ${totalErrors} error(s).`);
process.exit(totalErrors ? 1 : 0);
