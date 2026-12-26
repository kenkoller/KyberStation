// The blades on the home page and on /m: real presets, by id. Only server components may
// import this. It reads the whole preset library, and the browser needs just
// the few configs picked here.

import type { BladeConfig } from '@kyberstation/engine';
import { ALL_PRESETS } from '@kyberstation/presets';
import { spreadByHue, zipHueSpread } from '@/lib/hueSpread';

export interface LandingBlade {
  id: string;
  name: string;
  /** What it does, or where it is from. Short: a card has room for two or three lines. */
  about: string;
  config: BladeConfig;
}

export type Pick = readonly [id: string, about: string];

/** Our own blades. The line says what the blade is seen doing on the page. */
const OWN: readonly Pick[] = [
  ['coded-waterfall', 'Turn it over and the water turns around'],
  ['original-pinball', 'Every shot you block becomes a bouncing ball'],
  ['coded-fireworks', 'Every hit launches a rocket'],
  ['original-mended', 'Hits crack it, and gold mends the cracks'],
  ['interactive-hourglass', 'Tip it and the sand pours'],
  ['coded-bleeding-crystal', 'White at first. Every hit bleeds it redder'],
  ['interactive-meltdown', 'Hold a lockup and the blade melts'],
  ['interactive-duality', 'Raise it for blue, lower it for red'],
  ['coded-star-collapse', 'Use the Force and the star explodes'],
  ['original-thin-ice', 'Keep moving or it freezes'],
  ['original-tug-of-war', 'Lock blades, then raise yours to win'],
  ['original-watcher', 'An eye that looks where you point it'],
  ['original-sundial', 'Raise it for a blue sky, lower it for night'],
  ['original-split-light', 'Roll your wrist and white splits into colors'],
  ['original-fireflies', 'Hold still and the fireflies come out'],
  ['original-fishbowl', 'Swing it and the water sloshes'],
  ['original-bad-reception', 'Static, until you raise it like an antenna'],
  ['coded-stacker', 'Every hit drops a block'],
  ['coded-frostbite', 'Hold still and frost creeps down'],
  ['coded-northern-lights', 'Green and violet curtains, drifting'],
  ['coded-lightning-rod', 'Point it at the sky and lightning strikes'],
  ['interactive-battle-scars', 'Every clash leaves a glowing burn'],
  ['interactive-kinetic-battery', 'Swing to charge it, clash to let it go'],
  ['original-hit-points', 'Every hit takes a fifth of your health'],
];

const STAR_WARS: readonly Pick[] = [
  ['ot-luke-rotj', 'Return of the Jedi'],
  ['ot-vader', 'The original trilogy'],
  ['prequel-obi-wan-ep3', 'Revenge of the Sith'],
  ['prequel-mace-windu', 'Attack of the Clones'],
  ['st-rey-yellow', 'The Rise of Skywalker'],
  ['st-kylo-ren', 'The Force Awakens'],
  ['animated-ahsoka-rebels-white', 'Star Wars Rebels'],
  ['prequel-yoda', 'Attack of the Clones'],
  ['prequel-darth-maul', 'The Phantom Menace'],
  ['eu-cal-kestis-orange', 'Jedi: Survivor'],
  ['legends-darth-revan-purple', 'Knights of the Old Republic'],
];

const OTHERS: readonly Pick[] = [
  ['pop-lotr-sting', 'The Hobbit and The Lord of the Rings'],
  ['creative-aurora-borealis', 'Slow northern lights'],
  ['pop-zelda-master-sword-awakened', 'The Legend of Zelda'],
  ['creative-digital-rain', 'Inspired by The Matrix'],
  ['pop-marvel-mjolnir', 'Marvel’s Thor'],
  ['creative-nyan-saber', 'A rainbow, thanks to a certain cat'],
  ['pop-ff-buster-sword', 'Final Fantasy VII'],
  ['creative-fire-and-ice', 'One half burns, the other freezes'],
  ['pop-halo-energy-sword', 'Halo'],
  ['showcase-hex-loom', 'A pattern that weaves itself'],
  ['pop-myth-excalibur', 'The legend of King Arthur'],
];

const library = new Map(ALL_PRESETS.map((p) => [p.id, p]));

export function load(picks: readonly Pick[]): LandingBlade[] {
  return picks.map(([id, about]) => {
    const preset = library.get(id);
    if (!preset) throw new Error(`No preset called ${id}`);
    // A card is about the blade, not the variant: "Luke Skywalker (ROTJ)" is Luke Skywalker here.
    const name = preset.name.replace(/\s*\([^)]*\)$/, '').replace(/[^\p{L}\p{N}.’']+$/u, '');
    return { id, name, about, config: preset.config as BladeConfig };
  });
}

const own = load(OWN);
const starWars = load(STAR_WARS);

/** The first row: blades that do something. */
export const OWN_ROW: readonly LandingBlade[] = spreadByHue(own);
/** The second row: blades people know, and a few they don't. */
export const KNOWN_ROW: readonly LandingBlade[] = zipHueSpread(starWars, load(OTHERS));

/** The two sabers around the title. */
export const HERO_TOP: readonly LandingBlade[] = starWars.slice(0, 7);
export const HERO_BOTTOM: readonly LandingBlade[] = own.slice(0, 9);
