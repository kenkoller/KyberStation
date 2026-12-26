import { BaseStyle } from './BaseStyle.js';
import type { RGB, StyleContext } from '../types.js';

/**
 * Words and pictures in the air, for photos with a long exposure.
 *
 * What the blade shows for them depends on where in a swing it is, and runs as
 * the saber's own code: `packages/codegen/src/air` writes it and
 * `packages/template-eval/src/templates/air.ts` plays it. This class is only
 * what a board shows that can't run it: a plain blade.
 */
export class InTheAirStyle extends BaseStyle {
  readonly id = 'inTheAir';
  readonly name = 'Words in the Air';
  readonly description = 'Writes a word or a picture in the air for a photo with a long exposure';

  getColor(_position: number, _time: number, context: StyleContext): RGB {
    return { ...context.config.baseColor };
  }
}
