// @vitest-environment jsdom
//
// Advanced: each page has one way in. The row under the blade opens the pages
// about the look of the blade, the sidebar the others, and one menu holds what
// people need now and then.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {} }) }));

import { useTransitionTab } from '@/components/editor/ignition-retraction/tabState';
import { EffectsPinDropdown } from '@/components/editor/EffectsPinDropdown';
import { FineTuningPage } from '@/components/editor/tuning/FineTuningPage';
import { DesignStrip } from '@/components/editor/quick/DesignStrip';
import { MobileSidebarDrawer } from '@/components/layout/MobileSidebarDrawer';
import { MoreMenu } from '@/components/layout/MoreMenu';
import { Sidebar } from '@/components/layout/Sidebar';
import { rowPages } from '@/lib/rowPages';
import { SECTION_HELP } from '@/lib/sectionHelp';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';

const ROW = rowPages({ proffie: true, driven: false });
const button = (name: string | RegExp) => screen.getByRole('button', { name });

beforeEach(() => {
  useBladeStore.setState({ config: structuredClone(DEFAULT_CONFIG) });
  useUIStore.setState({ activeSection: 'blade-style' });
  useTransitionTab.setState({ tab: 'ignition' });
});
afterEach(cleanup);

describe('one way to each page', () => {
  it('leaves the pages of the row out of the sidebar beside it', () => {
    render(<Sidebar withRow />);
    for (const id of ROW) expect(screen.queryByRole('button', { name: SECTION_HELP[id].label })).toBeNull();
    expect(button('Combat Effects')).toBeTruthy();
  });

  it('keeps them where there is no row: on a phone, and while code drives the blade', () => {
    const { unmount } = render(<Sidebar />);
    for (const id of ROW) expect(button(SECTION_HELP[id].label)).toBeTruthy();
    unmount();
    useBladeStore.setState({ config: { ...DEFAULT_CONFIG, importedRawCode: 'Red' } });
    render(<Sidebar withRow />);
    for (const id of ROW) expect(button(SECTION_HELP[id].label)).toBeTruthy();
  });

  it('opens each of them from the row, on the right half for ignition and retraction', () => {
    render(<DesignStrip />);
    const row = within(screen.getByRole('toolbar', { name: 'This blade' }));
    fireEvent.click(row.getByRole('button', { name: /^Retraction/ }));
    expect(useUIStore.getState().activeSection).toBe('ignition-retraction');
    expect(useTransitionTab.getState().tab).toBe('retraction');
    expect(row.getByRole('button', { name: /^Retraction/ }).getAttribute('aria-current')).toBe('page');
    expect(row.getByRole('button', { name: /^Ignition/ }).getAttribute('aria-current')).toBeNull();
    for (const [name, id] of [[/^Color/, 'color'], [/^Style/, 'blade-style'], [/^Ignition/, 'ignition-retraction'], [/^Fine tuning/, 'fine-tuning']] as const) {
      fireEvent.click(row.getByRole('button', { name }));
      expect(useUIStore.getState().activeSection).toBe(id);
    }
  });
});

describe('the keyboard', () => {
  it('stops at the sidebar once and goes through it with the arrow keys', () => {
    useUIStore.setState({ activeSection: 'layer-compositor' });
    render(<Sidebar withRow />);
    const stops = screen.getAllByRole('button').concat(screen.getAllByRole('link')).filter((el) => el.tabIndex === 0);
    expect(stops.map((el) => el.textContent)).toEqual(['Layers']);
    stops[0]!.focus();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement?.textContent).toBe('Phases');
    fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    expect(document.activeElement?.textContent).toContain('My blades and gallery');
  });

  it('skips the closed menu of a phone', () => {
    const { container, rerender } = render(<MobileSidebarDrawer open={false} onClose={() => {}} />);
    const panel = container.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(panel.inert).toBe(true);
    rerender(<MobileSidebarDrawer open onClose={() => {}} />);
    expect(panel.inert).toBe(false);
  });
});

describe('the menu', () => {
  const menu = (compact = false) => {
    const called: string[] = [];
    const sound = { on: false, label: 'Sound off', title: '', press: () => called.push('sound'), dialog: null };
    render(
      <MoreMenu className="" onSettings={() => called.push('settings')} onSetUp={() => called.push('set up')}
        onShortcuts={compact ? undefined : () => called.push('shortcuts')} compact={compact ? { sound } : undefined} />,
    );
    fireEvent.click(button('More'));
    return called;
  };

  it('holds settings, theme, shortcuts, guides and setup behind one button', () => {
    const called = menu();
    expect(button('Theme')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Guides/ }).getAttribute('href')).toContain('/docs');
    fireEvent.click(button(/^Keyboard shortcuts/));
    fireEvent.click(button('More'));
    fireEvent.click(button('Set up my saber'));
    fireEvent.click(button('More'));
    fireEvent.click(button('Settings'));
    expect(called).toEqual(['shortcuts', 'set up', 'settings']);
  });

  it('also holds what a phone has no room for', () => {
    const called = menu(true);
    for (const name of ['Redo', /^History/, 'Share', 'Pause the blade', /^Speed of the blade/, 'Blade on the full screen', /^Help/]) expect(button(name)).toBeTruthy();
    fireEvent.click(button('Turn the sound on'));
    expect(called).toEqual(['sound']);
    expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
  });
});

describe('all effects', () => {
  it('plays an effect by its name, and gives it a button with the box', () => {
    useBladeStore.setState({ isOn: true });
    useUIStore.setState({ pinnedEffects: ['clash'] });
    const played: string[] = [];
    render(<EffectsPinDropdown onToggle={(effect) => played.push(effect)} triggerHandler={() => {}} releaseHandler={() => {}} />);
    fireEvent.click(button(/More/));
    fireEvent.click(button(/^Force/));
    expect(played).toEqual(['force']);
    expect(useUIStore.getState().pinnedEffects).toEqual(['clash']);
    fireEvent.click(screen.getByRole('checkbox', { name: 'A button for Force' }));
    expect(useUIStore.getState().pinnedEffects).toEqual(['clash', 'force']);
  });
});

describe('fine tuning', () => {
  it('starts with the groups in use, and stays put while a slider moves', () => {
    const groups = () => [...document.querySelectorAll('[data-testid="fine-tuning"] section')].map((g) => g.getAttribute('aria-label'));
    const { unmount } = render(<FineTuningPage />);
    const usual = groups();
    act(() => useBladeStore.getState().updateConfig({ tipLength: 0.4 }));
    expect(groups()).toEqual(usual);
    unmount();
    render(<FineTuningPage />);
    expect(groups()[0]).toBe('Tip & Emitter');
    expect(groups().slice().sort()).toEqual(usual.slice().sort());
  });
});
