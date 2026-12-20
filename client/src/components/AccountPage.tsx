import { LogIn, UserPlus } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, problemFor } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Link, useNavigate } from 'react-router';
import { Button } from './Button';
import { Card } from './Card';
import { ErrorNote } from './ErrorNote';
import { SectionTitle } from './SectionTitle';
import { TextField } from './TextField';

/** Which form the account page shows. */
export type AccountMode = 'login' | 'register';

const COPY = {
  login: {
    title: 'Sign in',
    submit: 'Sign in',
    icon: LogIn,
    autoComplete: 'current-password',
    other: { to: '/register', text: 'No account yet? Register' },
  },
  register: {
    title: 'Create an account',
    submit: 'Register',
    icon: UserPlus,
    autoComplete: 'new-password',
    other: { to: '/sign-in', text: 'Already registered? Sign in' },
  },
} as const;

/** Sign in or register, with a one-click way to try the app as a guest. */
export function AccountPage({ mode }: { mode: AccountMode }) {
  const { user, login, register, continueAsGuest } = useAuth();
  const navigate = useNavigate();
  const copy = COPY[mode];
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  // Someone with an account has nothing to do here; a guest may still register.
  useEffect(() => {
    if (user && !user.isGuest) navigate('/deals', { replace: true });
  }, [user, navigate]);

  /**
   * Runs one account action and shows what went wrong. Signing in or registering needs no
   * `to`: the effect above sends anyone with an account to My deals. A guest goes to `to`.
   */
  async function run(action: () => Promise<void>, to?: string) {
    setBusy(true);
    setError(null);
    try {
      await action();
      if (to) navigate(to);
    } catch (failure) {
      setError(failure);
      setBusy(false);
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(() => (mode === 'login' ? login : register)({ email, password }));
  };

  const emailTaken = error instanceof ApiError && error.code === 'EMAIL_TAKEN';
  const emailError =
    problemFor(error, 'email') ?? (emailTaken ? (error as ApiError).message : undefined);
  const passwordError = problemFor(error, 'password');
  // Anything not tied to a field (a wrong password, too many attempts, no connection) goes here.
  const formError =
    error instanceof Error && !emailError && !passwordError ? error.message : undefined;
  const guest = user?.isGuest === true;

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="sr-only">{copy.title}</h1>
      {guest ? (
        <p role="note" className="rounded-xl bg-brand-soft p-3 text-sm text-slate-900">
          {mode === 'register'
            ? 'You are using a temporary guest session. Registering keeps the deals you saved.'
            : 'You are using a temporary guest session. Signing in to another account leaves the guest deals behind.'}
        </p>
      ) : null}
      <Card>
        <form aria-label={copy.title} onSubmit={submit} noValidate className="space-y-4">
          <SectionTitle icon={copy.icon}>{copy.title}</SectionTitle>
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={setEmail}
            error={emailError}
          />
          <TextField
            label="Password"
            type="password"
            autoComplete={copy.autoComplete}
            value={password}
            onChange={setPassword}
            hint={mode === 'register' ? 'At least 10 characters.' : undefined}
            error={passwordError}
          />
          {formError ? <ErrorNote>{formError}</ErrorNote> : null}
          <Button type="submit" disabled={busy} className="w-full">
            {copy.submit}
          </Button>
          <p className="text-center text-sm">
            <Link to={copy.other.to} className="font-medium text-brand-dark underline">
              {copy.other.text}
            </Link>
          </p>
        </form>
      </Card>
      {user ? null : (
        <Card>
          <h2 className="text-lg font-semibold">Just looking?</h2>
          <p className="mt-1 text-sm text-slate-800">
            Continue as a guest to save deals without an account. Guest data is deleted after 24
            hours; register any time to keep it.
          </p>
          <Button
            variant="secondary"
            disabled={busy}
            className="mt-3"
            onClick={() => void run(continueAsGuest, '/')}
          >
            Continue as guest
          </Button>
        </Card>
      )}
    </div>
  );
}
