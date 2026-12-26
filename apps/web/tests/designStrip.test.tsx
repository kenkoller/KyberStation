// @vitest-environment jsdom
// The row under the blade in Advanced, the Fine tuning page, and the small
// windows both the row and the View button open.

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeAll, beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { DesignStrip } from '@/components/editor/quick/DesignStrip';
import { colorNameOf, QUICK_COLORS } from '@/components/editor/quick/QuickColorChips';
import { FineTuningPage } from '@/components/editor/tuning/FineTuningPage';
import { RouteTargets } from '@/components/editor/tuning/RouteTargets';
import { ViewMenu } from '@/components/layout/ViewMenu';
import { PARAM_GROUPS, TUNING_GROUPS } from '@/lib/quickSliders';
import { whyNoRoute } from '@/lib/routing';
import { useBladeLookStore } from '@/stores/bladeLookStore';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { useUIStore } from '@/stores/uiStore';

const config = () => useBladeStore.getState().config;
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
  Element.prototype.scrollIntoView = () => {};
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
});
beforeEach(() => {
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  useBladeStore.setState({ config: { ...DEFAULT_CONFIG, baseColor: { r: 0, g: 60, b: 255 } } });
  useUIStore.setState({ activeSection: 'hardware', activeColorChannel: 'baseColor' });
});
afterEach(cleanup);

describe('the row under the blade', () => {
  it('says what the blade is made of', () => {
    render(<DesignStrip />);
    const row = screen.getByRole('toolbar', { name: 'This blade' });
    for (const [part, value] of [['Color', 'Blue'], ['Style', 'Stable'], ['Ignition', 'Standard'], ['Fine tuning', 'None']]) {
      expect(within(row).getByRole('button', { name: new RegExp(`${part}.*${value}`) }), part).toBeTruthy();
    }
  });

  it('changes a color without leaving the page', () => {
    render(<DesignStrip />);
    press('Change the color here');
    press('Clash');
    press('Set clash color to Red');
    expect(config().clashColor).toEqual(QUICK_COLORS.find((c) => c.id === 'red')!.rgb);
    expect(config().baseColor).toEqual({ r: 0, g: 60, b: 255 });
    expect(useUIStore.getState().activeSection).toBe('hardware');
    press('Everything about color');
    expect(useUIStore.getState().activeSection).toBe('color');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('counts the sliders someone moved', () => {
    useBladeStore.getState().updateConfig({ noiseIntensity: 40, emitterFlare: 20 });
    render(<DesignStrip />);
    expect(screen.getByRole('button', { name: /Fine tuning.*2 sliders/ })).toBeTruthy();
  });

  it('says so when code drives the blade, instead of offering what does nothing', () => {
    useBladeStore.getState().updateConfig({ importedRawCode: 'Blue' });
    render(<DesignStrip />);
    expect(screen.queryByRole('toolbar', { name: 'This blade' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Use the controls' })).toBeTruthy();
  });
});

describe('its small windows', () => {
  it('close on Escape and give the focus back', () => {
    render(<DesignStrip />);
    const button = screen.getByRole('button', { name: 'Change the color here' });
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Color' }), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('close on a press elsewhere, and there is never more than one', () => {
    render(<><DesignStrip /><ViewMenu className="" /></>);
    press('Change the color here');
    press(/^View/);
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByRole('dialog', { name: 'View' })).toBeTruthy();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('View has the look of the blade and what is shown', () => {
    render(<ViewMenu className="" />);
    press(/^View/);
    press('To the eye');
    expect(useBladeLookStore.getState().look).toBe('eye');
    press('On camera');
    expect(useBladeLookStore.getState().look).toBe('camera');
    const before = useUIStore.getState().showGrid;
    fireEvent.click(screen.getByRole('checkbox', { name: 'Ruler in inches' }));
    expect(useUIStore.getState().showGrid).toBe(!before);
  });
});

describe('Fine tuning', () => {
  it('shows every slider at once, each of them once', () => {
    render(<FineTuningPage />);
    const shown = TUNING_GROUPS.flatMap((g) => g.params.map((p) => p.key));
    expect(new Set(shown).size).toBe(shown.length);
    for (const { key } of PARAM_GROUPS.flatMap((g) => g.params)) expect(shown).toContain(key);
    for (const group of TUNING_GROUPS) {
      const card = screen.getByRole('region', { name: group.label });
      for (const p of group.params) expect(within(card).getAllByText(p.label).length, p.label).toBeGreaterThan(0);
    }
  });

  it('resets one card, or all of them', () => {
    useBladeStore.getState().updateConfig({ noiseIntensity: 40, tipLength: 30 });
    render(<FineTuningPage />);
    fireEvent.click(within(screen.getByRole('region', { name: 'Noise & Texture' })).getByRole('button', { name: 'Reset 1' }));
    expect(config().noiseIntensity ?? 0).toBe(0);
    expect(config().tipLength).toBe(30);
    fireEvent.click(screen.getByRole('button', { name: /^Reset all 1/ }));
    expect(config().tipLength).not.toBe(30);
  });

  it('Live sliders lists every slider a source can move, and no other', () => {
    render(<RouteTargets />);
    const live = [...new Set(TUNING_GROUPS.flatMap((g) => g.params).filter((p) => p.type === 'slider' && whyNoRoute(p.key) === null).map((p) => p.key))];
    expect(live.length).toBeGreaterThan(5);
    expect(screen.getAllByRole('slider')).toHaveLength(live.length);
  });
});

it('names a color in a word', () => {
  for (const { name, rgb } of QUICK_COLORS) expect(colorNameOf(rgb)).toBe(name);
  expect(colorNameOf({ r: 255, g: 0, b: 150 })).toBe('Pink');
  expect(colorNameOf({ r: 0, g: 0, b: 0 })).toBe('Black');
});
