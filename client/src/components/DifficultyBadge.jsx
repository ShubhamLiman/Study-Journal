const STYLES = {
  Easy: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/25',
  Medium: 'bg-amber-400/10 text-amber-300 ring-amber-400/25',
  Hard: 'bg-rose-400/10 text-rose-300 ring-rose-400/25',
};
export const DIFF_DOT = { Easy: 'bg-emerald-400', Medium: 'bg-amber-400', Hard: 'bg-rose-400' };

export default function DifficultyBadge({ difficulty }) {
  const cls = STYLES[difficulty] || 'bg-white/5 text-muted ring-white/10';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${DIFF_DOT[difficulty] || 'bg-slate-400'}`} aria-hidden />
      {difficulty || 'Unknown'}
    </span>
  );
}
