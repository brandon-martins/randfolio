import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import * as api from './api';
import type { Credentials, PublicUser } from './api';

/** What the account state gives a component. */
interface AuthValue {
  /** Who is signed in; null when nobody is. Meaningless while `loading` is true. */
  user: PublicUser | null;
  /** True until the first check of the session has finished. */
  loading: boolean;
  /** Starts a temporary guest session. */
  continueAsGuest: () => Promise<void>;
  /** Registers, or upgrades the current guest. */
  register: (credentials: Credentials) => Promise<void>;
  /** Signs in. */
  login: (credentials: Credentials) => Promise<void>;
  /** Signs out. */
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

/** Holds who is signed in. The session itself is an HttpOnly cookie, which the page never sees. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let current = true;
    api
      .fetchCurrentUser()
      // A failed check counts as signed out; an action that needs the server reports its own error.
      .catch(() => null)
      .then((found) => {
        if (!current) return;
        setUser(found);
        setLoading(false);
      });
    return () => {
      current = false;
    };
  }, []);

  const continueAsGuest = useCallback(async () => {
    setUser(await api.startGuest());
  }, []);
  const register = useCallback(async (credentials: Credentials) => {
    setUser(await api.register(credentials));
  }, []);
  const login = useCallback(async (credentials: Credentials) => {
    setUser(await api.login(credentials));
  }, []);
  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, continueAsGuest, register, login, logout }),
    [user, loading, continueAsGuest, register, login, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** The account state: who is signed in and how to change that. */
export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth needs an AuthProvider above it.');
  return value;
}
