import type { Reaction } from '@kyberstation/engine';
import { STARTERS, newReaction } from '@/lib/composition';
import { HARD, SOFT, type Example, type Show } from './show';

/** Per ready-made reaction: what you do and what the blade does, and how to show it. */
const WORDS: Readonly<Record<string, { says: string; show: Show }>> = {
  'Burning clash': {
    says: 'Every hit burns a new spot into the blade, and it slowly cools. A hard hit throws sparks too.',
    show: { ms: 5600, still: 2300, moves: [{ at: 200, hit: SOFT, say: 'Hit' }, { at: 1600, hit: SOFT, say: 'Hit again' }, { at: 3000, hit: HARD, say: 'Hard hit' }] },
  },
  'Swing charge': {
    says: 'Swing, and white light fills the blade from the hilt. The faster you swing, the higher it gets.',
    show: { ms: 5000, still: 1100, moves: [{ at: 200, swing: 0.35, say: 'Swing' }, { at: 1500, swing: 1, say: 'Swing faster' }, { at: 2700, swing: 0, say: 'Hold still' }] },
  },
  'Third strike': {
    says: 'Every third hit sends a white wave from the hilt to the tip.',
    show: { ms: 3400, still: 1680, until: 2200, moves: [{ at: 200, hit: SOFT, say: 'Hit 1' }, { at: 900, hit: SOFT, say: 'Hit 2' }, { at: 1600, hit: SOFT, say: 'Hit 3' }] },
  },
  'Dark side below': {
    says: 'Lower the blade and it turns red. The lower it points, the redder it gets.',
    show: { ms: 4200, still: 2200, moves: [{ at: 200, angle: -1, say: 'Point it down' }, { at: 2400, angle: 0, say: 'Level again' }] },
  },
  'Aimed at the sky': {
    says: 'Point it straight up, and pale lightning crackles around the tip.',
    show: { ms: 4600, still: 2200, moves: [{ at: 200, angle: 1, say: 'Point it up' }, { at: 2800, angle: 0, say: 'Level again' }] },
  },
  Meditation: {
    says: 'Hold still for 4 seconds, and northern lights take over the blade. Move, and they fade away.',
    show: { ms: 9200, still: 6400, moves: [{ at: 0, swing: 0.7, say: 'Moving' }, { at: 500, swing: 0, say: 'Hold still' }, { at: 7000, swing: 1, say: 'Move again' }] },
  },
  'Lock and overload': {
    says: 'As long as blades are locked, white sparks crackle along the whole blade.',
    show: { ms: 4600, still: 1000, until: 2000, moves: [{ at: 200, start: 'lockup', say: 'Blades locked' }, { at: 2800, stop: 'lockup', say: 'Free again' }] },
  },
  'Hard hits crack it': {
    says: 'A hard hit cracks the blade in a new spot, and it heals in 4 seconds. Soft hits do nothing.',
    show: { ms: 6000, still: 2200, moves: [{ at: 200, hit: SOFT, say: 'Soft hit' }, { at: 1500, hit: HARD, say: 'Hard hit' }] },
  },
  'Frozen while still': {
    says: 'Hold still for 3 seconds, and frost grows from the middle. A few seconds later it breaks off in flakes.',
    show: { ms: 10200, still: 3500, until: 4300, moves: [{ at: 0, swing: 0.7, say: 'Moving' }, { at: 500, swing: 0, say: 'Hold still' }] },
  },
  Unstable: {
    says: 'White sparks break out all by themselves, every moment in a new place.',
    show: { ms: 6000, still: 400, until: 2400, moves: [{ at: 0, say: 'By itself' }] },
  },
  'Low battery warning': {
    says: 'When the battery drops below 20%, the blade glows red next to the hilt.',
    show: { ms: 4200, still: 2600, moves: [{ at: 0, battery: 0.5, say: 'Battery at 50%' }, { at: 1400, battery: 0.1, say: 'Battery at 10%' }] },
  },
};

export interface ReactionExample extends Example {
  /** How many reactions it is made of. */
  count: number;
  make: () => Reaction[];
}

export const REACTION_EXAMPLES: readonly ReactionExample[] = STARTERS.map(({ name, reactions }) => {
  const make = () => reactions.map(newReaction);
  return { id: name, name, ...WORDS[name]!, count: reactions.length, make, on: (design) => ({ ...design, reactions: make() }) };
});
