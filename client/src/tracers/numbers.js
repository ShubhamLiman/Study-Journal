// Reads a typed list of whole numbers from 0 up: "[7, 1, 5]", "7 1 5" and "cost = [7, 1, 5]". Never throws.
// name: the argument; one: what each number stands for; min and max: how many; top: the biggest number.
export function parseNumbers(text, { name, one, min, max, top, example }) {
  const no = (error) => ({ ok: false, error });
  let s = String(text ?? "").trim().replace(new RegExp(`^${name}\\s*=\\s*`, "i"), "");
  if (!s) return no(`Type one number for each ${one}, e.g. ${example}.`);
  if (s.startsWith("[") && s.endsWith("]")) s = s.slice(1, -1).trim();
  if (/[[\]]/.test(s)) return no(`Brackets must wrap the whole list, like ${example}.`);
  const tokens = s.split(/[\s,]+/).filter((t) => t !== "");
  if (tokens.length < min) return no(min === 1 ? "Give at least one number." : `Give at least ${min} numbers.`);
  if (tokens.length > max) return no(`Too many numbers: the limit is ${max}.`);
  const values = [];
  for (const t of tokens) {
    if (!/^[+-]?\d+$/.test(t)) return no(`"${t}" is not a whole number.`);
    const n = Number(t);
    if (n < 0 || n > top) return no(`"${t}" is out of range: use 0 to ${top}.`);
    values.push(n === 0 ? 0 : n); // turns -0 into 0
  }
  return { ok: true, args: { [name]: values } };
}
