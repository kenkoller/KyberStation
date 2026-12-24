/** @vitest-environment jsdom */
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { BladeConfig } from '@kyberstation/engine';
import { ALL_PRESETS } from '@kyberstation/presets';
import { CostBadge } from '@/components/editor/output/CostBadge';
import { CostPage } from '@/components/editor/output/CostPage';
import { costOfDesigns, costOfEach, firmwareSpace, kilobytes, routesOf, withoutLayer, withoutReaction, withoutRoute } from '@/lib/firmwareCost';
import { addConfigToQueue } from '@/lib/addToQueue';
import { newReaction } from '@/lib/composition';
import { PHASE_SETS, phaseTabs, withPhaseSet } from '@/lib/phases';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

const reaction = newReaction();
const withReaction: BladeConfig = { ...DEFAULT_CONFIG, reactions: [reaction] };

beforeEach(() => useBladeStore.setState({ config: withReaction }));
afterEach(cleanup);

describe('firmware space', () => {
  it('takes a part out without touching the rest', () => {
    const binding = { id: 'b', source: 'swing', target: 'shimmer' };
    const config = {
      ...withReaction,
      layers: [{ id: 'l' }, { id: 'm' }],
      modulation: { version: 1, bindings: [binding] },
    } as unknown as BladeConfig;
    expect(withoutLayer(config, 'l').layers).toEqual([{ id: 'm' }]);
    expect(withoutReaction(config, reaction.id).reactions).toEqual([]);
    expect(routesOf(withoutRoute(config, 'b'))).toEqual([]);
    expect(routesOf(config)).toHaveLength(1);
  });

  it('compares with the room on the board', () => {
    const v3 = firmwareSpace([DEFAULT_CONFIG], DEFAULT_CONFIG, {});
    expect(v3.limit).toBe(507_904);
    expect(v3.verdict).toBe('fits');
    expect(firmwareSpace([DEFAULT_CONFIG], DEFAULT_CONFIG, { boardName: 'Proffie V2' }).limit).toBe(262_144);
    const many = ALL_PRESETS.slice(0, 80).map((p) => ({ ...DEFAULT_CONFIG, ...p.config }));
    const full = firmwareSpace(many, DEFAULT_CONFIG, { boardName: 'Proffie V2' });
    expect(full.verdict).toBe('over');
    expect(costOfEach(many.slice(0, 3), {})).toHaveLength(3);
  });

  it('counts a style for each blade, and the same code only once', () => {
    const styles = (setup: Parameters<typeof firmwareSpace>[2]['setup'], config = DEFAULT_CONFIG) => firmwareSpace([config], config, { setup }).styles;
    const one = styles(undefined);
    expect(styles({ layout: { shape: 'staff' } })).toBe(one);
    expect(styles({ crystal: { leds: 5 } })).toBe(one);
    expect(styles({ crystal: { leds: 5 } }, { ...DEFAULT_CONFIG, crystal: { look: 'breathe' } })).toBeGreaterThan(one);
    expect(styles({ layout: { shape: 'staff' } }, { ...DEFAULT_CONFIG, otherBlades: { color: { r: 255, g: 0, b: 0 } } })).toBeGreaterThan(one);
    const fire = { look: { ...DEFAULT_CONFIG, style: 'fire' } };
    const guard = { layout: { shape: 'crossguard' as const, otherLeds: 20 } };
    const both = styles(guard, { ...DEFAULT_CONFIG, otherBlades: { own: [fire] } });
    expect(both).toBeGreaterThan(one);
    expect(styles(guard, { ...DEFAULT_CONFIG, otherBlades: { own: [fire, { look: { ...DEFAULT_CONFIG, style: 'aurora' } }] } })).toBeGreaterThan(both);
    // A saber with one blade doesn't get them.
    expect(styles(undefined, { ...DEFAULT_CONFIG, otherBlades: { own: [fire] } })).toBe(one);
  });

  it('counts the blades somebody added, not those the maker’s firmware has', () => {
    const space = (chassis: Parameters<typeof firmwareSpace>[2]) => firmwareSpace([DEFAULT_CONFIG], DEFAULT_CONFIG, chassis);
    const guard = { layout: { shape: 'crossguard' as const, otherLeds: 12 } };
    expect(space({ setup: { layout: { shape: 'staff' } } }).base - space({}).base).toBe(1900);
    expect(space({ setup: guard }).base - space({}).base).toBe(3800);
    expect(space({ setup: guard }).margin).toBeGreaterThan(space({}).margin);
    const gray = { hardwareProfileId: '89sabers-v3.9-bt' };
    expect(space({ ...gray, setup: { crystal: { leds: 30 } } }).base).toBe(space(gray).base);
  });

  it('counts the menu that Edit Mode needs', () => {
    const chassis = { hardwareProfileId: '89sabers-v3.9' };
    expect(firmwareSpace([DEFAULT_CONFIG], DEFAULT_CONFIG, chassis, true).base)
      .toBeGreaterThan(firmwareSpace([DEFAULT_CONFIG], DEFAULT_CONFIG, chassis).base + 5_000);
  });

  it('counts a screen in the hilt', () => {
    const base = (chassis: Parameters<typeof firmwareSpace>[2]) => firmwareSpace([DEFAULT_CONFIG], DEFAULT_CONFIG, chassis).base;
    expect(base({ screen: true })).toBeGreaterThan(base({}) + 5_000);
    // This one comes with a screen.
    const own = { hardwareProfileId: 'sabertrio-standard' };
    expect(base({ ...own, screen: true })).toBe(base(own));
  });

  it('writes sizes short', () => {
    expect([kilobytes(20), kilobytes(640), kilobytes(12_400)]).toEqual(['0 KB', '0.6 KB', '12 KB']);
  });
});

describe('cost of a part', () => {
  it('shows next to it', () => {
    render(<CostBadge id={reaction.id} without={withoutReaction} />);
    expect(screen.getByText(/^\d+(\.\d)? KB$/)).toBeTruthy();
    expect(costOfDesigns([withReaction])).toBeGreaterThan(costOfDesigns([DEFAULT_CONFIG]));
  });

  it('is not shown while your own code drives the blade', () => {
    useBladeStore.setState({ config: { ...withReaction, importedRawCode: 'StylePtr<Red>()' } });
    const { container } = render(<CostBadge id={reaction.id} without={withoutReaction} />);
    expect(container.textContent).toBe('');
  });
});

describe('What it costs', () => {
  it('counts the presets waiting for the saber, as the export does', () => {
    addConfigToQueue({ ...DEFAULT_CONFIG, style: 'fire' });
    addConfigToQueue(DEFAULT_CONFIG);
    render(<CostPage />);
    expect(screen.getByText(/^Your preset list of 2/)).toBeTruthy();
    expect(screen.getByLabelText('Presets by firmware space').children).toHaveLength(2);
    useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  });

  it('gives each other phase its own row', () => {
    useBladeStore.setState({ config: withPhaseSet({ ...DEFAULT_CONFIG }, PHASE_SETS[0]!) });
    render(<CostPage />);
    const rows = [...screen.getByLabelText('Parts of this design by firmware space').children].map((row) => row.textContent!);
    const others = phaseTabs(useBladeStore.getState().config).filter((t) => !t.current);
    expect(rows.filter((r) => r.startsWith('Phase: '))).toHaveLength(others.length);
    for (const row of rows) expect(row).toMatch(/[1-9]\d*(\.\d)? KB$|0\.[1-9] KB$/);
  });

  it('gives firmware, battery and card, with the margin and what is assumed', async () => {
    render(<CostPage />);
    expect(screen.getByText(/give or take/)).toBeTruthy();
    expect(screen.getByText(/^Reaction: /)).toBeTruthy();
    expect(screen.getByLabelText('SD card size')).toBeTruthy();
    expect(screen.getByText(/Assumes 20 mA/)).toBeTruthy();
    await waitFor(() => expect(screen.getByText(/with the blade lit/)).toBeTruthy(), { timeout: 20_000 });
  }, 25_000);
});
