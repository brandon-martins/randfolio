import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

/** A theme the page can be drawn in. */
export type Theme = 'light' | 'dark';

/** What the person chose: a theme, or to follow the device. */
export type ThemePreference = Theme | 'system';

/** Where the choice is kept in this browser. The script in index.html reads the same key. */
export const THEME_STORAGE_KEY = 'randfolio-theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/** Says whether the device is set to dark. */
function systemIsDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches;
}

/** Reads the saved choice; anything unreadable or unexpected means follow the device. */
export function readPreference(): ThemePreference {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch {
    // Storage can be blocked (private mode, strict settings); the choice then lasts for the visit.
    return 'system';
  }
}

/** Turns a choice into the theme to draw. */
export function resolveTheme(preference: ThemePreference): Theme {
  if (preference === 'system') return systemIsDark() ? 'dark' : 'light';
  return preference;
}

/** What the theme state gives a component. */
interface ThemeValue {
  /** What the person chose. */
  preference: ThemePreference;
  /** The theme actually drawn. */
  resolved: Theme;
  /** Changes and remembers the choice. */
  setPreference: (preference: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

/** Holds the theme choice, keeps the `dark` class on <html> right, and follows the device. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(readPreference);
  const [resolved, setResolved] = useState<Theme>(() => resolveTheme(readPreference()));

  useEffect(() => {
    const apply = () => {
      const theme = resolveTheme(preference);
      setResolved(theme);
      document.documentElement.classList.toggle('dark', theme === 'dark');
    };
    apply();
    if (preference !== 'system' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia(DARK_QUERY);
    query.addEventListener('change', apply);
    return () => {
      query.removeEventListener('change', apply);
    };
  }, [preference]);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    try {
      if (next === 'system') window.localStorage.removeItem(THEME_STORAGE_KEY);
      else window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Not saved; the choice still applies until the page is closed.
    }
  }, []);

  const value = useMemo(
    () => ({ preference, resolved, setPreference }),
    [preference, resolved, setPreference],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** The theme state: what was chosen, what is drawn, and how to change it. */
export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme needs a ThemeProvider above it.');
  return value;
}
