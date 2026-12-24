// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LOOK_EFFECTS } from '@kyberstation/codegen';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EffectComparisonPanel } from '@/components/editor/EffectComparisonPanel';
import * as strips from '@/lib/blade/effectStrip';
import { withLook } from '@/lib/effectLooks';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';

let onScreen = true;
const still = vi.spyOn(strips, 'stillOf');
const round = vi.spyOn(strips.EffectStrip.prototype, 'advance');

beforeEach(() => {
  onScreen = true;
  vi.clearAllMocks();
  vi.stubGlobal('IntersectionObserver', class {
    constructor(private seen: (entries: Array<{ isIntersecting: boolean }>) => void) {}
    observe() { this.seen([{ isIntersecting: onScreen }]); }
    disconnect() {}
  });
  useBladeStore.setState({ config: withLook(DEFAULT_CONFIG, 'clash', 'fracture') });
  useUIStore.setState({ showEffectComparison: true, isPaused: false, combatEffect: 'clash', activeSection: 'color' });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

/** Long enough for the stills to be drawn, or for a few frames. */
const wait = () => act(() => new Promise<void>((done) => setTimeout(done, 250)));
const row = (name: RegExp) => screen.getByRole('button', { name });

describe('Effects side by side', () => {
  it('names each effect with its look, and draws one still each', () => {
    render(<EffectComparisonPanel />);
    expect(row(/^Clash\s*Fracture$/)).toBeTruthy();
    expect(row(/^Blast\s*Plain$/)).toBeTruthy();
    expect(new Set(still.mock.calls.map(([, effect]) => effect))).toEqual(new Set(LOOK_EFFECTS));
  });

  it('opens the effect on its page', () => {
    render(<EffectComparisonPanel />);
    fireEvent.click(row(/^Swing/));
    expect(useUIStore.getState()).toMatchObject({ combatEffect: 'swing', activeSection: 'combat-effects' });
  });

  it('plays only the strip that has the focus', async () => {
    render(<EffectComparisonPanel />);
    await wait();
    round.mockClear();
    fireEvent.focus(row(/^Lockup/));
    await wait();
    const playing = new Set(round.mock.contexts.map((strip) => (strip as strips.EffectStrip).effect));
    expect([...playing]).toEqual(['lockup']);
  });

  it('does nothing off screen, and stands still while paused', async () => {
    onScreen = false;
    const { unmount } = render(<EffectComparisonPanel />);
    fireEvent.click(row(/^Play all/));
    await wait();
    expect(still).not.toHaveBeenCalled();
    expect(round).not.toHaveBeenCalled();
    unmount();

    onScreen = true;
    useUIStore.setState({ isPaused: true });
    render(<EffectComparisonPanel />);
    await wait();
    round.mockClear();
    fireEvent.focus(row(/^Clash/));
    await wait();
    expect(round).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Play all' })).toBeNull();
  });
});
