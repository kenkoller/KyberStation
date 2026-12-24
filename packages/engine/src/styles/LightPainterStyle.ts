import { BaseStyle } from './BaseStyle.js';
import { rotateHue, stripesAt, withHue } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** Dots of color with gaps between them, made to be swung in the dark. */
export class LightPainterStyle extends BaseStyle {
  readonly id = 'lightPainter';
  readonly name = 'Light Painter';
  readonly description = 'Swing it in the dark. The dots draw rainbow rings in the air.';

  getColor(position: number, _time: number, context: StyleContext): RGB {
    const start = withHue(context.config.baseColor);
    const dots = [0, 0.111, 0.321, 0.562, 0.778].flatMap((turns) => [rotateHue(start, turns), { r: 0, g: 0, b: 0 }]);
    return stripesAt(dots, (position * 143 * 50000) / 2000);
  }
}
