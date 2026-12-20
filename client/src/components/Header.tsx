import { Calculator, FolderOpen, LogIn, LogOut, UserPlus } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { Link, useLocation } from 'react-router';
import { Logo } from './Logo';

/** A main navigation link, filled in when it is the current page. */
function NavLink({
  to,
  current,
  icon: Icon,
  children,
}: {
  to: string;
  current: boolean;
  icon: typeof Calculator;
  children: string;
}) {
  return (
    <li>
      <Link
        to={to}
        aria-current={current ? 'page' : undefined}
        className={`flex items-center gap-2 rounded-full px-4 py-3 ${
          current ? 'bg-brand text-white' : 'text-slate-900 hover:bg-slate-100'
        }`}
      >
        <Icon size={16} />
        {children}
      </Link>
    </li>
  );
}

/** The bar at the top of every page: the wordmark, the main navigation and the account actions. */
export function Header() {
  const { pathname: path } = useLocation();
  const { user, loading, logout } = useAuth();
  const onDeals = path === '/deals' || path.startsWith('/deals/');

  return (
    <header className="border-b border-slate-100">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <Link to="/" className="flex items-center gap-2 text-2xl font-semibold">
          <Logo />
          RandFolio
        </Link>
        <nav aria-label="Main">
          <ul className="flex flex-wrap items-center gap-2 text-sm font-medium">
            <NavLink to="/" current={path === '/'} icon={Calculator}>
              Calculator
            </NavLink>
            <NavLink to="/deals" current={onDeals} icon={FolderOpen}>
              My deals
            </NavLink>
          </ul>
        </nav>
        <div
          aria-label="Account"
          role="group"
          className="flex flex-wrap items-center gap-2 text-sm font-medium"
        >
          {loading ? null : user ? (
            <>
              <span className="text-slate-800">{user.isGuest ? 'Guest session' : user.email}</span>
              {user.isGuest ? (
                <Link to="/register" className="rounded-full px-3 py-3 text-brand-dark underline">
                  Register to keep your data
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => void logout()}
                className="flex items-center gap-2 rounded-full px-4 py-3 hover:bg-slate-100"
              >
                <LogOut size={16} />
                Log out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/sign-in"
                aria-current={path === '/sign-in' ? 'page' : undefined}
                className="flex items-center gap-2 rounded-full px-4 py-3 hover:bg-slate-100"
              >
                <LogIn size={16} />
                Sign in
              </Link>
              <Link
                to="/register"
                aria-current={path === '/register' ? 'page' : undefined}
                className="flex items-center gap-2 rounded-full px-4 py-3 hover:bg-slate-100"
              >
                <UserPlus size={16} />
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
