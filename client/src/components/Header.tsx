import { Calculator } from 'lucide-react';
import { Logo } from './Logo';

/** The bar at the top of every page: the wordmark and the main navigation. */
export function Header() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <a href="/" className="flex items-center gap-2 text-xl font-bold text-brand-dark">
          <Logo className="h-9 w-8 text-brand" />
          Randfolio
        </a>
        <nav aria-label="Main">
          <ul className="flex gap-2 text-sm font-medium">
            <li>
              <a
                href="/"
                aria-current="page"
                className="flex items-center gap-2 rounded-full bg-brand-soft px-4 py-2 text-brand-dark"
              >
                <Calculator size={16} />
                Calculator
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
