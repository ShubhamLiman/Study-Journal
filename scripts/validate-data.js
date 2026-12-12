// Validates data/problems/*.json and data/concepts/*.json. Usage: npm run validate
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getTracer } from "../client/src/tracers/index.js";
import { checkConcept } from "./validate-concepts.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(root, "data", "problems");
const conceptsDir = path.join(root, "data", "concepts");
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

// Runs the problem's tracer on every trace that has an "input" and compares with the JSON.
function checkTracer(p, err, warnings) {
  const tracer = getTracer(p.slug);
  if (!tracer) return warnings.push("no tracer: custom inputs unavailable");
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

  const a = p.approach;
  if (!isObj(a)) err(`"approach" missing`);
  else {
    if (!isStr(a.summary) || !isStr(a.time) || !isStr(a.space)) err(`approach needs summary, time, space`);
    if (!Array.isArray(a.steps) || !a.steps.every(isStr)) err(`approach.steps must be an array of strings`);
    if (!Array.isArray(a.alternatives)) err(`approach.alternatives must be an array`);
    else a.alternatives.forEach((x, i) => { if (!isStr(x?.name) || !isStr(x?.time) || !isStr(x?.space)) err(`approach.alternatives[${i}] needs name, time, space`); });
  }

  const lineCount = {};
  if (!isObj(p.solutions)) err(`"solutions" missing`);
  else for (const l of LANGS) {
    if (!isStr(p.solutions[l])) err(`solutions.${l} must be a non-empty string`);
    else lineCount[l] = p.solutions[l].split("\n").length;
  }

  if (!Array.isArray(p.traces) || !p.traces.length) return err(`needs at least one trace`);
  p.traces.forEach((t, ti) => {
    const tn = `trace "${t?.id ?? ti}"`;
    if (!isStr(t?.id) || !isStr(t?.label)) err(`${tn}: needs id and label`);
    if (!Array.isArray(t?.steps) || !t.steps.length) return err(`${tn}: needs at least one step`);
    t.steps.forEach((s, si) => {
      const sn = `${tn} step ${si + 1}`;
      if (!isObj(s.lines)) err(`${sn}: "lines" missing`);
      else for (const l of LANGS) {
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
            if (d.kind === "array" && d.pointers !== undefined) {
              if (!isObj(d.pointers)) err(`${dn}: pointers must be an object`);
              else for (const [k, i] of Object.entries(d.pointers)) if (!isInt(i) || i < 0 || i >= d.values.length) err(`${dn}: pointer "${k}"=${i} out of range`);
            }
            break;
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
          default:
            err(`${dn}: unsupported kind "${d?.kind}"`);
        }
      });
    });
  });

  checkTracer(p, err, warnings);

  if (isStr(p.learnerCodePath) && !fs.existsSync(path.resolve(learnDir, p.learnerCodePath))) {
    warnings.push(`learnerCodePath "${p.learnerCodePath}" not found in ../LEARN_DSA`);
  }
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
    console.log(`${errors.length ? "FAIL" : "ok  "} ${file}  (${errors.length} errors, ${warnings.length} warnings)`);
    errors.forEach((m) => console.log(`   error: ${m}`));
    warnings.forEach((m) => console.log(`   warn:  ${m}`));
    totalErrors += errors.length;
  }
  return { count: files.length, totalErrors };
}

console.log("Problems");
const problems = checkFolder(dir, check);
console.log("\nConcepts");
const seenNumbers = new Map();
const concepts = checkFolder(conceptsDir, (c, file, errors, warnings) => checkConcept(c, file, errors, warnings, seenNumbers));
const totalErrors = problems.totalErrors + concepts.totalErrors;
console.log(`\n${problems.count + concepts.count} file(s) checked (${problems.count} problems, ${concepts.count} concepts), ${totalErrors} error(s).`);
process.exit(totalErrors ? 1 : 0);
