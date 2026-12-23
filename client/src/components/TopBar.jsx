import { Braces, Gauge, GraduationCap, NotebookPen } from 'lucide-react';
import ThemeToggle from './ThemeToggle.jsx';
import { learnHref, notesHref, problemsHref, progressHref } from '../router.js';

const LINKS = [
  { section: 'problems', label: 'DSA problems', href: problemsHref, Icon: Braces },
  { section: 'learn', label: 'Learn Go', href: learnHref, Icon: GraduationCap },
  { section: 'progress', label: 'Progress', href: progressHref, Icon: Gauge },
  { section: 'notes', label: 'Notes', href: notesHref, Icon: NotebookPen },
];

/** Bar on every page: site name, the parts of the site and the theme switch. */
export default function TopBar({ section, isList }) {
  return (
    <div className="border-b border-line bg-page">
      <div className="wrap flex flex-wrap items-center gap-x-3 gap-y-2 py-3 lg:gap-x-6 xl:gap-x-8">
        <a href={problemsHref} className="font-hand text-xl font-bold text-ink no-underline hover:text-now">
          Study Journal
        </a>
        {/* rows of their own on a phone: two and two. Icons only where all four still fit on one row. */}
        <nav aria-label="Main" className="order-last grid w-full grid-cols-2 gap-1 md:order-none md:flex md:w-auto">
          {LINKS.map(({ section: id, label, href, Icon }) => {
            const on = section === id;
            return (
              <a
                key={id}
                href={href}
                // "page" on the list or single page itself, "true" on a problem or lesson inside that part
                aria-current={on ? (isList ? 'page' : 'true') : undefined}
                className={`inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-1 text-sm md:flex-none md:px-2 lg:px-3 lg:text-base ${
                  on ? 'bg-now-soft font-bold text-now-ink' : 'text-muted hover:bg-ghost hover:text-ink'
                }`}
              >
                <Icon size={17} className="hidden flex-none xl:block" aria-hidden />
                {label}
              </a>
            );
          })}
        </nav>
        {/* without its icons on middle widths, so that the bar stays one row */}
        <div className="ml-auto md:max-lg:[&_button]:px-2.5 md:max-lg:[&_svg]:hidden"><ThemeToggle /></div>
      </div>
    </div>
  );
}
