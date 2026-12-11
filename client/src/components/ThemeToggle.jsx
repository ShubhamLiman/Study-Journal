import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../theme.js';

const OPTIONS = [
  { id: 'light', label: 'Light', Icon: Sun },
  { id: 'dark', label: 'Dark', Icon: Moon },
];

/** Light / Dark segmented switch. */
export default function ThemeToggle() {
  const [theme, setTheme] = useTheme();
  return (
    <div role="group" aria-label="Theme" className="flex gap-0.5 rounded-xl border border-line bg-board p-1">
      {OPTIONS.map(({ id, label, Icon }) => {
        const on = theme === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={on}
            onClick={() => setTheme(id)}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm transition ${
              on ? 'bg-ink font-bold text-board dark:bg-frame dark:text-ink' :'text-muted hover:bg-ghost hover:text-ink'
            }`}
          >
            <Icon size={15} aria-hidden />
            {label}
          </button>
        );
      })}
    </div>
  );
}
