// Pure logic of the permission pictures, so node can test it without React.

/** The last three digits of a mode, "640" or "2770". */
export const digitsOf = (mode) => String(mode ?? '').slice(-3).padStart(3, '0');

const triple = (digit) => `${digit & 4 ? 'r' : '-'}${digit & 2 ? 'w' : '-'}${digit & 1 ? 'x' : '-'}`;

/** "640" -> "rw-r-----" */
export const lettersOf = (mode) => [...digitsOf(mode)].map((d) => triple(Number(d))).join('');

/** The three letters that count for this person. The kernel picks one block only: owner, else group, else others. */
export function may(mode, owner, group, person) {
  const block = person?.name === owner ? 0 : person?.groups?.includes(group) ? 1 : 2;
  return lettersOf(mode).slice(block * 3, block * 3 + 3);
}
