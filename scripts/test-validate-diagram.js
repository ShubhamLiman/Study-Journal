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
  ["no panels", (d) => { d.panels = []; }, "1 to 3 panels"],
  ["three panels are fine", (d) => { d.panels.push(structuredClone(d.panels[0])); }, null],
  ["four panels", (d) => { d.panels.push(d.panels[0], d.panels[0]); }, "1 to 3 panels"],
  ["panels is a string", (d) => { d.panels = "x"; }, "1 to 3 panels"],
  ["panel kind timeline is the default", (d) => { d.panels[0].kind = "timeline"; }, null],
  ["panel kind unknown", (d) => { d.panels[0].kind = "pie"; }, "kind must be one of timeline, graph, tree"],
  ["plain tone on a timeline", (d) => { d.panels[0].tone = "plain"; }, `tone "plain" is only for a graph or a cycle panel`],
  ["panel tone unknown", (d) => { d.panels[0].tone = "ok"; }, "diagram panel 1: tone must be good or bad"],
  ["panel title missing", (d) => { delete d.panels[1].title; }, "diagram panel 2:"],
  ["time false", (d) => { d.panels[0].time = false; }, null],
  ["time true", (d) => { d.panels[0].time = true; }, `"time" may only be false`],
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

// ---- a graph panel and a tree panel (and a timeline beside them) ----
const node = (id, label, x, y, note) => (note ? { id, label, x, y, note } : { id, label, x, y });
const edge = (from, to, back) => (back ? { from, to, back: true } : { from, to });
const treeNode = (depth, label, note, tone) => (tone ? { depth, label, note, tone } : { depth, label, note });
const kinds = {
  title: "Pages that link in a circle",
  caption: "The graph shows the links, the trees show which pages are fetched.",
  panels: [
    {
      kind: "graph", title: "The pages link in a circle", tone: "plain", result: "/ leads to /pkg/, and /pkg/ leads back to /",
      columns: 3, rows: 3,
      nodes: [node("root", "/", 2, 1), node("pkg", "/pkg/", 1, 2), node("cmd", "/cmd/", 3, 2, "does not exist"), node("fmt", "/pkg/fmt/", 1, 3)],
      edges: [edge("root", "pkg"), edge("root", "cmd"), edge("pkg", "cmd"), edge("pkg", "fmt"), edge("pkg", "root", true), edge("fmt", "pkg", true), { ...edge("fmt", "root", true), bend: 0.6 }],
    },
    {
      kind: "tree", title: "With visited", tone: "good", result: "4 pages, 4 fetches",
      nodes: [treeNode(0, "/", "fetched"), treeNode(1, "/pkg/", "fetched"), treeNode(2, "/", "seen: stop", "stop"), treeNode(2, "/cmd/", "not found", "bad")],
    },
    {
      title: "One after the other", tone: "good", columns: 3, result: "count is 2",
      rows: [{ label: "inc A", blocks: [block(1, 3, "add 1")] }],
    },
  ],
};
const gp = (d) => d.panels[0];
const tp = (d) => d.panels[1];
const kindCases = [
  ["graph tone may be good", (d) => { gp(d).tone = "good"; }, null],
  ["graph tone may be bad", (d) => { gp(d).tone = "bad"; }, null],
  ["graph tone unknown", (d) => { gp(d).tone = "blue"; }, "tone must be good, bad or plain"],
  ["plain tone on a tree", (d) => { tp(d).tone = "plain"; }, `tone "plain" is only for a graph or a cycle panel`],
  ["tree tone unknown", (d) => { tp(d).tone = "plain-ish"; }, "tone must be good or bad"],
  ["graph title missing", (d) => { delete gp(d).title; }, "diagram panel 1:"],
  ["graph result missing", (d) => { delete gp(d).result; }, `"result" must be a non-empty string`],
  ["graph result too long", (d) => { gp(d).result = "x".repeat(61); }, "result is longer than 60"],
  ["tree result too long", (d) => { tp(d).result = "x".repeat(61); }, "result is longer than 60"],
  ["graph columns 0", (d) => { gp(d).columns = 0; }, "columns must be an integer from 1 to 6"],
  ["graph columns 7", (d) => { gp(d).columns = 7; }, "columns must be an integer from 1 to 6"],
  ["graph columns 1 is fine", (d) => { gp(d).columns = 1; gp(d).nodes.forEach((n, i) => { n.x = 1; n.y = i + 1; }); gp(d).rows = 4; }, null],
  ["graph rows 0", (d) => { gp(d).rows = 0; }, "rows must be an integer from 1 to 6"],
  ["graph rows not an integer", (d) => { gp(d).rows = 2.5; }, "rows must be an integer from 1 to 6"],
  ["graph with one node", (d) => { gp(d).nodes = [gp(d).nodes[0]]; gp(d).edges = []; }, "2 to 10 nodes"],
  ["graph with eleven nodes", (d) => { gp(d).columns = 6; gp(d).rows = 2; gp(d).nodes = Array.from({ length: 11 }, (_, i) => node(`n${i}`, `n${i}`, (i % 6) + 1, i < 6 ? 1 : 2)); gp(d).edges = []; }, "2 to 10 nodes"],
  ["graph nodes is not an array", (d) => { gp(d).nodes = "x"; }, "2 to 10 nodes"],
  ["graph node is a string", (d) => { gp(d).nodes[1] = "pkg"; }, "node 2: must be an object"],
  ["graph node id missing", (d) => { delete gp(d).nodes[1].id; }, `"id" must be a non-empty string`],
  ["graph duplicate node id", (d) => { gp(d).nodes[1].id = "root"; }, `duplicate node id "root"`],
  ["graph label empty", (d) => { gp(d).nodes[1].label = ""; }, `"label" must be a non-empty string`],
  ["graph label too long", (d) => { gp(d).nodes[1].label = "x".repeat(15); }, "longer than 14 characters"],
  ["graph note empty", (d) => { gp(d).nodes[2].note = ""; }, `"note" must be a non-empty string`],
  ["graph note too long", (d) => { gp(d).nodes[2].note = "x".repeat(17); }, "note is longer than 16"],
  ["graph x beyond the grid", (d) => { gp(d).nodes[1].x = 4; }, "x must be an integer from 1 to the number of columns"],
  ["graph x is zero", (d) => { gp(d).nodes[1].x = 0; }, "x must be an integer from 1 to the number of columns"],
  ["graph y beyond the grid", (d) => { gp(d).nodes[1].y = 4; }, "y must be an integer from 1 to the number of rows"],
  ["graph y is a string", (d) => { gp(d).nodes[1].y = "2"; }, "y must be an integer from 1 to the number of rows"],
  ["graph two nodes in one cell", (d) => { Object.assign(gp(d).nodes[1], { x: 2, y: 1 }); }, "shares the cell"],
  ["graph edges missing", (d) => { delete gp(d).edges; }, "edges must be an array"],
  ["graph edge is a string", (d) => { gp(d).edges[0] = "root>pkg"; }, "edge 1: must be an object"],
  ["graph edge from unknown", (d) => { gp(d).edges[0].from = "zz"; }, `edge 1: "from" is not the id of a node`],
  ["graph edge to unknown", (d) => { gp(d).edges[0].to = "zz"; }, `edge 1: "to" is not the id of a node`],
  ["graph edge to itself", (d) => { gp(d).edges[0].to = "root"; }, "cannot start and end at the same node"],
  ["graph duplicate edge", (d) => { gp(d).edges.push(edge("root", "pkg")); }, "duplicate edge from"],
  ["graph back edge in both directions is fine", (d) => { gp(d).edges.push(edge("cmd", "root")); }, null],
  ["graph back is false", (d) => { gp(d).edges[4].back = false; }, "back must be true when present"],
  ["graph back is a string", (d) => { gp(d).edges[4].back = "yes"; }, "back must be true when present"],
  ["graph bend is a string", (d) => { gp(d).edges[6].bend = "wide"; }, "bend must be a number"],
  ["graph bend may be negative", (d) => { gp(d).edges[6].bend = -0.5; }, null],
  ["graph without edges", (d) => { gp(d).edges = []; }, null],

  ["tree with no nodes", (d) => { tp(d).nodes = []; }, "1 to 16 nodes"],
  ["tree with seventeen nodes", (d) => { tp(d).nodes = Array.from({ length: 17 }, (_, i) => treeNode(i ? 1 : 0, "/a/", "x")); }, "1 to 16 nodes"],
  ["tree nodes is not an array", (d) => { tp(d).nodes = {}; }, "1 to 16 nodes"],
  ["tree node is null", (d) => { tp(d).nodes[1] = null; }, "node 2: must be an object"],
  ["tree first node is not the root", (d) => { tp(d).nodes[0].depth = 1; }, "the first node must have depth 0"],
  ["tree second node of depth 0", (d) => { tp(d).nodes[1].depth = 0; }, "only the first node may have depth 0"],
  ["tree depth jumps by two", (d) => { tp(d).nodes[2].depth = 3; }, "more than one level below"],
  ["tree depth is negative", (d) => { tp(d).nodes[2].depth = -1; }, "depth must be an integer of 0 or more"],
  ["tree depth is a string", (d) => { tp(d).nodes[1].depth = "1"; }, "depth must be an integer of 0 or more"],
  ["tree depth may fall back by many levels", (d) => { tp(d).nodes.push(treeNode(1, "/x/", "fetched")); }, null],
  ["tree label empty", (d) => { tp(d).nodes[1].label = ""; }, `"label" must be a non-empty string`],
  ["tree label too long", (d) => { tp(d).nodes[1].label = "x".repeat(15); }, "longer than 14 characters"],
  ["tree note missing", (d) => { delete tp(d).nodes[1].note; }, `"note" must be a non-empty string`],
  ["tree note too long", (d) => { tp(d).nodes[1].note = "x".repeat(21); }, "note is longer than 20"],
  ["tree tone unknown", (d) => { tp(d).nodes[1].tone = "good"; }, "tone must be stop or bad"],
];

// ---- a cycle panel ----
const cycle = {
  title: "One small step at a time",
  caption: "Then start again.",
  panels: [{
    kind: "cycle", title: "Red, green, refactor", tone: "plain", result: "Then start again",
    steps: [
      { label: "Red", text: "Write a test and watch it fail.", tone: "red" },
      { label: "Green", text: "Make it pass.", tone: "green" },
      { label: "Refactor", text: "Tidy the code.", tone: "now" },
    ],
  }],
};
const cp = (d) => d.panels[0];
const cycleCases = [
  ["cycle tone may be good", (d) => { cp(d).tone = "good"; }, null],
  ["cycle tone unknown", (d) => { cp(d).tone = "red"; }, "tone must be good, bad or plain"],
  ["cycle result missing", (d) => { delete cp(d).result; }, `"result" must be a non-empty string`],
  ["cycle without steps", (d) => { delete cp(d).steps; }, "2 to 4 steps"],
  ["cycle with one step", (d) => { cp(d).steps.length = 1; }, "2 to 4 steps"],
  ["cycle with five steps", (d) => { cp(d).steps.push(cp(d).steps[0], cp(d).steps[1]); }, "2 to 4 steps"],
  ["cycle step is null", (d) => { cp(d).steps[1] = null; }, "step 2: must be an object"],
  ["cycle label empty", (d) => { cp(d).steps[0].label = ""; }, `step 1: "label" must be a non-empty string`],
  ["cycle label too long", (d) => { cp(d).steps[0].label = "x".repeat(15); }, "longer than 14 characters"],
  ["cycle text missing", (d) => { delete cp(d).steps[2].text; }, `step 3: "text" must be a non-empty string`],
  ["cycle text too long", (d) => { cp(d).steps[2].text = "x".repeat(61); }, "text is longer than 60"],
  ["cycle step tone unknown", (d) => { cp(d).steps[2].tone = "blue"; }, "tone must be one of red, green, now"],
];

let failed = 0;
const report = (ok, name, extra = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "pass" : "FAIL"} ${name}${extra}`);
};

const suites = [
  { label: "correct timeline example", base: original, list: cases },
  { label: "correct graph, tree and timeline example", base: kinds, list: kindCases },
  { label: "correct cycle example", base: cycle, list: cycleCases },
];
let total = 0;
for (const { label, base, list } of suites) {
  const clean = run(structuredClone(base));
  total += 1;
  report(clean.length === 0, `${label} passes`, clean.length ? `: ${clean.join("; ")}` : "");
  for (const [name, change, expected] of list) {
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
    report(hit, name, hit ? "" : `: wanted "${expected}", got ${errors.length ? errors.slice(0, 3).join(" | ") : "no errors"}`);
  }
}

console.log(`\n${total - failed} of ${total} passed.`);
process.exit(failed ? 1 : 0);
