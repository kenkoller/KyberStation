import type { IgnitionAnimation } from '../types.js';
import { StandardIgnition } from './StandardIgnition.js';
import { ScrollIgnition } from './ScrollIgnition.js';
import { CenterIgnition } from './CenterIgnition.js';
import { SparkIgnition } from './SparkIgnition.js';
import { WipeIgnition } from './WipeIgnition.js';
import { StutterIgnition } from './StutterIgnition.js';
import { GlitchIgnition } from './GlitchIgnition.js';
import { TwistIgnition } from './TwistIgnition.js';
import { SwingIgnition } from './SwingIgnition.js';
import { StabIgnition } from './StabIgnition.js';
import { CustomCurveIgnition } from './CustomCurveIgnition.js';
import { FadeoutRetraction } from './FadeoutRetraction.js';
import { ShatterRetraction } from './ShatterRetraction.js';
import { FractureIgnition } from './FractureIgnition.js';
import { FlickerOutRetraction } from './FlickerOutRetraction.js';
import { UnravelRetraction } from './UnravelRetraction.js';
import { CrackleIgnition } from './CrackleIgnition.js';
import { DissolveRetraction } from './DissolveRetraction.js';
import { FlashFillIgnition } from './FlashFillIgnition.js';
import { PulseWaveIgnition } from './PulseWaveIgnition.js';
import { DripUpIgnition } from './DripUpIgnition.js';
import { DrainRetraction } from './DrainRetraction.js';
import { ImplodeRetraction } from './ImplodeRetraction.js';
import { EvaporateRetraction } from './EvaporateRetraction.js';
import { SpaghettifyRetraction } from './SpaghettifyRetraction.js';
import { HyperspaceIgnition } from './HyperspaceIgnition.js';
import { SummonIgnition } from './SummonIgnition.js';
import { SeismicIgnition } from './SeismicIgnition.js';
import { BuiltTransition } from './BuiltTransition.js';
import { CodeTransition } from './CodeTransition.js';
import { IGNITION_CODE, RETRACTION_CODE } from './transitionCode.js';

export { BaseIgnition } from './BaseIgnition.js';
export { StandardIgnition } from './StandardIgnition.js';
export { ScrollIgnition } from './ScrollIgnition.js';
export { CenterIgnition } from './CenterIgnition.js';
export { SparkIgnition } from './SparkIgnition.js';
export { WipeIgnition } from './WipeIgnition.js';
export { StutterIgnition } from './StutterIgnition.js';
export { GlitchIgnition } from './GlitchIgnition.js';
export { TwistIgnition } from './TwistIgnition.js';
export { SwingIgnition } from './SwingIgnition.js';
export { StabIgnition } from './StabIgnition.js';
export { CustomCurveIgnition } from './CustomCurveIgnition.js';
export { FadeoutRetraction } from './FadeoutRetraction.js';
export { ShatterRetraction } from './ShatterRetraction.js';
export { FractureIgnition } from './FractureIgnition.js';
export { FlickerOutRetraction } from './FlickerOutRetraction.js';
export { UnravelRetraction } from './UnravelRetraction.js';
export { CrackleIgnition } from './CrackleIgnition.js';
export { DissolveRetraction } from './DissolveRetraction.js';
export { FlashFillIgnition } from './FlashFillIgnition.js';
export { PulseWaveIgnition } from './PulseWaveIgnition.js';
export { DripUpIgnition } from './DripUpIgnition.js';
export { DrainRetraction } from './DrainRetraction.js';
export { ImplodeRetraction } from './ImplodeRetraction.js';
export { EvaporateRetraction } from './EvaporateRetraction.js';
export { SpaghettifyRetraction } from './SpaghettifyRetraction.js';
export { HyperspaceIgnition } from './HyperspaceIgnition.js';
export { SummonIgnition } from './SummonIgnition.js';
export { SeismicIgnition } from './SeismicIgnition.js';
export { paceFor } from './pace.js';

// ─── Xenopixel Ignition Registry ───
export {
  XENO_IGNITION_MAP,
  XENO_IGNITION_REGISTRY,
  createXenoIgnition,
  xenoIgnitionIdToStyleId,
  XenoStandardIgnition,
  XenoVelocityIgnition,
  XenoTorchIgnition,
  XenoBlasterIgnition,
  XenoGhostIgnition,
  XenoStackIgnition,
  XenoFoldTileIgnition,
  XenoWordIgnition,
  XenoFaserIgnition,
  XenoBrokenIgnition,
} from './xenopixel/index.js';

/** Ignitions or retractions that exist only as ProffieOS code. */
const asCode = (all: Readonly<Record<string, string>>, retracts: boolean): Record<string, () => IgnitionAnimation> =>
  Object.fromEntries(Object.entries(all).map(([id, code]) => [id, () => new CodeTransition(id, code, retracts)]));

/** Whether the preview should run the exported code instead of a mask. */
export function runsAsCode(id: string, retracts: boolean): boolean {
  return id === 'built' || id === 'custom-curve' || id in (retracts ? RETRACTION_CODE : IGNITION_CODE);
}

/** Registry mapping ignition style IDs to their constructors. */
export const IGNITION_REGISTRY: Record<string, () => IgnitionAnimation> = {
  standard: () => new StandardIgnition(),
  scroll: () => new ScrollIgnition(),
  center: () => new CenterIgnition(),
  spark: () => new SparkIgnition(),
  wipe: () => new WipeIgnition(),
  stutter: () => new StutterIgnition(),
  glitch: () => new GlitchIgnition(),
  twist: () => new TwistIgnition(),
  swing: () => new SwingIgnition(),
  stab: () => new StabIgnition(),
  'custom-curve': () => new CustomCurveIgnition(false),
  crackle: () => new CrackleIgnition(),
  fracture: () => new FractureIgnition(),
  'flash-fill': () => new FlashFillIgnition(),
  'pulse-wave': () => new PulseWaveIgnition(),
  'drip-up': () => new DripUpIgnition(),
  hyperspace: () => new HyperspaceIgnition(),
  summon: () => new SummonIgnition(),
  seismic: () => new SeismicIgnition(),
  ...asCode(IGNITION_CODE, false),
  built: () => new BuiltTransition(false),
};

/** Registry mapping retraction style IDs to their constructors. */
export const RETRACTION_REGISTRY: Record<string, () => IgnitionAnimation> = {
  standard: () => new StandardIgnition(),
  scroll: () => new ScrollIgnition(),
  center: () => new CenterIgnition(),
  fadeout: () => new FadeoutRetraction(),
  shatter: () => new ShatterRetraction(),
  'custom-curve': () => new CustomCurveIgnition(true),
  dissolve: () => new DissolveRetraction(),
  flickerOut: () => new FlickerOutRetraction(),
  unravel: () => new UnravelRetraction(),
  drain: () => new DrainRetraction(),
  implode: () => new ImplodeRetraction(),
  evaporate: () => new EvaporateRetraction(),
  spaghettify: () => new SpaghettifyRetraction(),
  ...asCode(RETRACTION_CODE, true),
  built: () => new BuiltTransition(true),
};

/** Create a new ignition animation instance by ID. */
export function createIgnition(id: string): IgnitionAnimation {
  const factory = IGNITION_REGISTRY[id];
  if (!factory) {
    console.warn(`Unknown ignition type: "${id}", falling back to standard`);
    return new StandardIgnition();
  }
  return factory();
}

/** Create a new retraction animation instance by ID. */
export function createRetraction(id: string): IgnitionAnimation {
  const factory = RETRACTION_REGISTRY[id];
  if (!factory) {
    console.warn(`Unknown retraction type: "${id}", falling back to standard`);
    return new StandardIgnition();
  }
  return factory();
}
