// ─── Types ───
export type {
  BladeDriverType,
  BladeRole,
  BladeSpec,
  BoardId,
  CustomFirmwareStatus,
  DeliveryPath,
  HardwareProfile,
  Provenance,
  WS2811DataPin,
} from './types.js';

// ─── Delivery guidance ───
export type { DeliveryGuidance } from './delivery.js';
export { getDeliveryGuidance } from './delivery.js';

// ─── Validators ───
export {
  getMainBlade,
  isKnownDataPin,
  validateProfile,
} from './validators.js';

// ─── Profile Registry & Helpers ───
export {
  ALL_PROFILES,
  all,
  byId,
  byVendor,
} from './profiles/index.js';

// ─── Individual Profiles ───
export { STOCK_PROFFIEBOARD_V3 } from './profiles/stock-proffieboard-v3.js';
export { SABERS89_V3_9 } from './profiles/89sabers-v3.9.js';
export { SABERS89_V3_9_BT } from './profiles/89sabers-v3.9-bt.js';
export { SABERTRIO_STANDARD } from './profiles/sabertrio-standard.js';

// ─── Layouts ───
export type { BladeUse, BladeWire, CrystalSetup, OtherWiring, SaberBlade, SaberLayout, SaberSetup, SaberShape } from './layout.js';
export {
  DATA_PINS, dataPinName, hasCrystal, MOST_OTHER_LEDS, POWER_PINS, powerPinName, saberBlades, saberWires,
  otherBladeNumbers, separateBlades, setupProblems, sharesPower, USE_NAMES, WIRINGS, wiresNeeded, wiringOf,
} from './layout.js';

// ─── Codegen Adapter ───
export type {
  CodegenBladeHardwareConfigLike,
  CodegenConfigOptionsLike,
  CodegenPresetEntryLike,
} from './codegen-adapter.js';
export { padPresetStyles, profileToConfigOptions } from './codegen-adapter.js';
