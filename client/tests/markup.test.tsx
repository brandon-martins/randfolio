import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { MEMBER, installFakeApi, savedProperty } from './support/fakeApi';

/** Opens the app at a path, the way following a link or reloading the page would. */
function open(path: string) {
  window.history.pushState(null, '', path);
  return render(<App />);
}

/**
 * A description list may hold only terms and descriptions, alone or grouped in a div. Anything else,
 * such as a paragraph, makes screen readers lose their place (Lighthouse flags it).
 */
function badChildren(root: HTMLElement): string[] {
  const bad: string[] = [];
  for (const list of root.querySelectorAll('dl')) {
    for (const child of list.children) {
      const inside = child.tagName === 'DIV' ? [...child.children] : [child];
      for (const part of inside) {
        if (part.tagName !== 'DT' && part.tagName !== 'DD') bad.push(part.tagName);
      }
    }
  }
  return bad;
}

describe('description lists', () => {
  it('hold only terms and descriptions in the calculator results', async () => {
    installFakeApi({ user: MEMBER });
    const { container } = open('/');
    await screen.findByRole('button', { name: 'Log out' });
    expect(container.querySelectorAll('dl').length).toBeGreaterThan(0);
    expect(badChildren(container)).toEqual([]);
  });

  it('hold only terms and descriptions on the dashboard', async () => {
    installFakeApi({ user: MEMBER, properties: [savedProperty()] });
    const { container } = open('/dashboard');
    await screen.findByText('Net monthly cash flow');
    expect(container.querySelectorAll('dl').length).toBeGreaterThan(0);
    expect(badChildren(container)).toEqual([]);
  });
});
