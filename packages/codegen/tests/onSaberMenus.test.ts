import { describe, expect, it } from 'vitest';
import { buildConfigFile } from '../src/index.js';

const build = (fett263Defines: string[]) =>
  buildConfigFile({
    boardType: 'proffieboard_v3',
    propFile: 'saber_fett263_buttons.h',
    numBlades: 1,
    numButtons: 2,
    volume: 1500,
    clashThresholdG: 3,
    maxClashStrength: 200,
    fett263Defines,
    presets: [],
    bladeConfig: [],
  });
const EDIT = 'FETT263_EDIT_MODE_MENU';
const SETTINGS = 'FETT263_EDIT_SETTINGS_MENU';

// ProffieOS stops the build if a menu lacks ENABLE_ALL_EDIT_OPTIONS, or if
// both menus are defined.
describe('on-saber menus', () => {
  it.each([[[EDIT]], [[SETTINGS]], [[SETTINGS, EDIT]]])('%j builds', (defines) => {
    const config = build(defines);
    expect(config).toContain('#define ENABLE_ALL_EDIT_OPTIONS');
    expect(config.match(/#define FETT263_EDIT_\w+_MENU/g)).toHaveLength(1);
  });

  it('are off unless asked for', () => {
    expect(build(['FETT263_MULTI_PHASE'])).not.toContain('ENABLE_ALL_EDIT_OPTIONS');
  });
});
