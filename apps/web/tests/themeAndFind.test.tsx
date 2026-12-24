// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandPalette } from '@/components/shared/CommandPalette';
import { FindBox } from '@/components/shared/FindBox';
import { ThemeButton } from '@/components/shared/ThemeButton';
import { ThemePickerPanel } from '@/components/editor/ThemePickerPanel';
import { CANVAS_THEMES } from '@/lib/canvasThemes';
import { EXTENDED_FACTION_THEMES, EXTENDED_LOCATION_THEMES } from '@/lib/extendedThemes';
import { useCommandStore } from '@/stores/commandStore';
import { useUIStore } from '@/stores/uiStore';

beforeEach(() => {
  useUIStore.setState({ canvasTheme: 'deep-space' });
  useCommandStore.setState({ isOpen: false, query: '', commands: new Map() });
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

describe('Find anything', () => {
  it.each([['MacIntel', '⌘K'], ['Win32', 'Ctrl+K']])('on %s shows %s as a hint, not as its name', (platform, key) => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform);
    render(<FindBox />);
    const box = screen.getByRole('button', { name: 'Find anything' });
    expect(box.textContent).toBe(`Find anything${key}`);
  });

  it('opens a search that finds a page and says when there is nothing', () => {
    const run = vi.fn();
    useCommandStore.getState().registerCommand({ id: 'nav:color', group: 'Pages', title: 'Go to Color', run });
    render(<><FindBox /><CommandPalette /></>);
    fireEvent.click(screen.getByRole('button', { name: 'Find anything' }));
    const search = screen.getByRole('combobox');
    fireEvent.change(search, { target: { value: 'zzz' } });
    expect(screen.getByText(/Nothing found/)).toBeTruthy();
    fireEvent.change(search, { target: { value: 'col' } });
    fireEvent.click(screen.getByRole('option', { name: /Go to Color/ }));
    expect(run).toHaveBeenCalled();
  });
});

describe('Theme', () => {
  it('the button opens every theme, and a pick changes the app at once', async () => {
    render(<ThemeButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Theme' }));
    const all = [...CANVAS_THEMES, ...EXTENDED_LOCATION_THEMES, ...EXTENDED_FACTION_THEMES];
    expect((await screen.findByRole('group', { name: 'Themes' })).querySelectorAll('button')).toHaveLength(all.length);
    fireEvent.click(screen.getByRole('button', { name: 'Naboo' }));
    expect(useUIStore.getState().canvasTheme).toBe('naboo');
    expect(screen.getByRole('button', { name: 'Naboo' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('finds a theme by name', () => {
    render(<ThemePickerPanel activeThemeId="deep-space" onSelectTheme={() => {}} />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'hot' } });
    expect(screen.getByRole('group', { name: 'Themes' }).textContent).toBe('Hoth');
  });
});
