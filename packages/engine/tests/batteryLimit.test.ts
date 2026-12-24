import { expect, it } from 'vitest';
import { LEDArray } from '../src/LEDArray.js';
import { TemplateEvalBridge } from '../src/templateEval/TemplateEvalBridge.js';

// ProffieOS cuts the battery level off to a whole number, so 60% is 19660. A
// design that changes color at 60% has the limit 19661.
it('a battery at exactly the limit of a design counts as below it, as on the saber', () => {
  const bridge = new TemplateEvalBridge();
  expect(bridge.setTemplate('StylePtr<Layers<Rgb<0,255,0>,AlphaL<Rgb<255,0,0>,IsLessThan<BatteryLevel,Int<19661>>>>>()')).toBe(true);
  const leds = new LEDArray(4);
  const at = (battery: number) => {
    bridge.renderFrame(leds, 20, true, 1, 0, 0, 0, 0, battery, 0);
    return [...leds.buffer.slice(0, 3)];
  };
  expect(at(0.6)).toEqual([255, 0, 0]);
  expect(at(0.61)).toEqual([0, 255, 0]);
});
