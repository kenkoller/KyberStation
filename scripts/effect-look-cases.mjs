// Every look of every combat effect, for compile-check and preview-check.
import { EFFECT_LOOKS } from '../packages/codegen/dist/index.js';

const orange = { r: 255, g: 110, b: 0 };
const colors = {
  clashColor: { r: 255, g: 240, b: 200 }, blastColor: orange, lockupColor: { r: 255, g: 200, b: 80 }, dragColor: orange,
  meltColor: { r: 255, g: 160, b: 0 }, lightningColor: { r: 150, g: 130, b: 255 }, forceColor: { r: 120, g: 255, b: 200 }, swingLookColor: orange,
};

/** `at` picks the slider values: 'default', 'min' or 'max'. */
export const effectLookCases = (at = 'default') => Object.fromEntries(
  Object.entries(EFFECT_LOOKS).flatMap(([effect, looks]) => looks.map((look) => [`look ${effect} ${look.id}`, {
    ...colors,
    effectLooks: { [effect]: look.id },
    effectLookSettings: { [effect]: Object.fromEntries(look.sliders.map((s) => [s.id, s[at]])) },
  }])),
);
