// Writes the config.h for the blackboard bench test (docs/BENCH_TEST_BLACKBOARD.md):
// what KyberStation exports for the 89sabers V3.9 chassis, with four presets
// that are easy to tell apart and to check with a stopwatch.
//
//   node scripts/hardware-test/bench-test-config.mjs <out.h>
//
// Needs built packages (pnpm build).
import { writeFileSync } from 'node:fs';

const load = (pkg) => import(new URL(`../../packages/${pkg}/dist/index.js`, import.meta.url));
const [codegen, profiles] = await Promise.all(['codegen', 'hardware-profiles'].map(load));

const BASE = {
  name: 'Bench',
  baseColor: { r: 0, g: 140, b: 255 },
  clashColor: { r: 255, g: 255, b: 255 },
  lockupColor: { r: 255, g: 200, b: 80 },
  blastColor: { r: 255, g: 255, b: 255 },
  style: 'stable',
  ignition: 'standard',
  retraction: 'standard',
  ignitionMs: 300,
  retractionMs: 500,
  shimmer: 0.1,
  ledCount: 128,
};

// Fonts are folders on the blackboard's original SD card.
const presets = [
  ['blue stable', 'SmthGrey', {}],
  ['red pulse 60 bpm', 'Vader', {
    baseColor: { r: 255, g: 0, b: 0 }, style: 'tempoLock', tempoBpm: 60, tempoDepth: 0.8, shimmer: 0,
  }],
  ['green stutter 2 s', 'Yoda', {
    baseColor: { r: 0, g: 255, b: 0 }, ignition: 'stutter', ignitionMs: 2000, retractionMs: 2000,
  }],
  ['aurora', 'Rainbow', { baseColor: { r: 0, g: 255, b: 160 }, style: 'aurora' }],
];

const profile = profiles.ALL_PROFILES.find((p) => p.id === '89sabers-v3.9');
const options = profiles.profileToConfigOptions(
  profile,
  presets.map(([presetName, fontName, config]) => ({
    presetName,
    fontName,
    styleCodes: [codegen.generateStyleCode({ ...BASE, ...config }, { comments: false })],
  })),
);
writeFileSync(process.argv[2], codegen.buildConfigFile(options));
