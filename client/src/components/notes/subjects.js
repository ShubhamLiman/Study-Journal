// Static class names so Tailwind sees them.
export const SUBJECT = {
  go: { dot: 'bg-go', text: 'text-go', border: 'border-l-go', bg: 'bg-go/10', chip: 'border-go bg-go/15' },
  rust: { dot: 'bg-rust', text: 'text-rust', border: 'border-l-rust', bg: 'bg-rust/10', chip: 'border-rust bg-rust/15' },
  dsa: { dot: 'bg-dsa', text: 'text-dsa', border: 'border-l-dsa', bg: 'bg-dsa/10', chip: 'border-dsa bg-dsa/15' },
  git: { dot: 'bg-git', text: 'text-git', border: 'border-l-git', bg: 'bg-git/10', chip: 'border-git bg-git/15' },
};
export const subjectOf = (g) => SUBJECT[g] || { dot: 'bg-stroke-dim', text: 'text-muted', border: 'border-l-stroke-dim', bg: 'bg-ghost', chip: 'border-stroke-dim bg-ghost' };
