import { BUILT, IGNITION_STEPS, readSteps, SHORTEST_STEP } from '@kyberstation/codegen';
import type { BladeConfig, IgnitionStep } from '@kyberstation/engine';
import { newId } from './composition';

export type Direction = 'ignition' | 'retraction';
export type FullStep = Required<IgnitionStep>;
type Sketch = Omit<IgnitionStep, 'id'>;

export const STEPS_KEY = { ignition: 'ignitionSteps', retraction: 'retractionSteps' } as const;

const rgb = (r: number, g: number, b: number) => ({ r, g, b });
const WHITE = rgb(255, 255, 255);
const EMBER = rgb(255, 90, 0);

/** The steps with broken data put right, in the order they were made. */
export function stepsOf(value: unknown): FullStep[] {
  const made = Array.isArray(value) ? value.map((s) => (s as IgnitionStep | null)?.id) : [];
  const place = (s: FullStep) => (made.includes(s.id) ? made.indexOf(s.id) : made.length);
  return (readSteps(value) as FullStep[]).sort((a, b) => place(a) - place(b));
}

const round = (x: number) => Math.round(x * 10) / 10;

/** Moved to `start`, as long as before. */
export const moved = (s: FullStep, start: number): Partial<FullStep> =>
  ({ start: round(Math.max(0, Math.min(100 - s.length, start))) });
/** Its end stays where it is. */
export function startsAt(s: FullStep, start: number): Partial<FullStep> {
  const end = s.start + s.length;
  const at = round(Math.max(0, Math.min(end - SHORTEST_STEP, start)));
  return { start: at, length: round(end - at) };
}
/** Its start stays where it is. */
export const takes = (s: FullStep, length: number): Partial<FullStep> =>
  ({ length: round(Math.max(SHORTEST_STEP, Math.min(100 - s.start, length))) });

export function newStep(kind: IgnitionStep['kind'], direction: Direction): FullStep {
  const info = IGNITION_STEPS.find((s) => s.id === kind)!;
  const [start, length] = info.lights ? [0, 100] : kind === 'flash' ? [70, 30] : [0, 40];
  return {
    id: newId(), kind, start, length, pace: 'even', color: WHITE,
    from: direction === 'retraction' && info.lights ? 'tip' : 'hilt',
    to: direction === 'retraction' ? 0 : 100,
  };
}

// ─── Starters ───

export interface StepStarter { name: string; about: string; ms: number; steps: Sketch[] }

export const STEP_STARTERS: Record<Direction, readonly StepStarter[]> = {
  ignition: [
    { name: 'Charge and go', about: 'A glow builds at the hilt, then the blade shoots out.', ms: 900, steps: [
      { kind: 'glow', start: 0, length: 55, from: 'hilt', color: WHITE },
      { kind: 'wipe', start: 50, length: 35, from: 'hilt', pace: 'slower' },
      { kind: 'flash', start: 82, length: 18, color: WHITE },
    ] },
    { name: 'False start', about: 'Gets a third of the way, drops back, then makes it.', ms: 1100, steps: [
      { kind: 'slide', start: 0, length: 25, to: 35 },
      { kind: 'slide', start: 32, length: 15, to: 5 },
      { kind: 'sparks', start: 25, length: 30, color: EMBER },
      { kind: 'slide', start: 55, length: 35, to: 100 },
    ] },
    { name: 'Storm front', about: 'Sparks everywhere while the blade fades in under them.', ms: 1200, steps: [
      { kind: 'sparks', start: 0, length: 75, color: rgb(170, 200, 255) },
      { kind: 'fade', start: 30, length: 60, pace: 'faster' },
      { kind: 'flicker', start: 45, length: 40 },
    ] },
    { name: 'Meet in the middle', about: 'Both ends light up and close in, with a flash where they meet.', ms: 700, steps: [
      { kind: 'wipe', start: 0, length: 65, from: 'ends', pace: 'faster' },
      { kind: 'wave', start: 62, length: 38, from: 'center', color: WHITE },
    ] },
    { name: 'Knock, knock', about: 'Two waves run up the dark blade before it lights.', ms: 1300, steps: [
      { kind: 'wave', start: 0, length: 28, from: 'hilt', color: WHITE },
      { kind: 'wave', start: 28, length: 28, from: 'hilt', color: WHITE },
      { kind: 'wipe', start: 60, length: 40, from: 'hilt' },
    ] },
    { name: 'Molten pour', about: 'Orange fills the blade first, then cools to your color.', ms: 1200, steps: [
      { kind: 'fill', start: 0, length: 100, from: 'hilt', color: EMBER },
      { kind: 'fade', start: 50, length: 50 },
    ] },
  ],
  retraction: [
    { name: 'Power cut', about: 'Flickers, then drops into the hilt.', ms: 900, steps: [
      { kind: 'flicker', start: 0, length: 60 },
      { kind: 'wipe', start: 50, length: 50, from: 'tip', pace: 'faster' },
    ] },
    { name: 'Second thoughts', about: 'Half way down, back up a little, then gone.', ms: 1100, steps: [
      { kind: 'slide', start: 0, length: 35, to: 45 },
      { kind: 'slide', start: 38, length: 20, to: 70 },
      { kind: 'slide', start: 62, length: 38, to: 0 },
    ] },
    { name: 'Cool down', about: 'The blade fades and sparks stay behind.', ms: 1500, steps: [
      { kind: 'fade', start: 0, length: 60 },
      { kind: 'sparks', start: 30, length: 70, color: EMBER },
    ] },
    { name: 'Hilt catch', about: 'Shoots down and flares at the hilt.', ms: 800, steps: [
      { kind: 'wipe', start: 0, length: 60, from: 'tip', pace: 'faster' },
      { kind: 'glow', start: 35, length: 40, from: 'hilt', color: WHITE },
    ] },
    { name: 'Closing eye', about: 'Goes dark from both ends with a last flash in the middle.', ms: 900, steps: [
      { kind: 'wipe', start: 0, length: 75, from: 'ends' },
      { kind: 'glow', start: 45, length: 50, from: 'center', color: WHITE },
    ] },
  ],
};

export const stepsFrom = (sketch: readonly Sketch[]): IgnitionStep[] => sketch.map((s) => ({ ...s, id: newId() }));

/** What to add to a design that switches to its own steps for the first time. */
export function withSteps(direction: Direction, id: string, config: BladeConfig): Partial<BladeConfig> {
  if (id !== BUILT || Array.isArray(config[STEPS_KEY[direction]])) return {};
  const { steps, ms } = STEP_STARTERS[direction][0]!;
  const time = `${direction}Ms` as const;
  return { [STEPS_KEY[direction]]: stepsFrom(steps), [time]: Math.max(ms, config[time]) };
}

// ─── The other direction, backwards ───

const OPPOSITE = { hilt: 'tip', tip: 'hilt', center: 'ends', ends: 'center' } as const;
const PACED = { even: 'even', faster: 'slower', slower: 'faster' } as const;

/** The steps of one direction played in reverse, for the other. */
export function backwards(steps: readonly FullStep[], from: Direction): FullStep[] {
  const slides = steps.filter((s) => s.kind === 'slide').sort((a, b) => a.start - b.start);
  return [...steps].reverse().map((s): FullStep => {
    const before = slides[slides.indexOf(s) - 1];
    return {
      ...s,
      id: newId(),
      start: round(Math.max(0, 100 - s.start - s.length)),
      from: OPPOSITE[s.from],
      pace: PACED[s.pace],
      to: s.kind !== 'slide' ? s.to : before ? before.to : from === 'ignition' ? 0 : 100,
    };
  });
}

/** One step in words, for its row and for screen readers. */
export function stepName(s: FullStep): string {
  const { label, from, to } = IGNITION_STEPS.find((k) => k.id === s.kind)!;
  if (to) return `${label} to ${s.to <= 0 ? 'the hilt' : s.to >= 100 ? 'the tip' : `${Math.round(s.to)}%`}`;
  if (!from) return label;
  return `${label}, ${{ hilt: 'hilt', tip: 'tip', center: 'middle', ends: 'both ends' }[s.from]}`;
}
