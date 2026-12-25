import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { installFakeApi } from './support/fakeApi';

// The default wait of one second for something to appear is too short on a slow or busy computer,
// where a page change can take longer than that to draw. Waits end as soon as the thing appears, so
// a longer limit costs nothing when the computer is fast.
configure({ asyncUtilTimeout: 30_000 });

// Every test starts signed out, on the calculator, with a fake API standing in for the server.
beforeEach(() => {
  window.history.pushState(null, '', '/');
  installFakeApi();
  // jsdom has no scrolling; the app scrolls to the top on every page change.
  window.scrollTo = vi.fn();
});

// Testing Library only cleans up on its own when the test runner exposes globals.
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
