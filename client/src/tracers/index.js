// Tracers turn a custom input into visualizer steps, so the learner can watch any input run.
// Pure JavaScript (no browser APIs): the validator imports these files in Node too.
//
// A tracer is an object:
// {
//   inputName:   "nums",                       // shown before the input box, e.g. "nums ="
//   placeholder: "[1, 2, 3, 1]",               // example shown in the empty input box
//   hint:        "Up to 20 integers, e.g. [5, 3, 5]",
//   parse(text)  -> { ok: true, args } | { ok: false, error: "friendly message" }
//   run(args)    -> { label: "nums = [5, 3, 5]  →  true", steps: [ ...steps ] }
// }
// Steps use exactly the same shape as the "steps" of a trace in data/problems/<slug>.json:
// { lines: { go, rust, python, java }, explain, vars, check?, structures, returned }.
// For every preset trace that has an "input" object, run(input) must reproduce that trace's
// label and steps exactly; scripts/validate-data.js checks this.

import { containsDuplicateTracer } from "./contains-duplicate.js";
import { validAnagramTracer } from "./valid-anagram.js";

// Register each new problem's tracer here, keyed by its slug.
const TRACERS = {
  "contains-duplicate": containsDuplicateTracer,
  "valid-anagram": validAnagramTracer,
};

/** Returns the tracer for a problem slug, or null if the problem has none yet. */
export function getTracer(slug) {
  return TRACERS[slug] ?? null;
}
