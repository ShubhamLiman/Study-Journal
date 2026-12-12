import ThemeToggle from './ThemeToggle.jsx';

/** Slim bar on every page: site name (home link) and the theme switch. */
export default function TopBar() {
  return (
    <div className="border-b border-line bg-page">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3">
        <a href="#/" className="font-hand text-xl font-bold text-ink no-underline hover:text-now">
          Study Journal
        </a>
        <ThemeToggle />
      </div>
    </div>
  );
}
