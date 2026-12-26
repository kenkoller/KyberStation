// Words in the air on the blade: dark while it is still, letters while it swings.
import { describe, expect, it } from 'vitest';
import { BladeEngine } from '../src/BladeEngine';
import { LEDArray } from '../src/LEDArray';
import { createStyle, STYLE_REGISTRY } from '../src/styles/index';
import { TemplateEvalBridge } from '../src/templateEval/TemplateEvalBridge';
import type { BladeConfig } from '../src/types';

/** Eight columns of eight dots, the first four lit from hilt to tip. */
const FIRST_HALF = 'AirPicture<8,8,0,4294967295,0>';
/** The lower half lit in every column. */
const LOWER_HALF = 'AirPicture<8,8,0,252645135,252645135>';
const word = (picture: string, rest = '60,0,100') => `StylePtr<Layers<Black,AlphaL<Red,InTheAirF<${picture},${rest}>>>>()`;

const BASE: BladeConfig = {
  baseColor: { r: 0, g: 140, b: 255 }, clashColor: { r: 255, g: 255, b: 255 }, lockupColor: { r: 255, g: 200, b: 80 },
  blastColor: { r: 255, g: 255, b: 255 }, style: 'inTheAir', ignition: 'standard', retraction: 'standard',
  ignitionMs: 100, retractionMs: 100, shimmer: 0, ledCount: 40,
};

const litLeds = (leds: LEDArray) => Array.from({ length: leds.count }, (_, i) => i).filter((i) => leds.getR(i) > 200);

function blade(code: string) {
  const bridge = new TemplateEvalBridge();
  expect(bridge.setTemplate(code)).toBe(true);
  bridge.switchOn();
  const leds = new LEDArray(40);
  return (angle: number | undefined) => {
    bridge.swingAngle = angle;
    bridge.renderFrame(leds, 5, true, 1, 0.5, 0, 0, 0, 1, 0);
    return litLeds(leds);
  };
}

describe('words in the air', () => {
  it('light up in their part of the swing only', () => {
    const at = blade(word(FIRST_HALF));
    expect(at(undefined)).toHaveLength(0);
    expect(at(-20)).toHaveLength(40);
    expect(at(20)).toHaveLength(0);
    expect(at(-40)).toHaveLength(0);
  });

  it('turn round when mirrored', () => {
    const at = blade(word(FIRST_HALF, '60,0,100,1'));
    expect(at(-20)).toHaveLength(0);
    expect(at(20)).toHaveLength(40);
  });

  it('stay upright when the tip points down', () => {
    const at = blade(word(LOWER_HALF));
    // Upright, the lower half of a letter is near the hilt. Hanging down, it is near the tip.
    expect(at(10)).toEqual(Array.from({ length: 20 }, (_, i) => i));
    expect(at(170)).toEqual(Array.from({ length: 20 }, (_, i) => i + 20));
  });

  it('show on the blade that the engine swings', () => {
    const engine = new BladeEngine();
    engine.setPreviewTemplate(word('AirPicture<1,8,0,255>', '160,0,100'));
    engine.ignite();
    for (let i = 0; i < 60; i++) engine.update(16, BASE);
    const most = () => {
      let n = 0;
      for (let i = 0; i < 60; i++) {
        engine.update(16, BASE);
        n = Math.max(n, litLeds(engine.leds).length);
      }
      return n;
    };
    expect(most()).toBe(0);
    engine.motion.targetSwing = 1;
    expect(most()).toBe(engine.leds.count);
  });
});

describe('the style by its id', () => {
  it('answers to the name it had before', () => {
    expect(createStyle('imageScroll').id).toBe('inTheAir');
    expect(Object.keys(STYLE_REGISTRY)).not.toContain('imageScroll');
  });
});
