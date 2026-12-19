import { CalculatorPage } from './components/CalculatorPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';

/** The whole page: skip link, header, the calculator and a footer note. */
export function App() {
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:bg-white focus:p-2"
      >
        Skip to the calculator
      </a>
      <Header />
      <main id="main" className="mx-auto max-w-6xl px-4 py-6">
        <h1 className="mb-4 text-3xl font-bold">Does this property deal work?</h1>
        <ErrorBoundary area="calculator">
          <CalculatorPage />
        </ErrorBoundary>
      </main>
      <footer className="mx-auto max-w-6xl px-4 pb-8 text-sm text-slate-800">
        Randfolio is a calculator, not financial advice. Transfer duty follows the SARS rates;
        attorney and Deeds Office costs are estimates.
      </footer>
    </div>
  );
}
