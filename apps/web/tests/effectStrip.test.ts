import { describe, expect, it } from 'vitest';
import { chosenLook, EFFECT_LOOKS, LOOK_EFFECTS, type LookEffect } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { EffectStrip, stillOf, type StripDesign } from '@/lib/blade/effectStrip';
import { planEngineRender } from '@/lib/engineRenderMode';
import { withLook } from '@/lib/effectLooks';

const topology = useBladeStore.getState().topology;
const steady: BladeConfig = {
  ...DEFAULT_CONFIG, style: 'gradient', shimmer: 0, gradientEnd: { r: 0, g: 0, b: 255 },
  baseColor: { r: 0, g: 0, b: 255 }, clashColor: { r: 255, g: 0, b: 0 }, blastColor: { r: 0, g: 255, b: 0 },
  lockupColor: { r: 255, g: 255, b: 0 }, ledCount: 144,
};
const design = (config: BladeConfig): StripDesign => ({
  config, topology, plan: planEngineRender(config, { boardId: 'proffie-v3', hardwarePreview: true }),
});
/** LEDs that are not the plain blade's color. */
const changed = (pixels: Uint8Array) => {
  let n = 0;
  for (let i = 0; i < pixels.length; i += 3) if (pixels[i]! + pixels[i + 1]! > 60 || pixels[i + 2]! < 150) n++;
  return n;
};

describe('the effect comparison strips', () => {
  it('starts from a lit blade of the design', () => {
    for (const ignition of ['standard', 'stutter', 'center'] as const) {
      const strip = new EffectStrip(design({ ...steady, ignition, ignitionMs: 2000 }), 'clash');
      expect(strip.pixels).toHaveLength(topology.totalLEDs * 3);
      expect(changed(strip.pixels), ignition).toBe(0);
    }
  });

  it('shows every effect that ProffieOS draws', () => {
    const quiet = ['force', 'swing'];
    for (const effect of LOOK_EFFECTS.filter((e) => !quiet.includes(e))) {
      expect(changed(stillOf(design(steady), effect)), effect).toBeGreaterThan(0);
    }
    for (const effect of quiet) expect(changed(stillOf(design(steady), effect as LookEffect)), effect).toBe(0);
  });

  it('shows the look that is chosen', () => {
    for (const effect of LOOK_EFFECTS) {
      const plain = stillOf(design(steady), effect);
      const drawn = EFFECT_LOOKS[effect].map(({ id }) => {
        const config = withLook(steady, effect, id);
        expect(chosenLook(config, effect)?.id).toBe(id);
        return stillOf(design(config), effect);
      });
      for (const [i, look] of drawn.entries()) {
        const name = `${effect}/${EFFECT_LOOKS[effect][i]!.id}`;
        expect(changed(look), name).toBeGreaterThan(0);
        // A full Combo is the same flash as a plain clash. It differs on the way there.
        if (name !== 'clash/combo') expect(Buffer.compare(Buffer.from(look), Buffer.from(plain)), name).not.toBe(0);
      }
    }
  });

  it('shows reactions', () => {
    const config: BladeConfig = {
      ...steady,
      reactions: [{ id: 'a', when: 'force', do: 'color', color: { r: 255, g: 0, b: 0 }, place: 'all', at: 50, size: 40, strength: 100, holdMs: 200, fadeMs: 500 }],
    };
    expect(changed(stillOf(design(config), 'force'))).toBe(topology.totalLEDs);
  });

  it('plays round after round and comes back to rest', () => {
    const strip = new EffectStrip(design(steady), 'lockup');
    const frames: number[] = [];
    for (let t = 0; t < 2 * (strip.length + 1200) - 100; t += 33) {
      strip.advance(33);
      frames.push(changed(strip.pixels));
    }
    const half = Math.floor(frames.length / 2);
    expect(Math.max(...frames.slice(0, half - 10))).toBeGreaterThan(0);
    expect(frames[half - 8]).toBe(0);
    expect(Math.max(...frames.slice(half + 8))).toBeGreaterThan(0);
  });
});
