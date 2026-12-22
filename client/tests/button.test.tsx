import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from '../src/components/Button';

describe('button hover states', () => {
  it('turns a delete button red when pointed at', () => {
    render(<Button variant="danger-quiet">Delete</Button>);
    const button = screen.getByRole('button', { name: 'Delete' });
    expect(button).toHaveClass('hover:bg-danger-soft', 'hover:text-danger-strong');
    expect(button).not.toHaveClass('hover:bg-surface-hover');
  });

  it('shades a secondary button darker when pointed at', () => {
    render(<Button variant="secondary">Cancel</Button>);
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveClass('hover:bg-surface-hover');
  });

  it('fades between states, and not for people who ask for less motion', () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toHaveClass(
      'transition-colors',
      'motion-reduce:transition-none',
    );
  });
});
