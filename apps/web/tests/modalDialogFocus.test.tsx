// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useModalDialog } from '@/hooks/useModalDialog';

function Dialog({ ready, onClose }: { ready: boolean; onClose: () => void }) {
  const { dialogRef } = useModalDialog<HTMLDivElement>({ isOpen: true, onClose });
  return (
    <div ref={dialogRef} role="dialog">
      <button type="button">First choice</button>
      <button type="button" data-autofocus disabled={!ready}>Use it</button>
    </div>
  );
}

afterEach(cleanup);

it('puts the focus on the main button', () => {
  render(<Dialog ready onClose={() => {}} />);
  expect(document.activeElement?.textContent).toBe('Use it');
});

it('moves the focus into the dialog and closes on Escape while the main button is off', () => {
  const onClose = vi.fn();
  render(<Dialog ready={false} onClose={onClose} />);
  expect(document.activeElement).toBe(screen.getByText('First choice'));
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledOnce();
});
