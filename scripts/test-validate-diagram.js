// Breaks a correct diagram one rule at a time and checks the right error appears.
// Usage: node scripts/test-validate-diagram.js
import { checkDiagram } from "./validate-diagram.js";

const block = (from, to, text, tone) => (tone ? { from, to, text, tone } : { from, to, text });
const original = {
  title: "Same code, two possible orders",
  caption: "Time runs from left to right. In the second picture `inc B` reads before `inc A` has written.",
  panels: [
    {
      title: "One after the other", tone: "good", columns: 6, result: "count is 2: correct",
      rows: [
        { label: "inc A", blocks: [block(1, 1, "read 0"), block(2, 2, "add 1"), block(3, 3, "write 1")] },
        { label: "inc B", blocks: [block(4, 4, "read 1"), block(5, 5, "add 1"), block(6, 6, "write 2")] },
        { label: "count", kind: "value", blocks: [block(1, 2, "0"), block(3, 5, "1"), block(6, 6, "2")] },
      ],
    },
    {
      title: "At the same time", tone: "bad", columns: 6, result: "count is 1: one update is lost",
      rows: [
        { label: "inc A", blocks: [block(1, 1, "read 0"), block(3, 3, "add 1"), block(4, 4, "write 1")] },
        { label: "inc B", blocks: [block(2, 2, "read 0", "bad"), block(5, 5, "add 1"), block(6, 6, "write 1", "bad")] },
        { label: "count", kind: "value", blocks: [block(1, 3, "0"), block(4, 5, "1"), block(6, 6, "1", "bad")] },
      ],
    },
  ],
};

function run(d) {
  const errors = [];
  checkDiagram(d, (m) => errors.push(m));
  return errors;
}

const row = (d, p, r) => d.panels[p].rows[r];
const blk = (d, p, r, b) => d.panels[p].rows[r].blocks[b];

// [name, change, text the error must contain]
const cases = [
  ["title missing", (d) => { delete d.title; }, `"title" must be a non-empty string`],
  ["caption empty", (d) => { d.caption = ""; }, `"caption" must be a non-empty string`],
  ["no panels", (d) => { d.panels = []; }, "1 or 2 panels"],
  ["three panels", (d) => { d.panels.push(d.panels[0]); }, "1 or 2 panels"],
  ["panels is a string", (d) => { d.panels = "x"; }, "1 or 2 panels"],
  ["panel tone unknown", (d) => { d.panels[0].tone = "ok"; }, "diagram panel 1: tone must be good or bad"],
  ["panel title missing", (d) => { delete d.panels[1].title; }, "diagram panel 2:"],
  ["columns 1", (d) => { d.panels[0].columns = 1; }, "columns must be an integer from 2 to 12"],
  ["columns 13", (d) => { d.panels[0].columns = 13; }, "columns must be an integer from 2 to 12"],
  ["columns not an integer", (d) => { d.panels[0].columns = 6.5; }, "columns must be an integer from 2 to 12"],
  ["result empty", (d) => { d.panels[0].result = ""; }, `"result" must be a non-empty string`],
  ["result too long", (d) => { d.panels[0].result = "x".repeat(61); }, "result is longer than 60"],
  ["no rows", (d) => { d.panels[0].rows = []; }, "1 to 5 rows"],
  ["six rows", (d) => { d.panels[0].rows = Array.from({ length: 6 }, (_, i) => ({ label: `r${i}`, blocks: [block(1, 1, "x")] })); }, "1 to 5 rows"],
  ["duplicate row label", (d) => { row(d, 1, 1).label = "inc A"; }, `duplicate row label "inc A"`],
  ["row label missing", (d) => { delete row(d, 0, 0).label; }, `"label" must be a non-empty string`],
  ["row kind unknown", (d) => { row(d, 0, 0).kind = "lane"; }, "kind must be goroutine or value"],
  ["row without blocks", (d) => { row(d, 0, 0).blocks = []; }, "needs at least one block"],
  ["block from below 1", (d) => { blk(d, 0, 0, 0).from = 0; }, "diagram panel 1, row \"inc A\", block 1: from and to"],
  ["block to beyond columns", (d) => { blk(d, 0, 0, 2).to = 7; }, "<= 6"],
  ["block from after to", (d) => { Object.assign(blk(d, 0, 0, 1), { from: 3, to: 2 }); }, "from and to must be integers"],
  ["block from is a string", (d) => { blk(d, 0, 0, 0).from = "1"; }, "from and to must be integers"],
  ["blocks out of order", (d) => { const b = row(d, 0, 0).blocks; [b[0], b[1]] = [b[1], b[0]]; }, "in order and not overlap"],
  ["blocks overlap", (d) => { blk(d, 0, 0, 1).from = 1; }, "in order and not overlap"],
  ["text empty", (d) => { blk(d, 0, 0, 0).text = ""; }, `"text" must be a non-empty string`],
  ["text too long", (d) => { blk(d, 0, 0, 0).text = "x".repeat(23); }, "longer than 22"],
  ["block tone unknown", (d) => { blk(d, 0, 0, 0).tone = "red"; }, "tone must be one of hold, pass, wait, bad"],
  ["hold in a value row", (d) => { blk(d, 0, 2, 0).tone = "hold"; }, `a value row cannot have tone "hold"`],
  ["pass in a value row", (d) => { blk(d, 0, 2, 1).tone = "pass"; }, `a value row cannot have tone "pass"`],
  ["wait in a value row", (d) => { blk(d, 0, 2, 1).tone = "wait"; }, `a value row cannot have tone "wait"`],
  ["value row has a gap", (d) => { blk(d, 0, 2, 1).from = 4; }, "no gap"],
  ["value row stops early", (d) => { blk(d, 0, 2, 2).to = 6; row(d, 0, 2).blocks.pop(); }, "must reach the last column 6"],
  ["goroutine row with a null block", (d) => { row(d, 0, 0).blocks[1] = null; }, "block 2: must be an object"],

  ["diagram is null", () => null, `"diagram" must be an object`],
  ["diagram is a string", () => "diagram", `"diagram" must be an object`],
  ["panel is null", (d) => { d.panels[0] = null; }, "diagram panel 1: must be an object"],
  ["rows is null", (d) => { d.panels[0].rows = null; }, "1 to 5 rows"],
  ["row is a string", (d) => { d.panels[0].rows[0] = "inc A"; }, `row 1: must be an object`],
  ["blocks is a string", (d) => { row(d, 0, 0).blocks = "x"; }, "needs at least one block"],
];

let failed = 0;
const report = (ok, name, extra = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "pass" : "FAIL"} ${name}${extra}`);
};

const clean = run(structuredClone(original));
report(clean.length === 0, "correct example passes", clean.length ? `: ${clean.join("; ")}` : "");

for (const [name, change, expected] of cases) {
  let copy = structuredClone(original);
  let errors;
  try {
    const replaced = change(copy);
    if (replaced !== undefined) copy = replaced;
    errors = run(copy);
  } catch (e) {
    report(false, name, `: validator threw: ${e.message}`);
    continue;
  }
  const hit = errors.some((m) => m.includes(expected));
  report(hit, name, hit ? "" : `: wanted "${expected}", got ${errors.length ? errors.slice(0, 3).join(" | ") : "no errors"}`);
}

console.log(`\n${cases.length + 1 - failed} of ${cases.length + 1} passed.`);
process.exit(failed ? 1 : 0);
