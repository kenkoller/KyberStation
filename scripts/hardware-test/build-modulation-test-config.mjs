#!/usr/bin/env node
// Build a ProffieOS config.h that shows a live route on a real saber: the
// blade is blue while held still and turns red as it swings.
//
//   node scripts/hardware-test/build-modulation-test-config.mjs [out.h]
//
// The output is what KyberStation exports, untouched. The color change needs
// no sound, so it also shows on a board without an SD card.
//
// Default output: ProffieOS/config/v3-modulation-test.h
// Needs built packages (pnpm build).

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { generateStyleCode, buildConfigFile, describeRoutes } from '../../packages/codegen/dist/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');
const OUT_PATH = resolve(process.argv[2] ?? resolve(REPO_ROOT, 'ProffieOS', 'config', 'v3-modulation-test.h'));

// Mirror of apps/web/stores/bladeStore.ts DEFAULT_CONFIG (Obi-Wan ANH).
// Keep in sync with that store; see CANONICAL_DEFAULT_CONFIG drift sentinel.
const baseConfig = {
  name: 'Obi-Wan ANH',
  baseColor: { r: 0, g: 140, b: 255 },
  clashColor: { r: 255, g: 255, b: 255 },
  lockupColor: { r: 255, g: 200, b: 80 },
  blastColor: { r: 255, g: 255, b: 255 },
  style: 'stable',
  ignition: 'standard',
  retraction: 'standard',
  ignitionMs: 300,
  retractionMs: 800,
  shimmer: 0.1,
  ledCount: 144,
};

// Swing moves each channel of the base color: Rgb<0,140,255> at rest,
// Rgb<255,41,41> at full swing.
const swingTo = (target, amount) => ({
  id: `hwtest-swing-${target}`,
  source: 'swing',
  expression: null,
  target,
  combinator: 'add',
  amount,
  label: `Swing moves ${target}`,
  bypassed: false,
});
const config = {
  ...baseConfig,
  modulation: {
    version: 1,
    bindings: [
      swingTo('baseColor.r', 1),
      swingTo('baseColor.g', -0.39),
      swingTo('baseColor.b', -0.84),
    ],
  },
};

// A route that can't run on the saber is left out of the code, which would
// make this a test of nothing.
const missing = describeRoutes(config).filter((route) => !route.live);
if (missing.length > 0) {
  for (const { target, note } of missing) process.stderr.write(`ERROR: ${target} is not live: ${note}\n`);
  process.exit(1);
}

const styleCode = generateStyleCode(config, { comments: false, editMode: false });
process.stderr.write(`--- Style ---\n${styleCode}\n-------------\n`);

// The same call the editor makes, with this one preset.
const configH = buildConfigFile({
  boardType: 'proffieboard_v3',
  numBlades: 1,
  numButtons: 2,
  volume: 1500,
  clashThresholdG: 3.0,
  maxClashStrength: 200,
  propFile: 'saber_fett263_buttons.h',
  fett263Defines: ['MOTION_TIMEOUT 60 * 15 * 1000'],
  presets: [
    {
      fontName: 'font1',
      styleCodes: [styleCode],
      presetName: 'modulation-test',
    },
  ],
  bladeConfig: [
    {
      type: 'ws281x',
      ledCount: 144,
      pin: 'bladePin',
      colorOrder: 'Color8::GRB',
      powerPins: ['bladePowerPin2', 'bladePowerPin3'],
    },
  ],
});

mkdirSync(dirname(OUT_PATH), { recursive: true });
writeFileSync(OUT_PATH, configH, 'utf8');

process.stdout.write(OUT_PATH + '\n');
