import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { installFakeApi } from './support/fakeApi';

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
