// Checks for the optional "diagram" of a concept (the still timeline above the player).
// Used by validate-concepts.js and test-validate-diagram.js. Never throws on wrong types.
const isInt = (n) => Number.isInteger(n);
const isStr = (s) => typeof s === "string" && s.trim().length > 0;
const isObj = (o) => o !== null && typeof o === "object" && !Array.isArray(o);
const BLOCK_TONES = ["hold", "pass", "wait", "bad"];
const MAX_RESULT = 60;
const MAX_TEXT = 22;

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

function checkPanel(p, i, err) {
  const at = `diagram panel ${i + 1}`;
  if (!isObj(p)) return err(`${at}: must be an object`);
  if (!isStr(p.title)) err(`${at}: "title" must be a non-empty string`);
  if (!["good", "bad"].includes(p.tone)) err(`${at}: tone must be good or bad`);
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
  if (!Array.isArray(diagram.panels) || diagram.panels.length < 1 || diagram.panels.length > 2) {
    return err(`diagram: "panels" must be an array of 1 or 2 panels`);
  }
  diagram.panels.forEach((p, i) => checkPanel(p, i, err));
}
