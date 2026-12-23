import { Braces, Gauge, GraduationCap, NotebookPen } from 'lucide-react';
import ThemeToggle from './ThemeToggle.jsx';
import { homeHref, learnHref, notesHref, problemsHref, progressHref } from '../router.js';
import { isLocalSite } from '../localSite.js';

// short: the label on a phone, where all links share one row
const LINKS = [
  { section: 'problems', label: 'DSA problems', short: 'DSA', href: problemsHref, Icon: Braces },
  { section: 'learn', label: 'Learn Go', short: 'Go', href: learnHref, Icon: GraduationCap },
  // the hosted copy has no dashboards
  ...(isLocalSite ? [
    { section: 'progress', label: 'Progress', href: progressHref, Icon: Gauge },
    { section: 'notes', label: 'Notes', href: notesHref, Icon: NotebookPen },
  ] : []),
];

/** Bar on every page: site name, the parts of the site and the theme switch. */
export default function TopBar({ section, isList }) {
  return (
    <div className="border-b border-line bg-page">
      <div className="wrap flex flex-wrap items-center gap-x-2 gap-y-2 sm:gap-x-3 py-3 lg:gap-x-6 xl:gap-x-8">
        <a
          href={homeHref}
          aria-current={section === 'home' ? 'page' : undefined}
          className="inline-flex min-h-11 items-center whitespace-nowrap font-hand text-lg font-bold text-ink no-underline hover:text-now sm:text-xl"
        >
          Study Journal
        </a>
        {/* one row of its own on a phone. Icons only where all the links still fit beside the name. */}
        <nav
          aria-label="Main"
          className={`order-last grid w-full gap-1 md:order-none md:flex md:w-auto ${LINKS.length === 4 ? 'grid-cols-[repeat(4,auto)]' : 'grid-cols-2'}`}
        >
          {LINKS.map(({ section: id, label, short, href, Icon }) => {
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
                {short ? (
                  <>
                    <span className="md:hidden">{short}</span>
                    <span className="hidden md:inline">{label}</span>
                  </>
                ) : label}
              </a>
            );
          })}
        </nav>
        {/* without its icons on phones and middle widths, so that it stays beside the name */}
        <div className="ml-auto max-sm:[&_button]:px-2 max-sm:[&_svg]:hidden md:max-lg:[&_button]:px-2.5 md:max-lg:[&_svg]:hidden"><ThemeToggle /></div>
      </div>
    </div>
  );
}
