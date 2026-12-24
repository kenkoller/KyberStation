import type { BladeConfig, BladeEngine, ModulationPayload } from '@kyberstation/engine';

/** What a hand would do to show off a blade. */
export type Trick =
  | 'tilt' | 'raise' | 'lower' | 'swing' | 'twist' | 'still' | 'clash' | 'charge' | 'lockup' | 'combo' | 'spells' | 'gauge'
  | 'blast' | 'arm' | 'stab' | 'force' | 'drag' | 'melt' | 'lightning' | 'struggle' | 'stopShort';

/** The input each style reads; see the styles in packages/engine/src/styles. */
const TRICKS: Readonly<Record<string, Trick>> = {
  duality: 'tilt',
  hourglass: 'tilt',
  gravity: 'tilt',
  rollingStar: 'tilt',
  frequency: 'twist',
  kyberDial: 'twist',
  vortex: 'twist',
  battleScars: 'clash',
  echo: 'clash',
  highStriker: 'clash',
  resonance: 'clash',
  combo: 'combo',
  twoSpells: 'spells',
  fuelGauge: 'gauge',
  kineticBattery: 'charge',
  meltdown: 'lockup',
  zen: 'still',
  comet: 'swing',
  darksaber: 'swing',
  dragonsBreath: 'swing',
  fury: 'swing',
  ghost: 'swing',
  heartbeat: 'swing',
  livingDarksaber: 'swing',
  neutron: 'swing',
  storm: 'swing',
  tidal: 'swing',
  torrent: 'swing',
};

/** What sets off a phase, a reaction, a moving layer, a route or an effect look. */
const SET_OFF_BY: Readonly<Record<string, Trick>> = {
  up: 'raise',
  down: 'lower',
  level: 'lower',
  angle: 'tilt',
  tilt: 'tilt',
  twist: 'twist',
  swing: 'swing',
  still: 'still',
  clash: 'clash',
  hardClash: 'clash',
  clashes: 'combo',
  blast: 'blast',
  stab: 'stab',
  force: 'force',
  lockup: 'lockup',
  drag: 'drag',
  melt: 'melt',
  lightning: 'lightning',
};

/** Looks that take more than setting off their effect. */
const LOOK_TRICKS: Readonly<Record<string, Trick>> = { struggle: 'struggle', whip: 'stopShort' };

/** What sets off a blade that is written in code. Its first cause counts. */
const CODE_TRICKS: ReadonlyArray<readonly [RegExp, Trick]> = [
  [/\bEFFECT_CLASH\b/, 'clash'],
  [/\bEFFECT_BLAST\b/, 'blast'],
  [/\bEFFECT_STAB\b/, 'stab'],
  [/\bEFFECT_FORCE\b/, 'force'],
  [/\bBladeAngle\w*</, 'tilt'],
  [/\bTwistAngle\w*</, 'twist'],
  [/\bSwing(Speed|Acceleration)\w*</, 'swing'],
];

/** Presets that show best with another move than their first cause, by name. */
const NAMED_TRICKS: Readonly<Record<string, Trick>> = {
  'Bleeding Crystal': 'combo', Snake: 'combo', Stacker: 'combo', Detonator: 'arm', Frostbite: 'still', 'Lightning Rod': 'raise',
  'Thin Ice': 'still', 'Candle Walk': 'still', Pinball: 'blast',
};

const codeTrick = (code: string): Trick | null => CODE_TRICKS.find(([cause]) => cause.test(code))?.[1] ?? null;

/** Null for blades that react to nothing. Light Painter is one: its dots only draw rings when the saber itself moves. */
export function trickFor(config: BladeConfig): Trick | null {
  const named = NAMED_TRICKS[config.name ?? ''];
  if (named) return named;
  if (config.importedRawCode) return codeTrick(config.importedRawCode);
  const shown = (config.reactions ?? []).filter((r) => !r.off);
  const causes = [
    (config.phases?.length ?? 0) > 1 ? config.phaseSwitch?.by : null,
    // A layer that moves up or down by itself needs no hand.
    ...(config.layers ?? []).map((l) => (l.hidden || l.moves === 'up' || l.moves === 'down' ? null : l.moves)),
    ...shown.map((r) => r.while),
    ...shown.map((r) => r.when),
    ...((config.modulation as ModulationPayload | undefined)?.bindings ?? []).map((b) => (b.bypassed ? null : b.source)),
    config.motionSwingBrighten || config.motionSwingColorShift ? 'swing' : null,
  ].map((c) => SET_OFF_BY[c ?? '']);
  // Last, because a look is often only a detail of a blade that does more.
  const looks = Object.entries(config.effectLooks ?? {}).map(([effect, look]) => look && (LOOK_TRICKS[look] ?? SET_OFF_BY[effect]));
  return TRICKS[config.style] ?? [...causes, ...looks].find((t) => !!t) ?? null;
}

const wave = (ms: number, period: number) => Math.sin((ms / period) * Math.PI * 2);

/** Move the blade for the frame `ms` into the trick; `dt` is the time since the last. */
export function playTrick(engine: BladeEngine, trick: Trick, ms: number, dt: number): void {
  const { motion } = engine;
  /** True once each `period`, at `at`. */
  const due = (at: number, period: number) => (ms % period) >= at && (ms % period) - dt < at;

  switch (trick) {
    case 'tilt':
      // Down first: sand and stars have somewhere to go.
      motion.targetAngle = -wave(ms, 7000);
      break;
    case 'raise':
    case 'lower':
      // Long enough at both ends for what only happens after a while.
      motion.targetAngle = Math.max(-1, Math.min(1, (trick === 'raise' ? 2.5 : -2.5) * wave(ms, 10000)));
      break;
    case 'blast':
      if (due(200, 1000)) engine.triggerEffect('blast', { position: [0.65, 0.35, 0.8][Math.floor(ms / 1000) % 3] });
      break;
    case 'arm':
      // Once, and then time to count down.
      if (due(200, 8000)) engine.triggerEffect('blast');
      break;
    case 'stab':
    case 'force':
      if (due(200, 8000)) engine.triggerEffect(trick);
      break;
    case 'twist':
      motion.targetTwist = wave(ms, 5000);
      break;
    case 'swing':
      motion.targetSwing = Math.max(0, wave(ms, 1600));
      break;
    case 'still':
      motion.targetSwing = ms % 5000 > 3200 && ms % 5000 < 4200 ? 0.8 : 0;
      break;
    case 'clash':
      if (due(200, 1500)) {
        const turn = Math.floor(ms / 1500) % 3;
        engine.triggerEffect('clash', { strength: [5, 9, 14][turn], position: [0.65, 0.35, 0.8][turn] });
      }
      break;
    case 'charge':
      motion.targetSwing = ms % 5000 < 3000 && ms % 600 < 300 ? 0.9 : 0;
      if (due(3500, 5000)) engine.triggerEffect('clash', { strength: 9 });
      break;
    case 'combo':
      // Five quick clashes, then long enough for it to start over.
      if (ms % 8000 < 3500 && due(200, 700)) engine.triggerEffect('clash', { strength: 9 });
      break;
    case 'spells':
      if (due(200, 9000)) engine.triggerUserEffect(3);
      if (due(4700, 9000)) engine.triggerUserEffect(4);
      break;
    case 'gauge':
      // Partly used, so it looks like a meter.
      engine.batteryLevel = 0.65;
      motion.targetAngle = ms % 6000 > 500 && ms % 6000 < 4000 ? -1 : 0;
      break;
    case 'lockup':
    case 'drag':
    case 'melt':
    case 'lightning':
      if (due(200, 7500)) engine.triggerEffect(trick);
      if (due(5400, 7500)) engine.releaseEffect(trick);
      break;
    case 'struggle':
      // Blades locked: win ground, then lose it.
      if (due(200, 7500)) engine.triggerEffect('lockup');
      if (due(6400, 7500)) engine.releaseEffect('lockup');
      motion.targetAngle = ms % 7500 < 6400 ? wave(ms % 7500, 6400) : 0;
      break;
    case 'stopShort':
      motion.targetSwing = ms % 2400 < 700 ? 1 : 0;
      break;
  }
}

/** Milliseconds of its trick that a still picture is taken after. Without it these look off, or plain. */
const POSES: Readonly<Record<string, number>> = {
  kineticBattery: 2000, battleScars: 900, comet: 420, ghost: 420,
  // Presets, by name: at rest these are one plain color. Every second here is
  // 60 frames to work out before a card can be drawn, so keep them short.
  Aftershock: 1560, 'Bell Tower': 330, Bullwhip: 980, Fireflies: 2600, 'Hit Points': 2700, Mended: 2900,
  'Return to Sender': 500, 'Short Fuse': 2700, Sinkhole: 640, 'Six Shots': 2700, 'Split Light': 800,
  Stinger: 2200, 'Tug of War': 2600,
  'Bleeding Crystal': 1900, Eclipse: 420, Fireworks: 1050, 'Glow Stick': 1000, 'Lightning Rod': 1300, Sonar: 520, Stacker: 2600,
};

/** Bring a lit blade into the state its picture should show. */
export function strikePose(engine: BladeEngine, config: BladeConfig): void {
  const trick = trickFor(config);
  const until = POSES[config.style] ?? POSES[config.name ?? ''] ?? 0;
  const step = 16;
  if (!trick) return;
  for (let ms = step; ms <= until; ms += step) {
    playTrick(engine, trick, ms, step);
    engine.update(step, config);
  }
  if (until > 0) engine.motion.targetSwing = 0;
}
