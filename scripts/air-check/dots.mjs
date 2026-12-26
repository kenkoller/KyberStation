// node dots.mjs write <dir>    the designs as C++, for dots.cpp and swings.cpp
// node dots.mjs compare <dir>  what those printed against what the app draws
import '../preview-check/packages.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const { AIR_CASES } = await import('../air-cases.mjs');
const { buildAST, buildPresetsArray, emitCode } = await import('../../packages/codegen/dist/index.js');
const { EffectManager, evaluateTemplateString } = await import('../../packages/template-eval/dist/index.js');

const [, , what, dir] = process.argv;
const LEDS = 144;
const BASE = {
  baseColor: { r: 0, g: 140, b: 255 }, clashColor: { r: 255, g: 255, b: 255 }, lockupColor: { r: 255, g: 200, b: 80 },
  blastColor: { r: 255, g: 255, b: 255 }, ignition: 'standard', retraction: 'standard', ignitionMs: 300, retractionMs: 800, shimmer: 0, ledCount: LEDS,
};
// Only the blade itself. Effects are preview-check's business, and fire is different every time.
const cases = Object.entries(AIR_CASES).filter(([, d]) => d.air?.fill !== 'style').map(([name, design]) => {
  const layers = buildAST({ ...BASE, ...design }).args[0].args;
  const blade = design.layers ? { type: 'template', name: 'Layers', args: layers.slice(0, 2) } : layers[0];
  return { name, design, code: emitCode(blade, { minified: true }) };
});

if (what === 'write') {
  const text = buildPresetsArray([{ fontName: '', presetName: '', styleCodes: cases.map((c) => `StylePtr<${c.code}>()`) }]);
  writeFileSync(join(dir, 'air.h'), text.slice(0, text.indexOf('Preset presets[]')));
  const styles = [...text.matchAll(/^ {4}(StylePtr<.*>\(\)),$/gm)].map((m) => m[1]);
  if (styles.length !== cases.length) throw new Error('lost a style');
  writeFileSync(join(dir, 'cases.inc'), styles.map((s, i) => `Play(${i}, ${s});`).join('\n'));
} else {
  const lines = readFileSync(join(dir, 'dots.txt'), 'utf8').trim().split('\n').map((l) => l.split(' '));
  let bad = 0;
  cases.forEach(({ name, design, code }, id) => {
    const style = evaluateTemplateString(code);
    const effects = new EffectManager();
    let [worst, where, time] = [0, '', 0];
    // Lit dots before the blast, in the swing after it, and in the next.
    const lit = [0, 0, 0];
    for (const [, now, angle, leds] of lines.filter((l) => Number(l[0]) === id)) {
      if (Number(now) === 1 && time === 0) effects.triggerEffectAt('EFFECT_BLAST', 5000, 0.5);
      time = Number(now);
      style.run({
        isOn: true, numLeds: LEDS, timeMs: 5000, deltaMsF: 5, swingSpeed: 16384, bladeAngle: 0, twistAngle: 16384, soundLevel: 0, batteryLevel: 32768,
        variation: 0, swingAngle: Number(angle),
      }, effects);
      for (let led = 0; led < LEDS; led++) {
        const ours = style.getColor(led);
        const theirs = [0, 2, 4].map((at) => parseInt(leds.slice(led * 6 + at, led * 6 + at + 2), 16));
        if (Math.max(...theirs) > 0) lit[time]++;
        const off = Math.max(...['r', 'g', 'b'].map((c, i) => Math.abs(ours[c] - theirs[i])));
        if (off > worst) [worst, where] = [off, ` at ${angle} degrees, LED ${led}`];
      }
    }
    // Over another style, that style is lit all the time.
    const waits = !design.layers && (design.air.starts ?? 'blast') === 'blast';
    const ok = worst <= 3 && lit[1] > 500 && (waits ? lit[0] + lit[2] === 0 : lit[0] === lit[1] && lit[1] === lit[2]);
    if (!ok) bad++;
    console.log(`${ok ? 'same     ' : 'DIFFERENT'} ${name}: ${lit.join(', ')} lit dots before a blast and in the two swings after it, at most ${worst.toFixed(1)} of 255 apart${worst > 3 ? where : ''}`);
  });
  process.exit(bad ? 1 : 0);
}
