import type { BladeConfig, BladeEngine } from '@kyberstation/engine';

/** What a hand would do to show off a blade. */
export type Trick = 'tilt' | 'swing' | 'twist' | 'still' | 'clash' | 'charge' | 'lockup';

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
  highStriker: 'clash',
  resonance: 'clash',
  kineticBattery: 'charge',
  meltdown: 'lockup',
  zen: 'still',
  comet: 'swing',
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

/** Null for blades that react to nothing. Light Painter is one: its dots only draw rings when the saber itself moves. */
export function trickFor(config: BladeConfig): Trick | null {
  return TRICKS[config.style] ?? null;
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
    case 'lockup':
      if (due(200, 7500)) engine.triggerEffect('lockup');
      if (due(5400, 7500)) engine.releaseEffect('lockup');
      break;
  }
}

/** Milliseconds of its trick that a still picture is taken after. Without it these look off, or plain. */
const POSES: Readonly<Record<string, number>> = { kineticBattery: 2000, battleScars: 900 };

/** Bring a lit blade into the state its picture should show. */
export function strikePose(engine: BladeEngine, config: BladeConfig): void {
  const trick = trickFor(config);
  const until = POSES[config.style] ?? 0;
  const step = 16;
  if (!trick) return;
  for (let ms = step; ms <= until; ms += step) {
    playTrick(engine, trick, ms, step);
    engine.update(step, config);
  }
  if (until > 0) engine.motion.targetSwing = 0;
}
