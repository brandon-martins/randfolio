import { Info } from 'lucide-react';
import { useState } from 'react';
import { AccountPage } from './components/AccountPage';
import { CalculatorPage, type Draft } from './components/CalculatorPage';
import { DealRoute } from './components/DealRoute';
import { DealsPage } from './components/DealsPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { AuthProvider } from './lib/auth';
import { Link, RouterProvider, useRouter } from './lib/router';

/** The page for the current path. */
function Routes() {
  const { path } = useRouter();
  // The calculator keeps what was typed while the person visits another page and comes back.
  const [draft, setDraft] = useState<Draft | undefined>(undefined);

  if (path === '/') {
    return (
      <>
        <h1 className="mb-4 text-4xl font-semibold">Does this property deal work?</h1>
        <ErrorBoundary area="calculator">
          <CalculatorPage {...(draft ? { initial: draft } : {})} onDraftChange={setDraft} />
        </ErrorBoundary>
      </>
    );
  }
  if (path === '/sign-in') return <AccountPage key="login" mode="login" />;
  if (path === '/register') return <AccountPage key="register" mode="register" />;
  if (path === '/deals') return <DealsPage />;
  const opened = /^\/deals\/([^/]+)$/.exec(path);
  if (opened?.[1]) {
    return (
      <ErrorBoundary area="deal">
        <DealRoute id={decodeURIComponent(opened[1])} />
      </ErrorBoundary>
    );
  }
  return (
    <>
      <h1 className="mb-4 text-4xl font-semibold">Page not found</h1>
      <p>
        There is nothing at this address.{' '}
        <Link to="/" className="font-medium text-brand-dark underline">
          Go to the calculator
        </Link>
      </p>
    </>
  );
}

/** The whole page: skip link, header, the current page and a footer note. */
export function App() {
  return (
    <RouterProvider>
      <AuthProvider>
        <div className="min-h-screen bg-canvas text-slate-900">
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:bg-white focus:p-2"
          >
            Skip to the content
          </a>
          <Header />
          <main id="main" className="mx-auto max-w-6xl px-4 py-6">
            <Routes />
          </main>
          <footer className="mx-auto flex max-w-6xl items-start justify-center gap-2 px-4 pb-8 text-sm text-slate-800">
            <Info size={16} className="mt-0.5 shrink-0" />
            <p>
              RandFolio is a calculator, not financial advice. Transfer duty follows the SARS rates;
              attorney and Deeds Office costs are estimates.
            </p>
          </footer>
        </div>
      </AuthProvider>
    </RouterProvider>
  );
}
