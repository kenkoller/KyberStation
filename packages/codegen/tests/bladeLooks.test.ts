// A look of its own for a staff's second blade and a crossguard's side blades:
// which look belongs to which blade, and what is exported for each.
import { describe, expect, it } from 'vitest';
import {
  bladeStart, bladeStyleCode, checkCode, designComment, designOfBlade, editBlade, editedBlade, generateStyleCode, looksOf, otherBladesDelay,
  ownLook, requiredPropDefines, shareLook, swapLooks, validateStyleCode, wholeDesign, withBladeStart, withLook,
} from '../src/index.js';
import type { BladeConfig, BladeUse } from '../src/index.js';

const rgb = (r: number, g: number, b: number) => ({ r, g, b });
const BASE = {
  baseColor: rgb(0, 0, 255), clashColor: rgb(255, 255, 255), lockupColor: rgb(255, 200, 80), blastColor: rgb(255, 255, 255),
  style: 'stable', ignition: 'standard', retraction: 'standard', ignitionMs: 400, retractionMs: 700, shimmer: 0, ledCount: 132,
} as BladeConfig;
const FIRE = { ...BASE, baseColor: rgb(255, 60, 0), style: 'fire', ignition: 'center', ignitionMs: 900, retractionMs: 1200 } as BladeConfig;
const of = (extra: object) => ({ ...BASE, ...extra }) as BladeConfig;
const text = (value: unknown) => JSON.stringify(value);
const on = (config: BladeConfig, use: BladeUse, blade?: number, leds = 26) => bladeStyleCode(config, use, leds, { comments: false }, blade);
const alone = (config: BladeConfig, leds = 26) => generateStyleCode({ ...config, ledCount: leds }, { comments: false });

describe('editing one blade of a saber', () => {
  it('leaves no trace when nothing was changed', () => {
    for (const design of [BASE, of({ otherBlades: { color: rgb(255, 0, 0), delayMs: 200 } }), of({ otherBlades: { afterMain: true }, name: 'Last' }), of({ phases: [{ id: 'a', look: { baseColor: BASE.baseColor } }] })]) {
      for (const [blade, count] of [[1, 1], [1, 2], [2, 2]] as const) {
        const edited = editBlade(design, blade, count);
        expect(editedBlade(edited)).toBe(blade);
        expect(text(wholeDesign(edited))).toBe(text(design));
      }
    }
  });

  it('puts the blade’s look in the design’s own fields, and the main one back afterwards', () => {
    const edited = editBlade(BASE, 1, 1);
    const changed = { ...edited, style: 'fire', baseColor: rgb(255, 60, 0) };
    const whole = wholeDesign(changed);
    expect(whole).toMatchObject({ style: 'stable', baseColor: BASE.baseColor });
    expect(whole.otherBlades).toEqual({ own: [{ look: expect.objectContaining({ style: 'fire', baseColor: rgb(255, 60, 0) }) }] });
    expect(editBlade(whole, 1, 1)).toMatchObject({ style: 'fire', baseColor: rgb(255, 60, 0) });
  });

  it('gives each side blade its own, and one entry when they are the same', () => {
    const first = wholeDesign({ ...editBlade(BASE, 1, 2), style: 'fire' });
    expect(first.otherBlades!.own).toEqual([{ look: expect.objectContaining({ style: 'fire' }) }, null]);
    const both = wholeDesign({ ...editBlade(first, 2, 2), style: 'fire' });
    expect(both.otherBlades!.own).toHaveLength(1);
    expect(ownLook(both, 2)).toEqual(ownLook(both, 1));
    // One entry stands for both; changing the second must leave the first alone.
    const apart = wholeDesign({ ...editBlade(both, 2, 2), style: 'pulse' });
    expect([1, 2].map((blade) => designOfBlade(apart, blade).style)).toEqual(['fire', 'pulse']);
  });

  it('keeps what belongs to the saber or the whole design out of a blade’s look', () => {
    const edited = { ...editBlade(of({ name: 'Old' }), 1, 1), name: 'New', ledCount: 100, crystal: { look: 'steady' }, style: 'fire' } as BladeConfig;
    const whole = wholeDesign(edited);
    expect(whole).toMatchObject({ name: 'New', ledCount: 100, crystal: { look: 'steady' }, style: 'stable' });
    expect(Object.keys(whole.otherBlades!.own![0]!.look!)).not.toEqual(expect.arrayContaining(['ledCount']));
    for (const key of ['name', 'ledCount', 'crystal', 'otherBlades']) expect(whole.otherBlades!.own![0]!.look).not.toHaveProperty(key);
  });

  it('starts a blade from the color the other blades have', () => {
    const design = of({ otherBlades: { color: rgb(255, 0, 0) } });
    expect(editBlade(design, 1, 1).baseColor).toEqual(rgb(255, 0, 0));
    expect(designOfBlade(design, 1).baseColor).toEqual(rgb(255, 0, 0));
  });

  it('goes to the main blade when the saber doesn’t have that one', () => {
    for (const [blade, count] of [[1, 0], [2, 1], [3, 2], [-1, 2]] as const) {
      const at = editBlade(editBlade(withLook(BASE, 1, 2, FIRE), 1, 2), blade, count);
      expect(editedBlade(at)).toBe(0);
      expect(at.style).toBe('stable');
      expect(ownLook(at, 1)!.look).toMatchObject({ style: 'fire' });
    }
  });

  it('survives data that came damaged', () => {
    for (const otherBlades of [{ editing: 1 }, { main: {} }, { editing: 1, main: {} }, { editing: 'x', main: 3 }, { own: 'x' }, { own: [3, 'x'] }, { own: [{ look: {} }] }, { own: [{ look: { style: 'fire' } }] }]) {
      const design = of({ otherBlades });
      const whole = wholeDesign(design);
      expect(whole.otherBlades ?? {}).not.toHaveProperty('editing');
      for (const blade of [0, 1, 2]) expect(validateStyleCode(alone(designOfBlade(design, blade))).errors ?? []).toEqual([]);
    }
  });
});

describe('looks of blades', () => {
  const pair = withLook(withLook(BASE, 1, 2, FIRE), 2, 2, of({ style: 'pulse' }));

  it('takes the look of another design, and lets go of it again', () => {
    expect([0, 1, 2].map((blade) => designOfBlade(pair, blade).style)).toEqual(['stable', 'fire', 'pulse']);
    expect(text(withLook(withLook(pair, 1, 2, null), 2, 2, null))).toBe(text(BASE));
    const { style, ignitionMs } = designOfBlade(withLook(pair, 0, 2, FIRE), 0);
    expect([style, ignitionMs]).toEqual(['fire', 900]);
  });

  it('keeps a look that was asked for, even when it is the main one', () => {
    const design = withLook(BASE, 1, 1, BASE);
    expect(ownLook(design, 1)?.look).toBeDefined();
    expect(designOfBlade({ ...design, style: 'fire' }, 1).style).toBe('stable');
  });

  it('trades looks and leaves the starts where they are', () => {
    const timed = withBladeStart(pair, 1, 2, { delayMs: 250 });
    const swapped = swapLooks(timed, 1, 2, 2);
    expect([1, 2].map((blade) => designOfBlade(swapped, blade).style)).toEqual(['pulse', 'fire']);
    expect([1, 2].map((blade) => bladeStart(swapped, blade))).toEqual([{ delayMs: 250 }, {}]);
    const withMain = swapLooks(timed, 0, 1, 2);
    expect([0, 1, 2].map((blade) => designOfBlade(withMain, blade).style)).toEqual(['fire', 'stable', 'pulse']);
  });

  it('stays at the blade that is being edited', () => {
    const at = editBlade(pair, 2, 2);
    const swapped = swapLooks(at, 1, 2, 2);
    expect([editedBlade(swapped), swapped.style]).toEqual([2, 'fire']);
    expect(shareLook(at, 2, 2)).toMatchObject({ style: 'pulse', otherBlades: { editing: 2 } });
    expect(wholeDesign(shareLook(at, 2, 2)).otherBlades!.own).toHaveLength(1);
  });

  it('has one start for a staff and one for each side blade', () => {
    const staff = withBladeStart(BASE, 1, 1, { afterMain: true });
    expect(staff.otherBlades).toEqual({ afterMain: true });
    const cross = withBladeStart(of({ otherBlades: { delayMs: 100 } }), 2, 2, { afterMain: true });
    expect([1, 2].map((blade) => otherBladesDelay(cross, blade))).toEqual([100, 400]);
  });

  it('counts only the looks this saber can show', () => {
    expect(looksOf(pair, 0).map((d) => d.style)).toEqual(['stable']);
    expect(looksOf(pair, 1).map((d) => d.style)).toEqual(['stable', 'fire']);
    expect(looksOf(pair, 2).map((d) => d.style)).toEqual(['stable', 'fire', 'pulse']);
  });
});

describe('what is exported', () => {
  const pair = withLook(withLook(BASE, 1, 2, FIRE), 2, 2, of({ style: 'pulse' }));

  it('is each blade’s own look', () => {
    expect(on(pair, 'main', undefined, 132)).toBe(alone(BASE, 132));
    expect(on(pair, 'side', 1)).toBe(alone(FIRE));
    expect(on(pair, 'side', 2)).toBe(alone(of({ style: 'pulse' })));
    expect(on(pair, 'second')).toBe(alone(FIRE));
  });

  it('is the same whichever blade is being edited', () => {
    for (const blade of [1, 2]) {
      const at = editBlade(pair, blade, 2);
      for (const [use, which] of [['main', undefined], ['side', 1], ['side', 2], ['crystal', undefined]] as const) {
        expect(on(at, use, which)).toBe(on(pair, use, which));
      }
      expect(designComment(at, 'x')).toBe(designComment(pair, 'x'));
      expect(requiredPropDefines(at, 2)).toEqual(requiredPropDefines(pair, 2));
    }
  });

  it('waits as long as the main blade takes, not as long as its own look', () => {
    const late = withBladeStart(withLook(BASE, 1, 1, FIRE), 1, 1, { afterMain: true });
    const code = on(late, 'second').replace(/\s/g, '');
    expect(code).toMatch(/^StylePtr<IgnitionDelay<400,/);
    expect(validateStyleCode(code).errors ?? []).toEqual([]);
    expect(checkCode(code).problems).toEqual([]);
  });

  it('ignores the shared color and the main blade’s phases', () => {
    const phases = [{ id: 'a', look: { baseColor: BASE.baseColor } }, { id: 'b', look: { ...BASE, baseColor: rgb(0, 255, 0) } }];
    const design = withLook(of({ phases, phase: 0, otherBlades: { color: rgb(255, 0, 255) } }), 1, 1, FIRE);
    expect(on(design, 'second')).toBe(alone(FIRE));
  });

  it('asks for the prop settings any blade on the saber needs', () => {
    const spells = of({ style: 'twoSpells' });
    const design = withLook(BASE, 1, 1, spells);
    expect(requiredPropDefines(design, 1)).toEqual(requiredPropDefines(spells));
    expect(requiredPropDefines(design, 0)).toEqual(requiredPropDefines(BASE));
  });

  it('is unchanged for designs that only have a color and a delay', () => {
    const red = rgb(255, 0, 0);
    expect(on(of({ otherBlades: { color: red } }), 'side')).toBe(alone(of({ baseColor: red })));
    expect(on(of({ otherBlades: { color: red } }), 'side', 2)).toBe(on(of({ otherBlades: { color: red } }), 'side', 1));
  });

  it('keeps own looks next to code of one’s own', () => {
    const raw = of({ importedRawCode: 'StylePtr<Red>()' });
    expect(designComment(raw, 'x')).toBeUndefined();
    expect(designComment(withLook(raw, 1, 1, FIRE), 'x')).toContain('fire');
  });
});
