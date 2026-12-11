# DSA_SITE

A small local website for studying data structures and algorithms. Each solved problem has a statement, test cases, the approach and complexity, solutions in Go, Rust, Python and Java, step-by-step traces that animate the data structures, and your own Go code. Your own code is read live from `../LEARN_DSA` (the `learnerCodePath` in each problem file), so editing a Go file there shows up on the next page load.

## Run it

PowerShell (this laptop blocks `npm.ps1`, so type `npm.cmd` rather than `npm`):

```powershell
cd C:\shubham\SIX_MONTH_CHALLANGE\DSA_SITE
npm.cmd install        # first time only
npm.cmd run dev
```

Open http://localhost:5180. One process serves both the API and the React frontend (Vite runs inside the server). Set `PORT` to use another port.

Production mode:

```powershell
npm.cmd run build      # builds the frontend into dist/
npm.cmd start          # serves dist/ and the API on http://localhost:5180
```

Check the problem data:

```powershell
npm.cmd run validate
```

## Folder layout

```
server/index.js            Express server: /api routes + Vite (dev) or dist/ (prod)
scripts/validate-data.js   checks every data/problems/*.json
data/problems/<slug>.json  one file per problem
client/                    React frontend
vite.config.js             Vite config
```

API: `GET /api/problems` (summaries, sorted by `number`) and `GET /api/problems/:slug` (full problem plus `learnerCode`, or `null` if the file is missing). Problem files are read on every request, so new files appear without restarting. A file that fails to parse is skipped with a warning in the server console.

## Add a problem

1. Copy `data/problems/contains-duplicate.json` to `data/problems/<new-slug>.json`.
2. Change every field (schema below). The `slug` must equal the file name without `.json`. `number` is the order in which you solved it.
3. Write the four solutions so they have the same logical structure; this lets one trace point at the matching line in every language.
4. Write one or more traces (rules below).
5. Run `npm.cmd run validate` and fix every error. Reload the site.

### Trace and line-number rules

- Line numbers are 1-based and count from the first line of each solution string (imports and blank lines count).
- Every step needs `lines` for all four languages (`go`, `rust`, `python`, `java`), each between 1 and that solution's line count.
- Step like a debugger: one step per executed line. Show the loop line (new value), the `if` line (with `check`), then the return or update line.
- Every step carries the FULL current state of each structure, not a diff.
- `returned` is `null` until the final step, then the returned value.
- Explanations should be short and concrete, written for a beginner.

## Schema reference

Top-level fields:

- `slug`, `number`, `title`, `difficulty` (`Easy`, `Medium` or `Hard`), `pattern`, `tags` (array of strings).
- `source`: `{ name, url }`. `solvedOn`: `YYYY-MM-DD`. `learnerCodePath`: file path relative to `../LEARN_DSA`.
- `statement`: a tiny markdown subset: blank-line-separated paragraphs, `` `inline code` ``, `**bold**`, and lines starting with `- ` for bullets.
- `constraints`: array of strings. `examples`: `[{ input, output, explanation }]`. `testCases`: `[{ input, expected, note }]`.
- `approach`: `{ summary, steps[], time, space, alternatives: [{ name, time, space, note }] }`.
- `solutions`: `{ go, rust, python, java }`, each a code string.
- `traces`: `[{ id, label, steps[] }]`, at least one trace with at least one step.

A step:

- `lines`: `{ go, rust, python, java }`, the executing line in each solution.
- `explain`: one plain-English sentence.
- `vars`: scalar variables to show (numbers, strings, booleans, null); may be omitted or `{}`.
- `check` (optional): `{ expr, value }` when the step evaluates a condition.
- `structures`: array of structures to draw (full state).
- `returned`: `null` or the returned value.

Structure kinds:

- `array`: `{ kind, name, values, pointers: { label: index }, highlight: [indices] }`
- `set`: `{ kind, name, values, highlight: [values] }`
- `map`: `{ kind, name, entries: [[key, value], ...], highlight: [keys] }`
- `stack`: `{ kind, name, values (bottom first), highlight: [indices] }`

Example step:

```json
{
  "lines": { "go": 4, "rust": 6, "python": 4, "java": 8 },
  "explain": "Is 1 already in seen? No: seen is empty.",
  "vars": { "v": 1 },
  "check": { "expr": "seen[1]", "value": false },
  "structures": [
    { "kind": "array", "name": "nums", "values": [1, 2, 3, 1], "pointers": { "v": 0 }, "highlight": [0] },
    { "kind": "set", "name": "seen", "values": [], "highlight": [] }
  ],
  "returned": null
}
```
