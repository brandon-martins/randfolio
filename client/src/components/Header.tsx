/** The bar at the top of every page: the wordmark and the main navigation. */
export function Header() {
  return (
    <header className="border-b border-slate-300 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <a href="/" className="text-xl font-bold text-brand-dark">
          Randfolio
        </a>
        <nav aria-label="Main">
          <ul className="flex gap-4 text-sm font-medium">
            <li>
              <a href="/" aria-current="page" className="border-b-2 border-brand py-1">
                Calculator
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
