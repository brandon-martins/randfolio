import { Calculator } from 'lucide-react';
import { Logo } from './Logo';

/** The bar at the top of every page: the wordmark and the main navigation. */
export function Header() {
  return (
    <header className="border-b border-slate-100">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <a href="/" className="flex items-center gap-2 text-2xl font-semibold">
          <Logo />
          RandFolio
        </a>
        <nav aria-label="Main">
          <ul className="flex gap-2 text-sm font-medium">
            <li>
              <a
                href="/"
                aria-current="page"
                className="flex items-center gap-2 rounded-full bg-brand text-white px-4 py-3"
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
