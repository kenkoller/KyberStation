import type { HardwareProfile } from '../types.js';

/**
 * 89sabers V3.9 (non-BT) chassis profile.
 *
 * Sourced verbatim from `89V3_allfont.h` in CCSabers' published OS 7.12
 * config pack:
 *   https://www.ccsabers.com/blogs/tutorials/ccsabers-89sabers-proffieboard-v3-9-config-files-full-os-7-12-pack
 *
 * Dual-blade topology: 128-LED main blade on `bladePin` plus a 30-LED
 * crystal chamber on `blade2Pin`. Board is mounted USB-toward-blade in
 * the hilt, requires `ENABLE_SERIAL` for the Fett263 prop's serial menu.
 *
 * Provenance: `community-validated`. The CCSabers pack is reseller-
 * published (not 89sabers-direct). Boot-confirmed on 2026-12-23: a
 * config.h built from this profile was compiled, flashed and tried in the
 * hilt with a blade, 11 presets including the motion styles. See
 * docs/BENCH_TEST_BLACKBOARD.md.
 *
 * MOTION_TIMEOUT note: `89V3_allfont.h` defines `MOTION_TIMEOUT` twice
 * inside the same `CONFIG_TOP` block — line 30 sets `60 * 3 * 1000`
 * (180000 ms) and line 44 redefines it to `60 * 3 * 800` (144000 ms).
 * The C preprocessor takes the latter, so this profile captures the
 * effective post-redefinition value (144000 ms ≈ 2.4 min). The line 44
 * redefinition may have been an intentional power-saving tweak or a
 * leftover debug override — worth confirming with 89sabers / CCSabers.
 */
export const SABERS89_V3_9: HardwareProfile = {
  id: '89sabers-v3.9',
  vendor: '89sabers',
  model: 'V3.9',
  boardId: 'proffieboard-v3',
  boardChip: 'STM32L452RE',

  numBlades: 2,
  numButtons: 2,
  defaultVolume: 1800,
  // The shop's own file says 4.5, which needs a hard hit. Tried on a saber on
  // 2026-12-25: 2.0 and 1.5 both work, and 1.5 felt best.
  clashThresholdG: 2,
  orientation: 'USB_TOWARDS_BLADE',
  enableSerial: true,
  propFile: 'saber_fett263_buttons.h',
  propDefines: [
    'DISABLE_DIAGNOSTIC_COMMANDS',
    'FETT263_MULTI_PHASE',
    'FETT263_TWIST_ON_NO_BM',
    'FETT263_TWIST_ON',
    'FETT263_TWIST_OFF',
    'FETT263_STAB_ON_NO_BM',
    'FETT263_STAB_ON',
    'FETT263_SWING_ON_SPEED 500',
    'FETT263_SWING_ON_NO_BM',
    'FETT263_SWING_ON',
    'FETT263_SWING_OFF',
    'FETT263_THRUST_ON',
    'FETT263_THRUST_OFF',
    'FETT263_DISABLE_COPY_PRESET',
  ],
  motionTimeoutMs: 144000,

  blades: [
    {
      type: 'ws281x',
      ledCount: 128,
      dataPin: 'bladePin',
      colorOrder: 'Color8::GRB',
      powerPins: ['bladePowerPin2', 'bladePowerPin3'],
      role: 'main',
    },
    {
      type: 'ws281x',
      ledCount: 30,
      dataPin: 'blade2Pin',
      colorOrder: 'Color8::GRB',
      powerPins: ['bladePowerPin4', 'bladePowerPin5'],
      role: 'crystal',
    },
  ],

  source: 'community-validated',
  validatedBy: ['kenkoller'],
  recommendedDelivery: 'compile-flash',
  customFirmware: 'works',
  notes:
    // MOTION_TIMEOUT: line 44 of 89V3_allfont.h (60 * 3 * 800 = 144000 ms) overrides line 30 (180000 ms).
    "The values come from CCSabers' own config files for ProffieOS 7.12 (89V3_allfont.h). " +
    'Confirmed on a real saber on 2026-12-23 with a design made here.',
};
