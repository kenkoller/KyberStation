// ─── Words and pictures in the air ───
// The templates KyberStation adds to a config.h for them. What they do is in
// packages/codegen/src/air/saberCode.ts, and this must do the same;
// `scripts/air-check/run.sh` compares the two.
//
// The saber works out where in the swing it is from its motion sensor. Here
// that is given, as `BladeState.swingAngle`.

import { BaseStyleTemplate } from '../BaseStyle.js';
import type { BladeState, Color, EffectSystem, StyleTemplate } from '../types.js';
import { clamp, PROFFIE_MAX, WHITE } from '../types.js';
import { arg, CLEAR, CLEAR_KIND, color, EffectDetector, need, perLed, single, withKind, type Args, type Factory } from './core.js';

class AirPicture extends BaseStyleTemplate {
  readonly columns: number;
  readonly rows: number;
  readonly colors: Color[];
  private readonly bits: number;
  private readonly dots: number[];

  constructor(args: Args) {
    super();
    const numbers = args.map((a) => a.getInteger(0));
    const [columns = 0, rows = 0, colors = 0] = numbers;
    this.columns = columns;
    this.rows = rows;
    this.bits = colors === 0 ? 1 : colors < 4 ? 2 : 4;
    this.colors = numbers.slice(3, 3 + colors).map((c) => ({ r: (c >> 16) & 255, g: (c >> 8) & 255, b: c & 255 }));
    this.dots = numbers.slice(3 + colors);
    if (columns < 1 || rows < 1 || this.dots.length * 32 < columns * rows * this.bits) {
      throw new Error('AirPicture has fewer numbers than its size needs');
    }
  }

  dot(column: number, row: number): number {
    const at = (column * this.rows + row) * this.bits;
    return (this.dots[at >> 5]! >>> (at & 31)) & ((1 << this.bits) - 1);
  }
}

/** Where the blade is across the word, 0 to 1. Null while it isn't in a swing. */
function across(state: BladeState, degrees: number, mirror: boolean): { place: number; down: boolean } | null {
  if (!state.isOn || state.swingAngle === undefined) return null;
  const angle = (state.swingAngle * Math.PI) / 180;
  const upright = Math.cos(angle);
  const place = 0.5 + (Math.atan2(Math.sin(angle), Math.abs(upright)) * 180) / Math.PI / degrees;
  return { place: mirror ? 1 - place : place, down: upright < 0 };
}

/** Open from a blast until a swing has gone all the way across. `KyberAirOnce` on the saber. */
class Once {
  private readonly blast = new EffectDetector('EFFECT_BLAST');
  private isOpen = false;
  private least = 1;
  private most = 0;

  open(state: BladeState, effects: EffectSystem, place: number | undefined): boolean {
    if (this.blast.detect(state, effects)) {
      this.isOpen = true;
      [this.least, this.most] = [1, 0];
    }
    if (!state.isOn) this.isOpen = false;
    if (!this.isOpen) return false;
    if (place !== undefined) {
      this.least = Math.min(this.least, place);
      this.most = Math.max(this.most, place);
      if (place >= 0 && place < 1) return true;
    }
    if (this.least < 0.1 && this.most > 0.9) this.isOpen = false;
    return this.isOpen;
  }
}

/** Reads `PICTURE, DEGREES, FROM, TO, MIRROR, AFTER_BLAST` and answers which dot an LED shows. */
function dots(args: Args, name: string): { picture: AirPicture; at: (state: BladeState, effects: EffectSystem, n: number) => (led: number) => number } {
  const picture = need(args, 0, name);
  if (!(picture instanceof AirPicture)) throw new Error(`${name} needs an AirPicture`);
  const [degrees, from, to, mirror, afterBlast] = [90, 40, 98, 0, 0].map((usual, i) => arg(args, i + 1, usual).getInteger(0)) as [number, number, number, number, number];
  const once = afterBlast !== 0 ? new Once() : null;
  return {
    picture,
    at: (state, effects, n) => {
      const where = across(state, degrees, mirror !== 0);
      const open = !once || once.open(state, effects, where?.place);
      if (!open || !where || where.place < 0 || where.place >= 1) return () => 0;
      const column = Math.floor(where.place * picture.columns);
      const first = Math.floor((n * from) / 100);
      const leds = Math.floor((n * to) / 100) - first;
      return (led) => {
        const i = led - first;
        if (i < 0 || i >= leds) return 0;
        const row = Math.floor((i * picture.rows) / leds);
        return picture.dot(column, where.down ? picture.rows - 1 - row : row);
      };
    },
  };
}

export const AIR: Record<string, Factory> = {
  AirPicture: (args) => new AirPicture(args),
  InTheAirF: (args) => {
    const { at } = dots(args, 'InTheAirF');
    return perLed([], ({ state, effects, n }) => {
      const dot = at(state, effects, n);
      return (led) => (dot(led) ? PROFFIE_MAX : 0);
    });
  },
  InTheAirL: (args): StyleTemplate => {
    const { picture, at } = dots(args, 'InTheAirL');
    return withKind(color([], ({ state, effects, n }) => {
      const dot = at(state, effects, n);
      return (led) => {
        const number = dot(led);
        return number === 0 ? CLEAR : picture.colors[number - 1] ?? WHITE;
      };
    }), CLEAR_KIND);
  },
  AcrossTheAirF: (args) => {
    const degrees = arg(args, 0, 90).getInteger(0);
    const mirror = arg(args, 1, 0).getInteger(0) !== 0;
    let last = 0;
    return single([], ({ state }) => {
      const where = across(state, degrees, mirror);
      if (where) last = clamp(where.place * PROFFIE_MAX, 0, PROFFIE_MAX);
      return last;
    });
  },
};
