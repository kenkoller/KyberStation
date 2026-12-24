import { lerpColor } from '../LEDArray.js';
import type { RGB, StyleContext } from '../types.js';

// Shapes and colors shared by the motion styles. They match the ProffieOS
// functions that the exported code uses.

/** ProffieOS Bump<>: a soft spot `width` wide (0-1 of the blade). */
export function bump(position: number, center: number, width: number): number {
  return Math.exp(-(((4 * (position - center)) / width) ** 2));
}

/** ProffieOS ChangeSlowly<>: move toward a target at a steady rate. */
export function approach(value: number, target: number, step: number): number {
  return Math.abs(target - value) <= step ? target : value + Math.sign(target - value) * step;
}

export function scaleColor(c: RGB, k: number): RGB {
  return { r: c.r * k, g: c.g * k, b: c.b * k };
}

export function brighten(c: RGB, k: number): RGB {
  return { r: c.r + (255 - c.r) * k, g: c.g + (255 - c.g) * k, b: c.b + (255 - c.b) * k };
}

/** Grays have no hue to turn, so designs that turn the hue start from red. */
export function withHue(c: RGB): RGB {
  return Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) < 64 ? { r: 255, g: 0, b: 0 } : c;
}

/** Turn the hue by `turns` of the color wheel, keeping brightness and saturation. */
export function rotateHue(c: RGB, turns: number): RGB {
  const max = Math.max(c.r, c.g, c.b);
  const range = max - Math.min(c.r, c.g, c.b);
  if (range === 0) return c;
  const sixth =
    max === c.r ? (c.g - c.b) / range : max === c.g ? 2 + (c.b - c.r) / range : 4 + (c.r - c.g) / range;
  const hue = sixth + turns * 6;
  const channel = (n: number) => {
    const k = (((n + hue) % 6) + 6) % 6;
    return max - range * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return { r: channel(5), g: channel(3), b: channel(1) };
}

/** ProffieOS SmoothStep<>: 0 to 1 over `width` around `center`; a negative width falls instead. */
export function smoothStep(position: number, center: number, width: number): number {
  const x = Math.max(0, Math.min(1, (position - center) / width + 0.5));
  return x * x * (3 - 2 * x);
}

/** ProffieOS TrWaveX<> from the hilt: a ring that reaches the tip after `ms`, gone after `fadeMs`. */
export function waveFromHilt(position: number, ageMs: number, fadeMs: number, size: number, ms: number): number {
  return ageMs >= fadeMs ? 0 : bump(position, ageMs / ms, 64 / size) * (1 - ageMs / fadeMs);
}

/** How far AudioFlicker<> goes toward its second color this frame. */
export function humFlicker(context: StyleContext): number {
  return Math.min(1, Math.random() * (0.49 + 0.98 * context.soundLevel));
}

/** ProffieOS SparkleF<>: sparks that appear at random and spread out as they fade. */
export class Sparkles {
  private heat: number[] = new Array(144).fill(0);
  private due = 0;

  constructor(private readonly perSecond: number, private readonly intensity: number) {}

  step(seconds: number): void {
    for (this.due += seconds; this.due >= 0.01; this.due -= 0.01) {
      const before = this.heat;
      this.heat = before.map((h, i) => ((before[i - 1] ?? 0) + (before[i + 1] ?? 0)) * 0.195 + h * 0.557);
      if (Math.random() < this.perSecond / 100) this.heat[Math.floor(Math.random() * 144)] += this.intensity;
    }
  }

  at(position: number): number {
    return Math.min(1, this.heat[Math.round(position * 143)] / 256);
  }
}

/** ProffieOS SlowNoise<>: wanders between 0 and 1, up to `size` of 32768 every millisecond. */
export class Drift {
  value = 0;
  private due = 0;

  constructor(private readonly size: number) {}

  step(seconds: number): void {
    for (this.due += seconds * 1000; this.due >= 1; this.due--) {
      this.value = Math.max(0, Math.min(1, this.value + ((Math.random() * 2 - 1) * this.size) / 32768));
    }
  }
}

/** Noise for one frame: every LED a little off its neighbor, like BrownNoiseF<>. */
export class Grain {
  private values = new Float32Array(144);

  constructor(private readonly step: number) {}

  roll(): void {
    let x = Math.random();
    for (let i = 0; i < this.values.length; i++) {
      x = Math.max(0, Math.min(1, x + (Math.random() * 2 - 1) * this.step));
      this.values[i] = x;
    }
  }

  at(position: number): number {
    return this.values[Math.round(position * 143)];
  }
}

export const WHITE: RGB = { r: 255, g: 255, b: 255 };

/** `over` on top of `under`, as opaque as `amount`. */
export const blend = (under: RGB, over: RGB, amount: number): RGB =>
  lerpColor(under, over, Math.max(0, Math.min(1, amount)));

/** ProffieOS Stripes<>: colors 341 units apart, each a sine bump 512 wide. */
export function stripesAt(colors: readonly RGB[], offset: number): RGB {
  const cycle = colors.length * 341;
  const p = ((offset % cycle) + cycle) % cycle;
  const out = { r: 0, g: 0, b: 0 };
  colors.forEach((c, i) => {
    for (const x of [p - i * 341, p - i * 341 + cycle]) {
      if (x <= 0 || x >= 512) continue;
      const amount = Math.sin((x / 512) * Math.PI);
      out.r = Math.min(255, out.r + c.r * amount);
      out.g = Math.min(255, out.g + c.g * amount);
      out.b = Math.min(255, out.b + c.b * amount);
    }
  });
  return out;
}

const CELLS = 144;
const FEED = 5;

/** Heat that enters at the hilt and cools on its way up, like StyleFire<>. */
export class Flames {
  private readonly heat: number[] = new Array(CELLS + FEED + 3).fill(0);
  private due = 0;

  step(seconds: number): void {
    const { heat } = this;
    for (this.due += seconds; this.due >= 0.01; this.due -= 0.01) {
      for (let i = 0; i < FEED; i++) heat[CELLS + i] = 4 + 2200 * Math.random() * Math.random() * Math.random();
      for (let i = 0; i < CELLS; i++) {
        const drifted = (heat[i + FEED - 1] * 3 + heat[i + FEED] * 10 + heat[i + FEED + 1] * 3) / 16;
        heat[i] = Math.max(0, drifted - Math.floor(Math.random() * 4));
      }
    }
  }

  /** From black through `low` and `high` to white, the hotter the further. */
  color(position: number, low: RGB, high: RGB): RGB {
    const heat = this.heat[CELLS - 1 - Math.round(position * (CELLS - 1))] / 256;
    if (heat < 1) return scaleColor(low, heat);
    return heat < 2 ? blend(low, high, heat - 1) : blend(high, WHITE, heat - 2);
  }
}
