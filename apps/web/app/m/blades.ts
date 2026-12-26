// The blades on /m, in the order they come. Only for the server, like the home
// page's: it reads the whole preset library.

import { load, type Pick } from '@/components/landing/landingBlades';

/** Sabers people know, with one of our own after every two. */
const CURATED: readonly Pick[] = [
  ['prequel-obi-wan-ep1', 'The Phantom Menace'],
  ['prequel-mace-windu', 'Attack of the Clones'],
  ['coded-fireworks', 'Every hit launches a rocket'],
  ['prequel-qui-gon', 'The Phantom Menace'],
  ['ot-vader', 'The original trilogy'],
  ['original-fireflies', 'Hold still and the fireflies come out'],
  ['prequel-yoda', 'Attack of the Clones'],
  ['st-kylo-ren', 'The Force Awakens'],
  ['coded-waterfall', 'Turn it over and the water turns around'],
  ['ot-luke-anh', 'A New Hope'],
  ['st-rey-yellow', 'The Rise of Skywalker'],
  ['original-mended', 'Hits crack it, and gold mends the cracks'],
  ['prequel-anakin', 'Attack of the Clones'],
  ['animated-ahsoka-rebels-white', 'Star Wars Rebels'],
  ['coded-northern-lights', 'Green and violet curtains, drifting'],
  ['ot-obiwan-anh', 'A New Hope'],
  ['animated-din-djarin-darksaber', 'The Mandalorian'],
  ['original-fishbowl', 'Swing it and the water sloshes'],
];

export const CURATED_BLADES = load(CURATED);
