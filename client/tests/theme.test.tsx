import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { THEME_STORAGE_KEY, readPreference, resolveTheme } from '../src/lib/theme';

/** Makes the device report a colour scheme, and lets a test change it later. */
function device(dark: boolean) {
  const listeners = new Set<() => void>();
  const state = { dark };
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query.includes('prefers-color-scheme: dark') ? state.dark : false,
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    })),
  );
  return {
    change(next: boolean) {
      state.dark = next;
      listeners.forEach((listener) => {
        listener();
      });
    },
  };
}

afterEach(() => {
  window.localStorage.clear();
  document.documentElement.classList.remove('dark');
});

const isDark = () => document.documentElement.classList.contains('dark');

describe('the theme switch', () => {
  it('follows a light device by default and marks "Match device" as chosen', async () => {
    device(false);
    render(<App />);
    expect(await screen.findByRole('button', { name: 'Match device' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(isDark()).toBe(false);
  });

  it('follows a dark device by default, and a change of the device while the page is open', async () => {
    const screenSetting = device(true);
    render(<App />);
    await screen.findByRole('group', { name: 'Colour theme' });
    expect(isDark()).toBe(true);
    screenSetting.change(false);
    await vi.waitFor(() => {
      expect(isDark()).toBe(false);
    });
  });

  it('lets a person choose dark on a light device, and remembers it', async () => {
    device(false);
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Dark' }));
    expect(isDark()).toBe(true);
    expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Match device' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('lets a person choose light on a dark device, and going back to the device forgets the choice', async () => {
    device(true);
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Light' }));
    expect(isDark()).toBe(false);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    await userEvent.click(screen.getByRole('button', { name: 'Match device' }));
    expect(isDark()).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it('starts from a saved choice, even against the device', async () => {
    device(true);
    window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
    render(<App />);
    expect(await screen.findByRole('button', { name: 'Light' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(isDark()).toBe(false);
  });

  it('still works when the browser will not store anything', async () => {
    device(false);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Dark' }));
    expect(isDark()).toBe(true);
    vi.restoreAllMocks();
  });
});

describe('the theme helpers', () => {
  it('treat an unknown saved value as "follow the device"', () => {
    device(true);
    window.localStorage.setItem(THEME_STORAGE_KEY, 'purple');
    expect(readPreference()).toBe('system');
    expect(resolveTheme('system')).toBe('dark');
    expect(resolveTheme('light')).toBe('light');
  });
});

describe('the script in index.html that sets the theme before the page paints', () => {
  const html = readFileSync(join(import.meta.dirname, '../index.html'), 'utf8');
  const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1];

  it('exists', () => {
    expect(script).toBeTruthy();
  });

  it.each([
    [null, true, true],
    [null, false, false],
    ['light', true, false],
    ['dark', false, true],
    ['purple', true, true],
  ] as const)(
    'gives the same answer as the app for saved=%s, device dark=%s',
    (saved, dark, expected) => {
      device(dark);
      if (saved) window.localStorage.setItem(THEME_STORAGE_KEY, saved);
      document.documentElement.classList.remove('dark');
      new Function(script!)();
      expect(isDark()).toBe(expected);
      const app = resolveTheme(readPreference());
      expect(app === 'dark').toBe(expected);
    },
  );
});
