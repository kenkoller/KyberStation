// ─── Colors ───
// Templates that produce a color from other colors: constants, mixes,
// gradients, rainbows and color changes.

import { BaseStyleTemplate } from '../BaseStyle.js';
import type { BladeState, Color, EffectEvent, EffectSystem, StyleTemplate } from '../types.js';
import { clamp, PROFFIE_MAX } from '../types.js';
import {
  ActiveTransition, arg, type Args, blendedKind, CLEAR, color, EffectDetector, effectArg, type Factory, fade,
  fract, int, kindOf, mix, need, overlap, Transition, withKind,
} from './core.js';

const MAX = PROFFIE_MAX;

const solid = (r: number, g: number, b: number): StyleTemplate => {
  const c = { r, g, b };
  return color([], () => () => c);
};

export const namedColor = ([r, g, b]: readonly [number, number, number]): Factory => () => solid(r, g, b);

/** A color made from others, with whatever opacity they have. */
const blended: typeof color = (kids, frame) => withKind(color(kids, frame), blendedKind(kids));

const channel = (args: Args, i: number, top: number) => clamp(int(args, i, 0), 0, top) * (255 / top);
const rgb: Factory = (a) => solid(channel(a, 0, 255), channel(a, 1, 255), channel(a, 2, 255));
const rgb16: Factory = (a) => solid(channel(a, 0, 65535), channel(a, 1, 65535), channel(a, 2, 65535));

/** Turns the hue of a color by `turn` (1 = all the way round). */
function rotate(c: Color, turn: number): Color {
  const top = Math.max(c.r, c.g, c.b);
  const chroma = top - Math.min(c.r, c.g, c.b);
  if (chroma === 0 || turn === 0) return c;
  let hue: number;
  if (c.r === top) hue = (c.g - c.b) / chroma;
  else if (c.g === top) hue = (c.b - c.r) / chroma + 2;
  else hue = (c.r - c.g) / chroma + 4;
  hue += turn * 6;
  const part = (offset: number) => {
    const k = fract((offset + hue) / 6) * 6;
    return top - chroma * clamp(Math.min(k, 4 - k), 0, 1);
  };
  return { ...c, r: part(5), g: part(3), b: part(1) };
}

const rotateColors: Factory = (args) => {
  const [turn, base] = [need(args, 0, 'RotateColorsX'), need(args, 1, 'RotateColorsX')];
  return color([turn, base], () => (led) =>
    rotate(base.getColor(led), (((turn.getInteger(led) % MAX) + MAX) % MAX) / MAX));
};
const hue: Factory = (args) => rotateColors([need(args, 0, 'Hue'), solid(255, 0, 0)]);

/** Mix<F, A, B, …>: 0 shows the first color, 32768 the last. */
export const mixColorsBy: Factory = (args) => {
  const [f, ...colors] = args;
  if (colors.length < 2) throw new Error('Mix needs a function and at least two colors');
  return blended(args, () => (led) => {
    const x = clamp(f.getInteger(led) / MAX, 0, 1) * (colors.length - 1);
    const i = Math.min(Math.floor(x), colors.length - 2);
    return mix(colors[i].getColor(led), colors[i + 1].getColor(led), x - i);
  });
};

const gradient: Factory = (args) => {
  if (args.length === 0) throw new Error('Gradient needs colors');
  return blended(args, ({ n }) => (led) => {
    const x = (led / Math.max(1, n - 1)) * (args.length - 1);
    const i = clamp(Math.floor(x), 0, Math.max(0, args.length - 2));
    return mix(args[i].getColor(led), args[Math.min(i + 1, args.length - 1)].getColor(led), x - i);
  });
};

const rainbow: Factory = () => color([], ({ now }) => (led) => {
  const wave = (offset: number) =>
    Math.max(0, Math.sin(((now * 3 + led * 50 + (1024 * offset) / 3) / 1024) * 2 * Math.PI)) * 255;
  return { r: wave(0), g: wave(1), b: wave(2) };
});

const PRIMARIES: Color[] = [{ r: 255, g: 0, b: 0 }, { r: 0, g: 255, b: 0 }, { r: 0, g: 0, b: 255 }];
const rgbCycle: Factory = () => {
  let i = 0;
  return color([], () => {
    i = (i + 1) % 3;
    return () => PRIMARIES[i];
  });
};

const colorSequence: Factory = (args) => {
  const ms = Math.max(1, int(args, 0, 1000));
  const colors = args.slice(1);
  if (colors.length === 0) throw new Error('ColorSequence needs colors');
  let [last, i] = [0, 0];
  return blended(colors, ({ now }) => {
    if (now - last > ms * 10) [i, last] = [0, now];
    else if (now - last > ms) [i, last] = [(i + 1) % colors.length, last + ms];
    return (led) => colors[i].getColor(led);
  });
};

/** ColorCycle and Cylon: a lit section that circles or sweeps. */
export const movingSection = (sweeps: boolean): Factory => (args) => {
  const base = need(args, 0, 'ColorCycle');
  const [percent, rpm] = [int(args, 1, 20), int(args, 2, 60)];
  const onColor = args[3] ?? base;
  const [onPercent, onRpm, fadeMs] = [int(args, 4, percent), int(args, 5, rpm), Math.max(1, int(args, 6, 1))];
  const off = args[7] ?? solid(0, 0, 0);
  let [on, pos] = [0, 0];
  return color([...new Set([base, onColor, off])], ({ state, n, delta }) => {
    on = clamp(on + (state.isOn ? delta : -delta) / fadeMs, 0, 1);
    pos = fract(pos + (delta / 60000) * (rpm * (1 - on) + onRpm * on));
    const size = (percent * (1 - on) + onPercent * on) / 100;
    const start = sweeps ? 0.5 + (Math.sin(pos * 2 * Math.PI) * (1 - size)) / 2 - size / 2 : pos;
    const end = sweeps ? start + size : fract(pos + size);
    return (led) => {
      const lit = size >= 1 ? 1 : size <= 0 ? 0 : start <= end
        ? overlap(start * n, end * n, led)
        : overlap(0, end * n, led) + overlap(start * n, n, led);
      return mix(off.getColor(led), mix(base.getColor(led), onColor.getColor(led), on), lit);
    };
  });
};

/** Remap<F, Color> reads the color at position F instead. */
const remap: Factory = (args) => {
  const [f, base] = [need(args, 0, 'Remap'), need(args, 1, 'Remap')];
  return color(args, ({ n }) => (led) => {
    const x = clamp((f.getInteger(led) * n) / MAX, 0, n - 1e-4);
    const i = Math.floor(x);
    return mix(base.getColor(i), base.getColor(Math.min(i + 1, n - 1)), x - i);
  });
};

/** AlphaL<Color, F>: a color that is only there as much as F says. */
export const alphaL: Factory = (args) => {
  const [base, f] = [need(args, 0, 'AlphaL'), need(args, 1, 'AlphaL')];
  const { overdrive, form } = kindOf(base);
  return withKind(color([base, f], () => (led) => {
    const alpha = f.getInteger(led);
    return alpha <= 0 ? CLEAR : fade(base.getColor(led), alpha / MAX);
  }), { overdrive, form: form === 'solid' ? 'plain' : form });
};

// ─── Choosing between colors ───

/** Splits off a leading transition; without one the change is instant. */
function changeArgs(args: Args): { transition: ActiveTransition | null; colors: Args } {
  if (args[0] instanceof Transition) return { transition: new ActiveTransition(args[0]), colors: args.slice(1) };
  return { transition: null, colors: args };
}

/** Shows one of several colors and moves between them with a transition. */
abstract class Chooser extends BaseStyleTemplate {
  protected index = 0;
  private from = 0;

  constructor(protected readonly transition: ActiveTransition | null, protected readonly colors: Args) {
    super();
    if (colors.length === 0) throw new Error('A color change needs colors');
    withKind(this, blendedKind(colors));
  }

  protected choose(i: number): void {
    const next = ((i % this.colors.length) + this.colors.length) % this.colors.length;
    if (next === this.index) return;
    this.from = this.index;
    this.index = next;
    this.transition?.begin();
  }

  protected show(state: BladeState, effects: EffectSystem): void {
    for (const c of this.colors) c.run(state, effects);
    this.transition?.run(state, effects);
  }

  getColor(led: number): Color {
    const now = this.colors[this.index].getColor(led);
    if (!this.transition?.active) return now;
    return this.transition.blend(this.colors[this.from].getColor(led), now, led);
  }

  getChildren(): StyleTemplate[] {
    return this.transition ? [this.transition.transition, ...this.colors] : this.colors;
  }
}

/** ColorChange<Transition, Colors…>: the saber's color change steps through. */
export class ColorChangeTemplate extends Chooser {
  private last: EffectEvent | null = null;

  constructor(args: Args) {
    const { transition, colors } = changeArgs(args);
    super(transition, colors);
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    const change = effects.getLastEffect('EFFECT_CHANGE') ?? null;
    if (change && change !== this.last) {
      this.last = change;
      this.choose(this.index + 1);
    }
    this.show(state, effects);
  }

  get variantCount(): number {
    return this.colors.length;
  }

  get currentVariant(): number {
    return this.index;
  }

  setVariant(index: number): void {
    this.index = clamp(index, 0, this.colors.length - 1);
  }
}

/** ColorSelect<F, Transition, Colors…>: F picks the color. */
class ColorSelect extends Chooser {
  private readonly selection: StyleTemplate;

  constructor(args: Args) {
    const { transition, colors } = changeArgs(args.slice(1));
    super(transition, colors);
    this.selection = need(args, 0, 'ColorSelect');
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.selection.run(state, effects);
    this.choose(this.selection.getInteger(0));
    this.show(state, effects);
  }

  getChildren(): StyleTemplate[] {
    return [this.selection, ...super.getChildren()];
  }
}

/** EffectSequence<Effect, Colors…>: the next color each time it happens. */
const effectSequence: Factory = (args) => {
  const detector = new EffectDetector(effectArg(args, 0, 'EFFECT_CLASH'));
  const colors = args.slice(1);
  if (colors.length === 0) throw new Error('EffectSequence needs colors');
  // Starts on the last color, so the first event brings up the first.
  let i = colors.length - 1;
  return blended(colors, ({ state, effects }) => {
    if (detector.detect(state, effects)) i = (i + 1) % colors.length;
    return (led) => colors[i].getColor(led);
  });
};

/** Pixelate<Color, Size>: blocks of LEDs that share a color. */
const pixelate: Factory = (args) => {
  const [base, size] = [need(args, 0, 'PixelateX'), arg(args, 1, 2)];
  return color([base, size], () => {
    const block = Math.max(1, size.getInteger(0));
    return (led) => base.getColor(Math.floor(led / block) * block);
  });
};

// Edit Mode arguments show their default; the saved value is on the saber.
const rgbArg: Factory = (args) => args[1] ?? solid(255, 255, 255);

export const COLORS: Record<string, Factory> = {
  Rgb: rgb, Rgb16: rgb16, RgbArg: rgbArg,
  Hue: hue, HueX: hue,
  RotateColors: rotateColors, RotateColorsX: rotateColors,
  Mix: mixColorsBy,
  Gradient: gradient, Rainbow: rainbow, RgbCycle: rgbCycle, RGBCycle: rgbCycle,
  ColorSequence: colorSequence,
  ColorCycle: movingSection(false), Cylon: movingSection(true),
  Remap: remap, AlphaL: alphaL,
  AlphaMixL: (args) => alphaL([mixColorsBy(args), args[0]]),
  ColorChange: (args) => new ColorChangeTemplate(args),
  ColorChangeL: (args) => new ColorChangeTemplate(args),
  ColorSelect: (args) => new ColorSelect(args),
  EffectSequence: effectSequence,
  // Not in ProffieOS: a sequence with a duration and count first.
  EffectIncrement: (args) => effectSequence([args[0], ...args.slice(3)]),
  Pixelate: pixelate, PixelateX: pixelate,
};
