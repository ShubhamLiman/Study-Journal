import { Braces, Gauge, NotebookPen, Workflow } from 'lucide-react';
import ThemeToggle from './ThemeToggle.jsx';
import { conceptsHref, notesHref, problemsHref, progressHref } from '../router.js';

const LINKS = [
  { section: 'problems', label: 'DSA problems', href: problemsHref, Icon: Braces },
  { section: 'concepts', label: 'Go concepts', href: conceptsHref, Icon: Workflow },
  { section: 'progress', label: 'Progress', href: progressHref, Icon: Gauge },
  { section: 'notes', label: 'Notes', href: notesHref, Icon: NotebookPen },
];

/** Bar on every page: site name, the parts of the site and the theme switch. */
export default function TopBar({ section, isList }) {
  return (
    <div className="border-b border-line bg-page">
      <div className="wrap flex flex-wrap items-center gap-x-3 gap-y-2 py-3 lg:gap-x-8">
        <a href={problemsHref} className="font-hand text-xl font-bold text-ink no-underline hover:text-now">
          Study Journal
        </a>
        {/* rows of their own on a phone: two links a row */}
        <nav aria-label="Main" className="order-last grid w-full grid-cols-2 gap-1 md:order-none md:flex md:w-auto">
          {LINKS.map(({ section: id, label, href, Icon }) => {
            const on = section === id;
            return (
              <a
                key={id}
                href={href}
                // "page" on the list or single page itself, "true" on a problem or concept inside that part
                aria-current={on ? (isList ? 'page' : 'true') : undefined}
                className={`inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-base md:flex-none md:px-2.5 lg:px-4 ${
                  on ? 'bg-now-soft font-bold text-now-ink' : 'text-muted hover:bg-ghost hover:text-ink'
                }`}
              >
                <Icon size={17} className="flex-none md:max-lg:hidden" aria-hidden />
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
