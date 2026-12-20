import type { ReactNode } from 'react';
import { BrowserRouter } from 'react-router';
import { AuthProvider } from '../../src/lib/auth';
import { ThemeProvider } from '../../src/lib/theme';

/** The router and account state a page needs when it is rendered without the whole app. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>{children}</AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
