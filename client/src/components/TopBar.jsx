import { Braces, Workflow } from 'lucide-react';
import ThemeToggle from './ThemeToggle.jsx';
import { conceptsHref, problemsHref } from '../router.js';

const LINKS = [
  { section: 'problems', label: 'DSA problems', href: problemsHref, Icon: Braces },
  { section: 'concepts', label: 'Go concepts', href: conceptsHref, Icon: Workflow },
];

/** Bar on every page: site name, the two parts of the site and the theme switch. */
export default function TopBar({ section, isList }) {
  return (
    <div className="border-b border-line bg-page">
      <div className="wrap flex flex-wrap items-center gap-x-8 gap-y-2 py-3">
        <a href={problemsHref} className="font-hand text-xl font-bold text-ink no-underline hover:text-now">
          Study Journal
        </a>
        {/* a row of its own on a phone */}
        <nav aria-label="Main" className="order-last flex w-full gap-1 md:order-none md:w-auto">
          {LINKS.map(({ section: id, label, href, Icon }) => {
            const on = section === id;
            return (
              <a
                key={id}
                href={href}
                // "page" on the list itself, "true" on a problem or concept inside that part
                aria-current={on ? (isList ? 'page' : 'true') : undefined}
                className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-base md:flex-none ${
                  on ? 'bg-now-soft font-bold text-now-ink' : 'text-muted hover:bg-ghost hover:text-ink'
                }`}
              >
                <Icon size={17} className="flex-none" aria-hidden />
                {label}
              </a>
            );
          })}
        </nav>
        <div className="ml-auto"><ThemeToggle /></div>
      </div>
    </div>
  );
}
