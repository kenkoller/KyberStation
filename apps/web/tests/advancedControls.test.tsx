// @vitest-environment jsdom
// Small controls of the Advanced editor: each one does what its text says.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateStyleCode } from '@kyberstation/codegen';

vi.mock('@/lib/uiSounds', () => ({ playUISound: () => {} }));

import { CombatEffectsColumnB } from '@/components/editor/combat-effects/CombatEffectsColumnB';
import { ImportStatusBanner } from '@/components/editor/ImportStatusBanner';
import { SettingsModal } from '@/components/layout/SettingsModal';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { REGION_LIMITS, useUIStore } from '@/stores/uiStore';

const config = () => useBladeStore.getState().config;
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
  useBladeStore.setState({ config: { ...DEFAULT_CONFIG } });
});
afterEach(cleanup);

describe('White-hot clashes', () => {
  it.each(['clash', 'unstableKylo'] as const)('can be set on the %s page and reaches the code', (id) => {
    const before = generateStyleCode(config());
    render(<CombatEffectsColumnB selectedId={id} />);
    const box = screen.getByRole('checkbox', { name: /White-hot clashes/ });
    fireEvent.click(box);
    expect(generateStyleCode(config())).toMatch(/SimpleClashL<\s*White,\s*60/);
    fireEvent.click(box);
    expect(generateStyleCode(config())).toBe(before);
  });
});

describe('Convert to Native', () => {
  const importStyle = (style: string) =>
    useBladeStore.setState({
      config: {
        ...DEFAULT_CONFIG,
        importedRawCode: generateStyleCode({ ...DEFAULT_CONFIG, style }, { comments: false }),
        importedAt: 1,
      },
    });

  it('asks first when the style would be lost, and does nothing on Keep', () => {
    importStyle('duality');
    render(<ImportStatusBanner />);
    press(/^Convert imported code/);
    expect(screen.getByRole('alert').textContent).toMatch(/loses parts of this style.*AlphaL/);
    press('Keep the original code');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(config().importedRawCode).toBeTruthy();
    press(/^Convert imported code/);
    press('Convert anyway');
    expect(config().importedRawCode).toBeUndefined();
  });

  it('converts at once when nothing changes', () => {
    importStyle(DEFAULT_CONFIG.style);
    render(<ImportStatusBanner />);
    press(/^Convert imported code/);
    expect(config().importedRawCode).toBeUndefined();
  });
});

describe('Settings on a computer', () => {
  it('has contrast, color blindness, motion and text size', () => {
    render(<SettingsModal isOpen onClose={() => {}} />);
    press('Easier to see');
    fireEvent.click(screen.getByRole('switch', { name: /High Contrast/ }));
    fireEvent.change(screen.getByRole('combobox', { name: /Colorblind/ }), { target: { value: 'tritanopia' } });
    fireEvent.change(screen.getByRole('slider', { name: /Font size/ }), { target: { value: '1.2' } });
    expect(screen.getByRole('switch', { name: /Reduced Motion/ })).toBeTruthy();
    expect(useAccessibilityStore.getState()).toMatchObject({ highContrast: true, colorblindMode: 'tritanopia', fontScale: 1.2 });
    useAccessibilityStore.getState().reset();
  });

  it('resets the panel sizes the editor really uses', () => {
    useUIStore.getState().setInspectorWidth(500);
    render(<SettingsModal isOpen onClose={() => {}} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Advanced' }));
    press('Layout');
    press('Reset');
    expect(useUIStore.getState().inspectorWidth).toBe(REGION_LIMITS.inspectorWidth.default);
    expect(JSON.parse(localStorage.getItem('kyberstation-ui-layout')!).inspectorWidth).toBe(400);
  });

  it('no longer shows switches that did nothing', () => {
    render(<SettingsModal isOpen onClose={() => {}} />);
    press('Display');
    expect(screen.queryByText(/FPS Counter|Default Visualization Layers|Saved Layouts/)).toBeNull();
  });
});
