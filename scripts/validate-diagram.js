// Checks for the optional "diagram" of a concept (the still picture above the player: one to three panels,
// each a timeline (default), a graph of boxes and arrows, a tree of calls, or a cycle of steps).
// Used by validate-concepts.js and test-validate-diagram.js. Never throws on wrong types.
const isInt = (n) => Number.isInteger(n);
const isStr = (s) => typeof s === "string" && s.trim().length > 0;
const isObj = (o) => o !== null && typeof o === "object" && !Array.isArray(o);
const BLOCK_TONES = ["hold", "pass", "wait", "bad"];
const MAX_RESULT = 60;
const MAX_TEXT = 22;
const KINDS = ["timeline", "graph", "tree", "cycle"];
const MAX_LABEL = 14; // a box in a graph, a line in a tree
const MAX_GRAPH_NOTE = 16;
const MAX_TREE_NOTE = 20;
const TREE_TONES = ["stop", "bad"];
const CYCLE_TONES = ["red", "green", "now"];
const MAX_CYCLE_TEXT = 60;

function checkBlocks(row, columns, at, err) {
  if (!Array.isArray(row.blocks) || !row.blocks.length) return err(`${at}: needs at least one block`);
  const isValue = row.kind === "value";
  let prevTo = 0; // last column used so far
  row.blocks.forEach((b, i) => {
    const bt = `${at}, block ${i + 1}`;
    if (!isObj(b)) return err(`${bt}: must be an object`);
    if (!isStr(b.text)) err(`${bt}: "text" must be a non-empty string`);
    else if (b.text.length > MAX_TEXT) err(`${bt}: text "${b.text}" is longer than ${MAX_TEXT} characters`);
    if (b.tone !== undefined) {
      if (!BLOCK_TONES.includes(b.tone)) err(`${bt}: tone must be one of ${BLOCK_TONES.join(", ")}`);
      else if (isValue && b.tone !== "bad") err(`${bt}: a value row cannot have tone "${b.tone}"`);
    }
    const okRange = isInt(b.from) && isInt(b.to) && b.from >= 1 && b.to <= columns && b.from <= b.to;
    if (!okRange) {
      err(`${bt}: from and to must be integers with 1 <= from <= to <= ${columns} (got ${JSON.stringify(b.from)} and ${JSON.stringify(b.to)})`);
      return;
    }
    if (b.from <= prevTo) err(`${bt}: starts at column ${b.from} but the block before ends at column ${prevTo} (blocks must be in order and not overlap)`);
    else if (isValue && i > 0 && b.from !== prevTo + 1) err(`${bt}: a value row must have no gap (expected from ${prevTo + 1}, got ${b.from})`);
    prevTo = Math.max(prevTo, b.to);
  });
  if (isValue && Number.isFinite(columns) && prevTo !== columns && row.blocks.every((b) => isObj(b) && isInt(b.to))) {
    err(`${at}: a value row must reach the last column ${columns} (it ends at ${prevTo})`);
  }
}

function checkRow(row, columns, at, err, labels) {
  if (!isObj(row)) return err(`${at}: must be an object`);
  if (!isStr(row.label)) err(`${at}: "label" must be a non-empty string`);
  else if (labels.has(row.label)) err(`${at}: duplicate row label "${row.label}"`);
  else labels.add(row.label);
  if (row.kind !== undefined && !["goroutine", "value"].includes(row.kind)) err(`${at}: kind must be goroutine or value`);
  checkBlocks(row, columns, at, err);
}

function checkGraph(p, at, err) {
  const sizeOk = (v) => isInt(v) && v >= 1 && v <= 6;
  if (!sizeOk(p.columns)) err(`${at}: columns must be an integer from 1 to 6`);
  if (!sizeOk(p.rows)) err(`${at}: rows must be an integer from 1 to 6`);
  if (!Array.isArray(p.nodes) || p.nodes.length < 2 || p.nodes.length > 10) return err(`${at}: nodes must be an array of 2 to 10 nodes`);
  const ids = new Set();
  const cells = new Map(); // "x,y" -> id
  p.nodes.forEach((n, j) => {
    const nt = `${at}, node ${isObj(n) && isStr(n.id) ? `"${n.id}"` : j + 1}`;
    if (!isObj(n)) return err(`${nt}: must be an object`);
    if (!isStr(n.id)) err(`${nt}: "id" must be a non-empty string`);
    else if (ids.has(n.id)) err(`${nt}: duplicate node id "${n.id}"`);
    else ids.add(n.id);
    if (!isStr(n.label)) err(`${nt}: "label" must be a non-empty string`);
    else if (n.label.length > MAX_LABEL) err(`${nt}: label "${n.label}" is longer than ${MAX_LABEL} characters`);
    if (n.note !== undefined) {
      if (!isStr(n.note)) err(`${nt}: "note" must be a non-empty string when present`);
      else if (n.note.length > MAX_GRAPH_NOTE) err(`${nt}: note is longer than ${MAX_GRAPH_NOTE} characters`);
    }
    const inGrid = (v, max) => isInt(v) && v >= 1 && (!sizeOk(max) || v <= max);
    const xOk = inGrid(n.x, p.columns);
    const yOk = inGrid(n.y, p.rows);
    if (!xOk) err(`${nt}: x must be an integer from 1 to the number of columns (got ${JSON.stringify(n.x)})`);
    if (!yOk) err(`${nt}: y must be an integer from 1 to the number of rows (got ${JSON.stringify(n.y)})`);
    if (xOk && yOk) {
      const cell = `${n.x},${n.y}`;
      if (cells.has(cell)) err(`${nt}: shares the cell (x ${n.x}, y ${n.y}) with "${cells.get(cell)}"`);
      else cells.set(cell, isStr(n.id) ? n.id : String(j + 1));
    }
  });
  if (!Array.isArray(p.edges)) return err(`${at}: edges must be an array`);
  const pairs = new Set();
  p.edges.forEach((e, j) => {
    const et = `${at}, edge ${j + 1}`;
    if (!isObj(e)) return err(`${et}: must be an object`);
    const known = (id) => isStr(id) && ids.has(id);
    if (!known(e.from)) err(`${et}: "from" is not the id of a node`);
    if (!known(e.to)) err(`${et}: "to" is not the id of a node`);
    if (known(e.from) && known(e.to)) {
      if (e.from === e.to) err(`${et}: an edge cannot start and end at the same node ("${e.from}")`);
      else if (pairs.has(`${e.from}>${e.to}`)) err(`${et}: duplicate edge from "${e.from}" to "${e.to}"`);
      else pairs.add(`${e.from}>${e.to}`);
    }
    if (e.back !== undefined && e.back !== true) err(`${et}: back must be true when present`);
    if (e.bend !== undefined && !(typeof e.bend === "number" && Number.isFinite(e.bend))) err(`${et}: bend must be a number`);
  });
}

function checkTree(p, at, err) {
  if (!Array.isArray(p.nodes) || p.nodes.length < 1 || p.nodes.length > 16) return err(`${at}: nodes must be an array of 1 to 16 nodes`);
  let prev = -1;
  p.nodes.forEach((n, j) => {
    const nt = `${at}, node ${j + 1}`;
    if (!isObj(n)) return err(`${nt}: must be an object`);
    if (!isInt(n.depth) || n.depth < 0) err(`${nt}: depth must be an integer of 0 or more`);
    else if (j === 0 && n.depth !== 0) err(`${nt}: the first node must have depth 0`);
    else if (j > 0 && n.depth === 0) err(`${nt}: only the first node may have depth 0`);
    else if (n.depth > prev + 1) err(`${nt}: depth ${n.depth} is more than one level below the node before (depth ${prev})`);
    if (isInt(n.depth) && n.depth >= 0) prev = n.depth;
    if (!isStr(n.label)) err(`${nt}: "label" must be a non-empty string`);
    else if (n.label.length > MAX_LABEL) err(`${nt}: label "${n.label}" is longer than ${MAX_LABEL} characters`);
    if (!isStr(n.note)) err(`${nt}: "note" must be a non-empty string`);
    else if (n.note.length > MAX_TREE_NOTE) err(`${nt}: note is longer than ${MAX_TREE_NOTE} characters`);
    if (n.tone !== undefined && !TREE_TONES.includes(n.tone)) err(`${nt}: tone must be stop or bad`);
  });
}

function checkCycle(p, at, err) {
  if (!Array.isArray(p.steps) || p.steps.length < 2 || p.steps.length > 4) return err(`${at}: steps must be an array of 2 to 4 steps`);
  p.steps.forEach((s, j) => {
    const st = `${at}, step ${j + 1}`;
    if (!isObj(s)) return err(`${st}: must be an object`);
    if (!isStr(s.label)) err(`${st}: "label" must be a non-empty string`);
    else if (s.label.length > MAX_LABEL) err(`${st}: label "${s.label}" is longer than ${MAX_LABEL} characters`);
    if (!isStr(s.text)) err(`${st}: "text" must be a non-empty string`);
    else if (s.text.length > MAX_CYCLE_TEXT) err(`${st}: text is longer than ${MAX_CYCLE_TEXT} characters`);
    if (!CYCLE_TONES.includes(s.tone)) err(`${st}: tone must be one of ${CYCLE_TONES.join(", ")}`);
  });
}

function checkPanel(p, i, err) {
  const at = `diagram panel ${i + 1}`;
  if (!isObj(p)) return err(`${at}: must be an object`);
  if (p.kind !== undefined && !KINDS.includes(p.kind)) return err(`${at}: kind must be one of ${KINDS.join(", ")}`);
  const kind = p.kind ?? "timeline";
  if (!isStr(p.title)) err(`${at}: "title" must be a non-empty string`);
  const mayBePlain = kind === "graph" || kind === "cycle";
  if (p.tone === "plain" && !mayBePlain) err(`${at}: tone "plain" is only for a graph or a cycle panel`);
  else if (mayBePlain ? !["good", "bad", "plain"].includes(p.tone) : !["good", "bad"].includes(p.tone)) {
    err(mayBePlain ? `${at}: tone must be good, bad or plain` : `${at}: tone must be good or bad`);
  }
  if (kind !== "timeline") {
    if (!isStr(p.result)) err(`${at}: "result" must be a non-empty string`);
    else if (p.result.length > MAX_RESULT) err(`${at}: result is longer than ${MAX_RESULT} characters`);
    return (kind === "graph" ? checkGraph : kind === "cycle" ? checkCycle : checkTree)(p, at, err);
  }
  if (p.time !== undefined && p.time !== false) err(`${at}: "time" may only be false (no arrow of time under the rows)`);
  const columnsOk = isInt(p.columns) && p.columns >= 2 && p.columns <= 12;
  if (!columnsOk) err(`${at}: columns must be an integer from 2 to 12`);
  if (!isStr(p.result)) err(`${at}: "result" must be a non-empty string`);
  else if (p.result.length > MAX_RESULT) err(`${at}: result is longer than ${MAX_RESULT} characters`);
  if (!Array.isArray(p.rows) || p.rows.length < 1 || p.rows.length > 5) return err(`${at}: rows must be an array of 1 to 5 rows`);
  const labels = new Set();
  // without a usable column count the blocks cannot be placed, so each row is only checked as a whole
  p.rows.forEach((r, j) => checkRow(r, columnsOk ? p.columns : Infinity, `${at}, row ${isObj(r) && isStr(r.label) ? `"${r.label}"` : j + 1}`, err, labels));
}

export function checkDiagram(diagram, err) {
  if (!isObj(diagram)) return err(`"diagram" must be an object`);
  if (!isStr(diagram.title)) err(`diagram: "title" must be a non-empty string`);
  if (!isStr(diagram.caption)) err(`diagram: "caption" must be a non-empty string`);
  if (!Array.isArray(diagram.panels) || diagram.panels.length < 1 || diagram.panels.length > 3) {
    return err(`diagram: "panels" must be an array of 1 to 3 panels`);
  }
  diagram.panels.forEach((p, i) => checkPanel(p, i, err));
}
