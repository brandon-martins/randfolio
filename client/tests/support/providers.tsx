import type { ReactNode } from 'react';
import { AuthProvider } from '../../src/lib/auth';
import { RouterProvider } from '../../src/lib/router';

/** The router and account state a page needs when it is rendered without the whole app. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <RouterProvider>
      <AuthProvider>{children}</AuthProvider>
    </RouterProvider>
  );
}
