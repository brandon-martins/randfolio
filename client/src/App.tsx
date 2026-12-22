import { useEffect, useState } from 'react';
import { AccountPage } from './components/AccountPage';
import { CalculatorPage, type Draft } from './components/CalculatorPage';
import { ComparePage } from './components/ComparePage';
import { DashboardPage } from './components/DashboardPage';
import { PropertiesPage } from './components/PropertiesPage';
import { DealRoute } from './components/DealRoute';
import { DealsPage } from './components/DealsPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { InfoBadge } from './components/InfoNote';
import { BrowserRouter, Link, Route, Routes, useLocation, useParams } from 'react-router';
import { AuthProvider } from './lib/auth';
import { ThemeProvider } from './lib/theme';

/** The calculator, with the figures kept while the person visits another page. */
function CalculatorRoute({
  draft,
  onDraftChange,
}: {
  draft: Draft | undefined;
  onDraftChange: (draft: Draft) => void;
}) {
  return (
    <>
      <h1 className="mb-4 text-4xl font-semibold">Does this property deal work?</h1>
      <ErrorBoundary area="calculator">
        <CalculatorPage {...(draft ? { initial: draft } : {})} onDraftChange={onDraftChange} />
      </ErrorBoundary>
    </>
  );
}

/** Opens the saved deal named in the address. */
function OpenedDeal() {
  const { id } = useParams();
  return (
    <ErrorBoundary area="deal">
      <DealRoute id={id ?? ''} />
    </ErrorBoundary>
  );
}

/** Compares the two saved deals named in the address. */
function ComparedDeals() {
  const { a, b } = useParams();
  return (
    <ErrorBoundary area="comparison">
      <ComparePage a={a ?? ''} b={b ?? ''} />
    </ErrorBoundary>
  );
}

/** Shown for an address with nothing behind it. */
function NotFound() {
  return (
    <>
      <h1 className="mb-4 text-4xl font-semibold">Page not found</h1>
      <p>
        There is nothing at this address.{' '}
        <Link to="/" className="font-medium text-brand-link underline">
          Go to the calculator
        </Link>
      </p>
    </>
  );
}

/** Starts the next page at the top, as a full page load would. */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

/** The whole page: skip link, header, the current page and a footer note. */
export function App() {
  // Kept here, above the pages, so the figures survive a visit to another page.
  const [draft, setDraft] = useState<Draft | undefined>(undefined);
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <div className="min-h-screen bg-canvas text-ink">
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:bg-surface focus:p-2"
            >
              Skip to the content
            </a>
            <ScrollToTop />
            <Header />
            <main id="main" className="mx-auto max-w-6xl px-4 py-6">
              <Routes>
                <Route
                  path="/"
                  element={<CalculatorRoute draft={draft} onDraftChange={setDraft} />}
                />
                <Route path="/sign-in" element={<AccountPage mode="login" />} />
                <Route path="/register" element={<AccountPage mode="register" />} />
                <Route path="/deals" element={<DealsPage />} />
                <Route path="/deals/:id" element={<OpenedDeal />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/properties" element={<PropertiesPage />} />
                <Route path="/compare/:a/:b" element={<ComparedDeals />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </main>
            <footer className="mx-auto flex max-w-6xl items-start gap-2 px-4 pb-8 text-sm text-ink-soft">
              <InfoBadge className="mt-0.5" />
              <p>
                RandFolio is a calculator, not financial advice. Transfer duty follows the SARS
                rates; attorney and Deeds Office costs are estimates.
              </p>
            </footer>
          </div>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
