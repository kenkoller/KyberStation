// @vitest-environment jsdom
// Settings is one open page: nothing in it waits behind a row or a tab.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KeyboardShortcutsModal } from '@/components/layout/KeyboardShortcutsModal';
import { SettingsModal } from '@/components/layout/SettingsModal';
import { useUIStore } from '@/stores/uiStore';

const none = () => {};
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

describe('Settings', () => {
  it('shows everything at once, under headings you can jump to', () => {
    render(<SettingsModal isOpen onClose={none} onShortcuts={none} />);
    const dialog = screen.getByRole('dialog', { name: 'Settings' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.querySelectorAll('[aria-expanded], [role="tab"], details')).toHaveLength(0);

    const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(headings).toEqual(['Look', 'Easier to see', 'Preview', 'Keyboard', 'Pages', 'Feedback']);
    const jumps = within(screen.getByRole('navigation', { name: 'Parts of the settings' })).getAllByRole('button');
    expect(jumps.map((b) => b.textContent)).toEqual(headings);

    fireEvent.click(jumps[2]!);
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Preview' }));
    expect(jumps[2]!.getAttribute('aria-current')).toBe('true');
  });

  it('opens the shortcuts only after it has closed, and has no button when nobody can open them', () => {
    const calls: string[] = [];
    const { rerender } = render(<SettingsModal isOpen onClose={() => calls.push('close')} onShortcuts={() => calls.push('shortcuts')} />);
    fireEvent.click(button('Keyboard shortcuts'));
    expect(calls).toEqual(['close', 'shortcuts']);
    rerender(<SettingsModal isOpen onClose={none} />);
    expect(screen.queryByRole('button', { name: 'Keyboard shortcuts' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Keyboard' })).toBeNull();
  });

  it('names the theme, and leaves the choosing to the theme window', async () => {
    useUIStore.getState().setCanvasTheme('deep-space');
    render(<SettingsModal isOpen onClose={none} />);
    expect(screen.getByText('Deep Space')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Themes' })).toBeNull();
    fireEvent.click(button('Change the theme'));
    const themes = await screen.findByRole('dialog', { name: 'Theme' });
    const tatooine = within(themes).getByRole('button', { name: 'Tatooine' });
    tatooine.focus();
    fireEvent.click(tatooine);
    expect(document.activeElement).toBe(tatooine);
    fireEvent.click(within(themes).getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Theme' })).toBeNull());
    expect(within(screen.getByRole('dialog', { name: 'Settings' })).getByText('Tatooine')).toBeTruthy();
  });

  it('asks for the time only while long effects end by themselves', () => {
    render(<SettingsModal isOpen onClose={none} />);
    expect(screen.queryByRole('slider', { name: 'End after' })).toBeNull();
    fireEvent.click(screen.getByRole('switch', { name: 'Long effects end by themselves' }));
    expect(screen.getByRole('slider', { name: 'End after' })).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'Long effects end by themselves' }));
  });

  it('is not there while closed', () => {
    const { container } = render(<SettingsModal isOpen={false} onClose={none} />);
    expect(container.childElementCount).toBe(0);
  });
});

it.each([['Settings', SettingsModal], ['Keyboard shortcuts', KeyboardShortcutsModal]] as const)('%s: the focus stays where it is when the page behind changes', (_, Dialog) => {
  const { rerender } = render(<Dialog isOpen onClose={() => {}} />);
  const inside = document.createElement('button');
  screen.getByRole('dialog').append(inside);
  inside.focus();
  // Every change of the editor hands over another function.
  rerender(<Dialog isOpen onClose={() => {}} />);
  expect(document.activeElement).toBe(inside);
});
