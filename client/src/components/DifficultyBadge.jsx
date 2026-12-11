const STYLES = {
  Easy: 'border-easy text-easy',
  Medium: 'border-medium text-medium',
  Hard: 'border-hard text-hard',
};
export const DIFF_DOT = { Easy: 'bg-easy', Medium: 'bg-medium', Hard: 'bg-hard' };

export default function DifficultyBadge({ difficulty }) {
  const cls = STYLES[difficulty] || 'border-line text-muted';
  return (
    <span className={`inline-flex items-center rounded-full border-2 px-2.5 py-0.5 text-xs font-bold ${cls}`}>
      {difficulty || 'Unknown'}
    </span>
  );
}
