import {
  Building2,
  Calculator,
  FolderOpen,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  UserPlus,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useAuth } from '../lib/auth';
import { Logo } from './Logo';
import { ThemeSwitch } from './ThemeSwitch';

/** A main navigation link, filled in when it is the current page. */
function NavLink({
  to,
  current,
  icon: Icon,
  onClick,
  children,
}: {
  to: string;
  current: boolean;
  icon: typeof Calculator;
  onClick: () => void;
  children: string;
}) {
  return (
    <li>
      <Link
        to={to}
        onClick={onClick}
        aria-current={current ? 'page' : undefined}
        className={`flex items-center gap-2 rounded-full px-4 py-3 xl:px-3 ${
          current ? 'bg-brand text-white' : 'text-ink hover:bg-surface-hover'
        }`}
      >
        <Icon size={16} />
        {children}
      </Link>
    </li>
  );
}

/**
 * The bar at the top of every page: the wordmark, the main navigation and the account actions.
 * On a phone these fold into a menu opened by a button, split by dividers into navigation,
 * account actions and theme; from the `md` width up they sit in the bar.
 */
export function Header() {
  const { pathname: path } = useLocation();
  const { user, loading, logout } = useAuth();
  const onDeals = path === '/deals' || path.startsWith('/deals/');
  // The menu is open for the page it was opened on, so going to another page closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const button = useRef<HTMLButtonElement>(null);
  // Also closes when the link is for the current page, and stops Back from reopening the menu.
  const close = () => {
    setOpenOn(null);
  };

  // Escape closes the menu and puts focus back on the button that opened it.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpenOn(null);
      button.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <header className="border-b border-line print:hidden">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <Link to="/" onClick={close} className="flex items-center gap-2 text-2xl font-semibold">
          <Logo />
          RandFolio
        </Link>
        <button
          ref={button}
          type="button"
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={() => {
            setOpenOn(open ? null : path);
          }}
          className="flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium hover:bg-surface-hover xl:hidden"
        >
          {open ? <X size={16} /> : <Menu size={16} />}
          Menu
        </button>
        <div
          id="site-menu"
          className={`${open ? 'flex' : 'hidden'} w-full flex-col pb-2 xl:contents`}
        >
          <nav aria-label="Main">
            <ul className="flex flex-col gap-2 text-sm font-medium xl:gap-1 xl:flex-row xl:flex-wrap xl:items-center">
              <NavLink to="/" current={path === '/'} icon={Calculator} onClick={close}>
                Calculator
              </NavLink>
              <NavLink to="/deals" current={onDeals} icon={FolderOpen} onClick={close}>
                My deals
              </NavLink>
              <NavLink
                to="/properties"
                current={path === '/properties'}
                icon={Building2}
                onClick={close}
              >
                My properties
              </NavLink>
              <NavLink
                to="/dashboard"
                current={path === '/dashboard'}
                icon={LayoutDashboard}
                onClick={close}
              >
                Dashboard
              </NavLink>
            </ul>
          </nav>
          <div className="flex flex-col text-sm font-medium xl:flex-row xl:items-center xl:gap-3">
            {loading ? null : (
              <div
                aria-label="Account"
                role="group"
                className="mt-3 flex flex-col gap-2 border-t border-line pt-3 xl:mt-0 xl:flex-row xl:items-center xl:border-0 xl:pt-0"
              >
                {user ? (
                  <>
                    <span
                      title={user.isGuest ? undefined : (user.email ?? undefined)}
                      className="truncate px-4 text-ink-soft xl:max-w-36 xl:px-0"
                    >
                      {user.isGuest ? 'Guest session' : user.email}
                    </span>
                    {user.isGuest ? (
                      <Link
                        to="/register"
                        onClick={close}
                        className="rounded-full border border-line px-4 py-3 text-center text-brand-link xl:border-0 xl:px-3 xl:underline"
                      >
                        Register to keep your data
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        close();
                        void logout();
                      }}
                      className="flex items-center gap-2 rounded-full px-4 py-3 hover:bg-surface-hover"
                    >
                      <LogOut size={16} />
                      Log out
                    </button>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2 xl:flex">
                    <Link
                      to="/sign-in"
                      onClick={close}
                      aria-current={path === '/sign-in' ? 'page' : undefined}
                      className="flex items-center justify-center gap-2 rounded-full border border-line px-4 py-3 hover:bg-surface-hover aria-[current=page]:bg-surface-hover"
                    >
                      <LogIn size={16} />
                      Sign in
                    </Link>
                    <Link
                      to="/register"
                      onClick={close}
                      aria-current={path === '/register' ? 'page' : undefined}
                      className="flex items-center justify-center gap-2 rounded-full border border-brand px-4 py-3 text-brand-link hover:bg-surface-hover aria-[current=page]:bg-surface-hover"
                    >
                      <UserPlus size={16} />
                      Register
                    </Link>
                  </div>
                )}
              </div>
            )}
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3 pl-4 xl:mt-0 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-3">
              <span className="xl:hidden">Theme</span>
              <ThemeSwitch />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
