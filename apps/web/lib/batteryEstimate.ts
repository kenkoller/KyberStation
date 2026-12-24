// ─── How long the battery lasts ───
//
// Plays a typical minute of use on the design, the way the preview does, and
// adds up what the LEDs draw (lib/powerDraw.ts). A few seconds of each kind of
// moment are enough: they count for the share of the minute they stand for.

import { BladeEngine, type BladeConfig, type BladeTopology, type EffectType } from '@kyberstation/engine';
import { applyDesign, lightUp } from '@/lib/blade/litEngine';
import { playedConfig } from '@/lib/engineRenderMode';
import { BATTERY_DERATING, BOARD_IDLE_MA, BOARD_MAX_MA, getStripCount, isInHilt, ledMilliamps } from '@/lib/powerDraw';
import type { LightCount } from '@/lib/saberSetup';

const FRAME_MS = 25;

interface Moment {
  id: 'still' | 'swing' | 'clash' | 'blast' | 'lockup';
  label: string;
  /** Seconds of the minute. */
  share: number;
  /** Seconds played. */
  play: number;
  effect?: EffectType;
  /** Effects again after this many seconds. */
  every?: number;
  held?: boolean;
}

/** The minute, in the order it is played. */
export const TYPICAL_MINUTE: readonly Moment[] = [
  { id: 'still', label: 'held still', share: 36, play: 4 },
  { id: 'swing', label: 'swinging', share: 15, play: 4 },
  { id: 'clash', label: '4 clashes', share: 4, play: 3, effect: 'clash', every: 1 },
  { id: 'blast', label: '2 blaster bolts', share: 2, play: 2, effect: 'blast', every: 1 },
  { id: 'lockup', label: 'a lockup', share: 3, play: 2, effect: 'lockup', held: true },
];

export interface BatteryEstimate {
  /** Over the minute, board included. */
  averageMa: number;
  /** The brightest single frame, board included. */
  peakMa: number;
  peakAt: Moment['label'];
  /** Average for each part of the minute. */
  moments: Array<{ label: string; ma: number }>;
  /** More than the board is rated for. */
  overBoard: boolean;
}

/** What all lights of the saber draw in this frame, in mA. */
export function saberMilliamps(engine: BladeEngine, stripType: string | undefined, lights: LightCount): number {
  if (isInHilt(stripType)) return ledMilliamps(engine.bladeLeds(0).buffer, stripType);
  const blades = engine.topology.segments.reduce(
    (sum, { role }, i) => sum + ledMilliamps(engine.bladeLeds(i).buffer, stripType, 100, i === 0 || role === 'main-blade' ? lights.mainStrips : lights.otherStrips), 0);
  const { r, g, b } = engine.crystalColor;
  return blades + ledMilliamps([r, g, b], stripType, 100, lights.crystalLeds);
}

/** Play the minute a few frames at a time, so it can run between other work. */
export function* playMinute(
  design: BladeConfig,
  topology: BladeTopology,
  lights: LightCount = { mainStrips: getStripCount(design.stripType), otherStrips: 1, crystalLeds: 0 },
): Generator<void, BatteryEstimate> {
  const engine = new BladeEngine();
  engine.setTopology(topology);
  applyDesign(engine, design);
  lightUp(engine, design);
  const config = playedConfig(design);
  const { stripType } = design;

  const moments: BatteryEstimate['moments'] = [];
  let total = 0;
  let peak = 0;
  let peakAt: string = TYPICAL_MINUTE[0]!.label;
  for (const moment of TYPICAL_MINUTE) {
    const frames = (moment.play * 1000) / FRAME_MS;
    let sum = 0;
    for (let i = 0; i < frames; i++) {
      const seconds = (i * FRAME_MS) / 1000;
      if (moment.effect && (moment.held ? i === 0 : seconds % moment.every! === 0)) engine.triggerEffect(moment.effect);
      // A swing back and forth takes about a second and a half.
      engine.motion.targetSwing = moment.id === 'swing' ? Math.abs(Math.sin((seconds * Math.PI) / 0.75)) : 0;
      engine.motion.targetAngle = moment.id === 'swing' ? Math.sin((seconds * Math.PI) / 1.5) * 0.7 : 0;
      engine.update(FRAME_MS, config);
      const ma = saberMilliamps(engine, stripType, lights) + BOARD_IDLE_MA;
      sum += ma;
      if (ma > peak) [peak, peakAt] = [ma, moment.label];
      if (i % 4 === 3) yield;
    }
    if (moment.held && moment.effect) engine.releaseEffect(moment.effect);
    moments.push({ label: moment.label, ma: sum / frames });
    total += (sum / frames) * moment.share;
  }
  const minute = TYPICAL_MINUTE.reduce((all, m) => all + m.share, 0);
  return { averageMa: total / minute, peakMa: peak, peakAt, moments, overBoard: peak > BOARD_MAX_MA };
}

/** All at once, for tests and scripts. */
export function estimateBattery(design: BladeConfig, topology: BladeTopology, lights?: LightCount): BatteryEstimate {
  const run = playMinute(design, topology, lights);
  for (;;) {
    const step = run.next();
    if (step.done) return step.value;
  }
}

/** Hours of a lit blade from a battery of this size. */
export const hoursFrom = (capacityMah: number, averageMa: number): number => (capacityMah * BATTERY_DERATING) / averageMa;
