import { goToPhase } from '@kyberstation/codegen';
import type { BladeConfig, PhaseSwitch } from '@kyberstation/engine';
import { newId } from '@/lib/composition';
import { PHASE_SETS, addPhase, withPhaseSet } from '@/lib/phases';
import { HARD, SOFT, type Example, type Move, type Show } from './show';

export interface PhaseExample extends Example {
  /** The open blade is the first phase. The others put a whole new blade in its place. */
  keeps: boolean;
}

/** The open design with a second look, and what switches to it. The first phase stays the one being edited. */
function withSecondLook(design: BladeConfig, look: Partial<BladeConfig>, name: string, by: PhaseSwitch['by']): BladeConfig {
  return goToPhase({ ...addPhase(design, look, name), phaseSwitch: { by } }, 0);
}

const HITS: readonly Move[] = Array.from({ length: 12 }, (_, i) => ({ at: 200 + i * 450, hit: SOFT, say: `Hit ${i + 1}` }));

const SETS: Readonly<Record<string, { says: string; show: Show }>> = {
  'Light and dark': {
    says: 'A calm blue blade. Color change on the hilt turns it wild and red, and once more turns it back.',
    show: { ms: 4800, still: 1600, moves: [{ at: 0, say: 'Light' }, { at: 900, next: true, say: 'Color change' }, { at: 3300, next: true, say: 'Color change' }] },
  },
  'Anger rises': {
    says: 'It starts calm and blue. Every fourth hit makes it angrier: first orange, then burning red, then calm again.',
    show: { ms: 6800, still: 2700, moves: HITS },
  },
  'Four elements': {
    says: 'Each Force effect brings the next element: fire, water, earth and air.',
    show: { ms: 8000, still: 2500, moves: [{ at: 0, say: 'Fire' }, ...[1500, 3100, 4700, 6300].map((at): Move => ({ at, start: 'force', say: 'Force effect' }))] },
  },
  'A new blade every time': {
    says: 'Every time you light it, it has another color: blue, green, purple, then gold.',
    show: {
      ms: 9000, still: 2900,
      moves: [0, 1, 2].flatMap((i): Move[] => [{ at: 700 + i * 2700, light: false, say: 'Off' }, { at: 2000 + i * 2700, light: true, say: 'On' }]),
    },
  },
};

export const PHASE_EXAMPLES: readonly PhaseExample[] = [
  {
    id: 'wild', name: 'Wild when hit hard', keeps: true,
    says: 'Your blade, until a hard hit makes it crackle. The next hard hit calms it again.',
    on: (design) => withSecondLook(design, { style: 'unstable', shimmer: 0.4 }, 'Wild', 'hardClash'),
    show: { ms: 6000, still: 2100, until: 3000, moves: [{ at: 200, hit: SOFT, say: 'Soft hit' }, { at: 1500, hit: HARD, say: 'Hard hit' }, { at: 4000, hit: HARD, say: 'Hard hit' }] },
  },
  {
    id: 'dim', name: 'Dim on demand', keeps: true,
    says: 'Color change on the hilt dims your blade to a quarter of its light. Once more, and it is bright again.',
    on: (design) => withSecondLook(design, {
      layers: [...(design.layers ?? []).slice(0, 7), {
        id: newId(), kind: 'color', color: { r: 0, g: 0, b: 0 }, strength: 75, from: 0, to: 100, softness: 20, moves: 'none',
      }],
    }, 'Dimmed', 'menu'),
    show: { ms: 4800, still: 1900, moves: [{ at: 900, next: true, say: 'Color change' }, { at: 3300, next: true, say: 'Color change' }] },
  },
  ...PHASE_SETS.map((set): PhaseExample => ({
    id: set.name, name: set.name, keeps: false, ...SETS[set.name]!,
    on: (design) => withPhaseSet(design, set),
  })),
];
