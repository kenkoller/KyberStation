// @vitest-environment jsdom
//
// The examples on Reactions, Layers, Phases and Live sliders: what their cards
// say is what the code does, and looking at one changes nothing.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkCode, generateStyleCode } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import { LayersPanel } from '@/components/editor/composition/LayersPanel';
import { PhasesPanel } from '@/components/editor/composition/PhasesPanel';
import { ReactionsPanel } from '@/components/editor/composition/ReactionsPanel';
import { RoutingAB } from '@/components/editor/routing/RoutingAB';
import { validateBladeConfig } from '@/lib/bladeConfigIO';
import { LAYER_EXAMPLES } from '@/lib/examples/layers';
import { LIVE_SLIDER_EXAMPLES } from '@/lib/examples/liveSliders';
import { PHASE_EXAMPLES } from '@/lib/examples/phases';
import { REACTION_EXAMPLES } from '@/lib/examples/reactions';
import { Stage, plainDesign, stillOf, type Example, type Show } from '@/lib/examples/show';
import { CONTROL, explain, nameOf } from '@/lib/help/explain';
import { phaseTabs } from '@/lib/phases';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { takeStepName } from '@/stores/pendingHistory';

const EXAMPLES: ReadonlyArray<readonly [string, Example]> = [
  ...REACTION_EXAMPLES, ...LAYER_EXAMPLES, ...PHASE_EXAMPLES, ...LIVE_SLIDER_EXAMPLES,
].map((e) => [e.name, e] as const);

const code = (c: BladeConfig) => generateStyleCode(c as Parameters<typeof generateStyleCode>[0], { comments: false });
const blade = (r: number, g: number, b: number, more: Partial<BladeConfig> = {}) =>
  plainDesign({ ...DEFAULT_CONFIG, baseColor: { r, g, b }, shimmer: 0, ...more });
const RED = blade(255, 0, 0);
const BLUE = blade(0, 60, 255);
const DESIGNS = [RED, BLUE, blade(0, 255, 30, { style: 'unstable' }), blade(255, 255, 255, { style: 'fire' })];

/** The colors of one LED in every tenth of a second. */
function film(design: BladeConfig, show: Show): number[][] {
  const stage = new Stage(design, show);
  const pictures: number[][] = [];
  while (!stage.over) {
    for (let i = 0; i < 5; i++) stage.step(20);
    pictures.push(Array.from(stage.engine.leds.buffer));
  }
  return pictures;
}
const furthest = (a: number[][], b: number[][]) =>
  Math.max(...a.flatMap((picture, i) => picture.map((v, k) => Math.abs(v - (b[i]?.[k] ?? v)))));
describe.each(EXAMPLES)('%s', (_, example) => {
  it('is complete, valid, and makes code the saber can run', () => {
    expect(example.name).toMatch(/^[A-Z]/);
    expect(example.says).toMatch(/^[A-Z].*\.$/);
    expect(example.show.still).toBeLessThan(example.show.ms);
    expect(example.show.until ?? 0).toBeLessThan(example.show.ms);
    for (const move of example.show.moves) expect(move.at).toBeLessThan(example.show.ms);
    for (const design of DESIGNS) {
      const added = example.on(design);
      expect(validateBladeConfig(added)).toBe(true);
      expect(code(added)).not.toBe(code(design));
      expect(checkCode(code(added)).problems).toEqual([]);
    }
  });

  it('can be seen on its small blade', () => {
    // The same flicker with and without it, so all that differs is the example. Unstable lives by chance.
    const chance = example.name === 'Unstable';
    if (!chance) vi.spyOn(Math, 'random').mockReturnValue(0.8);
    const seen = [RED, BLUE].map((design) => furthest(film(example.on(design), example.show), film(design, example.show)));
    vi.restoreAllMocks();
    // Every blade flickers halfway to white, 128, and the sparks go all the way.
    expect(Math.max(...seen)).toBeGreaterThan(chance ? 180 : 30);
  });
});

describe('what the cards say', () => {
  const reaction = (name: string) => REACTION_EXAMPLES.find((e) => e.name === name)!.make();

  it('names the numbers the reactions have', () => {
    expect(reaction('Third strike')[0]).toMatchObject({ when: 'clashes', amount: 3 });
    expect(reaction('Meditation')[0]).toMatchObject({ when: 'still', amount: 4 });
    expect(reaction('Frozen while still')[0]).toMatchObject({ when: 'still', amount: 3 });
    expect(reaction('Low battery warning')[0]).toMatchObject({ when: 'battery', amount: 20 });
    const crack = reaction('Hard hits crack it')[0]!;
    expect([crack.when, crack.holdMs + crack.fadeMs]).toEqual(['hardClash', 4000]);
  });

  it('a soft hit does nothing where it says so', () => {
    // The same flicker for both blades.
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const soft: Show = { ms: 3000, still: 0, moves: [{ at: 200, hit: 4 }] };
    for (const e of [REACTION_EXAMPLES.find((x) => x.name === 'Hard hits crack it')!, PHASE_EXAMPLES[0]!]) {
      expect(furthest(film(e.on(RED), soft).slice(15), film(RED, soft).slice(15)), e.name).toBeLessThan(8);
    }
    vi.restoreAllMocks();
  });

  it('the picture that stands still shows the example', () => {
    for (const [name, example] of EXAMPLES) {
      const steps = stillOf(example.on(RED), example.show);
      let next = steps.next();
      while (!next.done) next = steps.next();
      expect(Array.from(next.value.leds.buffer).some((v) => v > 0), name).toBe(true);
    }
  });
});

describe('the pages', () => {
  const config = () => useBladeStore.getState().config;
  const add = (name: string, word = 'Add') => fireEvent.click(screen.getByRole('button', { name: `${word}: ${name}` }));
  const focus = () => document.activeElement?.getAttribute('data-help');

  beforeAll(() => {
    HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
  });
  beforeEach(() => {
    vi.useFakeTimers();
    takeStepName();
    useBladeStore.setState({ isOn: true, config: { ...DEFAULT_CONFIG } });
  });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it.each([
    ['Reactions', () => <ReactionsPanel />], ['Layers', () => <LayersPanel />], ['Phases', () => <PhasesPanel />], ['Live sliders', () => <RoutingAB />],
  ] as const)('%s: everything on the empty page is explained, and playing changes nothing', (_, Page) => {
    render(<Page />);
    for (const el of document.body.querySelectorAll(CONTROL)) expect(explain(el), nameOf(el)).toBeTruthy();
    const { config: before, motionSim } = useBladeStore.getState();
    for (const button of screen.getAllByRole('button', { name: /^Play: / })) fireEvent.click(button);
    act(() => { vi.advanceTimersByTime(3000); });
    expect(useBladeStore.getState().config).toBe(before);
    expect(useBladeStore.getState().motionSim).toBe(motionSim);
    expect(takeStepName()).toBeNull();
  });

  it('puts what was added first, folds the examples, and keeps the keyboard on the page', () => {
    render(<ReactionsPanel />);
    add('Burning clash');
    expect(config().reactions).toHaveLength(2);
    expect(takeStepName()?.label).toBe('Added Burning clash');
    expect(screen.queryByRole('button', { name: 'Add: Third strike' })).toBeNull();
    expect(focus()).toBe('item-row');
    fireEvent.click(screen.getByRole('button', { name: 'More examples' }));
    add('Third strike');
    expect(config().reactions).toHaveLength(3);
    for (let left = 3; left > 0; left--) fireEvent.click(screen.getAllByTitle('Remove')[0]!);
    expect(focus()).toBe('reaction-add');
    expect(screen.getByText('Start with an example')).toBeTruthy();
  });

  it('keeps your blade as the first phase, or puts a set in its place', () => {
    useBladeStore.getState().updateConfig({ baseColor: { r: 1, g: 2, b: 3 } });
    render(<PhasesPanel />);
    add('Wild when hit hard');
    expect(phaseTabs(config())).toMatchObject([{ current: true, color: { r: 1, g: 2, b: 3 } }, { name: 'Wild' }]);
    expect(config().phaseSwitch).toMatchObject({ by: 'hardClash' });
    fireEvent.click(screen.getByRole('button', { name: 'More examples' }));
    add('Dim on demand', 'Use instead');
    expect(phaseTabs(config())).toMatchObject([{ current: true, color: { r: 1, g: 2, b: 3 } }, { name: 'Dimmed' }]);
    add('Anger rises', 'Use instead');
    expect(phaseTabs(config()).map((t) => t.name)).toEqual(['Calm', 'Angry', 'Furious']);
  });

  it('opens the form for a live slider of your own, and goes back to the examples', () => {
    render(<RoutingAB />);
    expect(screen.queryByRole('form')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'New live slider' }));
    expect(screen.getByLabelText('Slider')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'See the examples' }));
    add('Turn to change color');
    expect(config().modulation?.bindings).toHaveLength(1);
    expect(document.querySelector('[role="option"][aria-selected="true"]')?.textContent).toContain('Twist');
    act(() => { vi.advanceTimersByTime(400); });
    expect(useBladeStore.getState().motionSim.twist).toBe(75);
    act(() => { vi.advanceTimersByTime(4000); });
    expect(useBladeStore.getState().motionSim.twist).toBe(50);
    fireEvent.click(screen.getByRole('button', { name: 'Remove this live slider' }));
    expect(screen.getByText('Start with an example')).toBeTruthy();
  });
});
