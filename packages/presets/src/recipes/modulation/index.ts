// Starter routes: each recipe shows one thing a route can do on the saber.
//
// To add one: create the file here, import it below, and add it to
// `MODULATION_RECIPES`, simple sources first and formulas after.
// `tests/modulation/recipes.test.ts` checks targets, sources and boards, and
// the web test `routingLive.test.ts` checks that every route really runs.

export type {
  ModulationRecipe,
  SerializedBinding,
  RecipeModulatorId,
  RecipeBindingCombinator,
  RecipeExpressionNode,
  RecipeSerializedExpression,
  RecipeBuiltInFnId,
  RecipeBinaryOp,
  RecipeUnaryOp,
} from './types.js';

export { REACTIVE_SHIMMER_RECIPE } from './reactive-shimmer.js';
export { SOUND_REACTIVE_MUSIC_RECIPE } from './sound-reactive-music.js';
export { ANGLE_REACTIVE_TIP_RECIPE } from './angle-reactive-tip.js';
export { CLASH_FLASH_WHITE_RECIPE } from './clash-flash-white.js';
export { TWIST_DRIVES_HUE_RECIPE } from './twist-drives-hue.js';
export { IDLE_HUE_DRIFT_RECIPE } from './idle-hue-drift.js';
export { SOUND_DRIVEN_HUE_RECIPE } from './sound-driven-hue.js';
export { TWIST_DRIVEN_SATURATION_RECIPE } from './twist-driven-saturation.js';
export { BREATHING_BLADE_RECIPE } from './breathing-blade.js';
export { HEARTBEAT_PULSE_RECIPE } from './heartbeat-pulse.js';
export { BATTERY_SAVER_RECIPE } from './battery-saver.js';

import type { ModulationRecipe } from './types.js';
import { REACTIVE_SHIMMER_RECIPE } from './reactive-shimmer.js';
import { SOUND_REACTIVE_MUSIC_RECIPE } from './sound-reactive-music.js';
import { ANGLE_REACTIVE_TIP_RECIPE } from './angle-reactive-tip.js';
import { CLASH_FLASH_WHITE_RECIPE } from './clash-flash-white.js';
import { TWIST_DRIVES_HUE_RECIPE } from './twist-drives-hue.js';
import { IDLE_HUE_DRIFT_RECIPE } from './idle-hue-drift.js';
import { SOUND_DRIVEN_HUE_RECIPE } from './sound-driven-hue.js';
import { TWIST_DRIVEN_SATURATION_RECIPE } from './twist-driven-saturation.js';
import { BREATHING_BLADE_RECIPE } from './breathing-blade.js';
import { HEARTBEAT_PULSE_RECIPE } from './heartbeat-pulse.js';
import { BATTERY_SAVER_RECIPE } from './battery-saver.js';

/** All starter recipes in display order: simple sources, then formulas. */
export const MODULATION_RECIPES: readonly ModulationRecipe[] = Object.freeze([
  REACTIVE_SHIMMER_RECIPE,
  SOUND_REACTIVE_MUSIC_RECIPE,
  ANGLE_REACTIVE_TIP_RECIPE,
  CLASH_FLASH_WHITE_RECIPE,
  TWIST_DRIVES_HUE_RECIPE,
  IDLE_HUE_DRIFT_RECIPE,
  SOUND_DRIVEN_HUE_RECIPE,
  TWIST_DRIVEN_SATURATION_RECIPE,
  BREATHING_BLADE_RECIPE,
  HEARTBEAT_PULSE_RECIPE,
  BATTERY_SAVER_RECIPE,
]);
