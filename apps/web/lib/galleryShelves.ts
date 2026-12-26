import { ALL_PRESETS, type Preset } from '@kyberstation/presets';

/**
 * The shelves the gallery opens on. Picks are by hand, so a shelf is a short
 * taste of the library rather than a filter over it.
 */
const SHELF_IDS = [
  {
    title: 'Interactive',
    about: 'They react when you tilt, swing or hit the saber.',
    ids: [
      'interactive-duality',
      'interactive-hourglass',
      'interactive-kinetic-battery',
      'interactive-battle-scars',
      'interactive-meltdown',
      'interactive-zen',
      'creative-graviton',
      'creative-torrent-of-stars',
    ],
  },
  {
    title: 'Our originals',
    about: 'One idea each. Read what sets a blade off, then try it.',
    ids: [
      'original-thin-ice',
      'original-pinball',
      'original-tug-of-war',
      'original-watcher',
      'original-sundial',
      'original-lift-off',
      'original-struck-match',
      'original-fireflies',
    ],
  },
  {
    title: 'Light painting',
    about: 'Swing one in the dark, and a photo with a long exposure shows the word or picture it paints.',
    ids: ['air-hello-there', 'air-burning-word', 'air-rainbow-name', 'air-heart', 'air-ringed-planet', 'air-no-try'],
  },
  {
    title: 'Favorites from the films',
    about: 'The blades everyone knows.',
    ids: [
      'ot-vader',
      'ot-luke-rotj',
      'prequel-obi-wan-ep3',
      'prequel-yoda',
      'prequel-mace-windu',
      'prequel-darth-maul',
      'st-kylo-ren',
      'st-rey-yellow',
    ],
  },
  {
    title: 'Unusual',
    about: 'Nothing like these in the films.',
    ids: [
      'creative-aurora-borealis',
      'creative-digital-rain',
      'creative-nyan-saber',
      'creative-404-not-found',
      'creative-starfield',
      'creative-baguette-blade',
      'creative-fire-and-ice',
      'showcase-hex-loom',
    ],
  },
  {
    title: 'New',
    about: 'The latest additions to the library.',
    ids: [
      'coded-waterfall',
      'coded-fireworks',
      'coded-stacker',
      'coded-bleeding-crystal',
      'coded-frostbite',
      'coded-northern-lights',
      'coded-lava-blobs',
      'coded-star-collapse',
    ],
  },
] as const;

const byId = new Map(ALL_PRESETS.map((p) => [p.id, p]));

/** Library presets for these ids, in order. Ids no longer in the library are left out. */
export function presetsById(ids: readonly string[]): Preset[] {
  return ids.flatMap((id) => byId.get(id) ?? []);
}

export interface GalleryShelf {
  title: string;
  about: string;
  ids: readonly string[];
  presets: readonly Preset[];
}

export const GALLERY_SHELVES: readonly GalleryShelf[] = SHELF_IDS.map((shelf) => ({
  ...shelf,
  presets: presetsById(shelf.ids),
}));
