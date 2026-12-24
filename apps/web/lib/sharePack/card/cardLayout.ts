import type { CardLayout } from './cardTypes';

/** 16:9, for most posts and messages. */
export const DEFAULT_LAYOUT: CardLayout = {
  id: 'default',
  width: 1200,
  height: 675,
  left: 60,
  top: 60,
  heroY: 90,
  heroH: 320,
  saberFrom: 60,
  saberTo: 1140,
  nameY: 490,
  nameSize: 46,
  codeSize: 240,
};

/** For a feed. */
const SQUARE_LAYOUT: CardLayout = {
  id: 'instagram',
  width: 1080,
  height: 1080,
  left: 64,
  top: 84,
  heroY: 160,
  heroH: 520,
  saberFrom: 50,
  saberTo: 1030,
  nameY: 840,
  nameSize: 52,
  codeSize: 290,
};

/** For stories, with the saber standing. */
const TALL_LAYOUT: CardLayout = {
  id: 'story',
  width: 1080,
  height: 1920,
  left: 72,
  top: 110,
  heroY: 170,
  heroH: 1300,
  saberFrom: 170,
  saberTo: 1470,
  nameY: 1620,
  nameSize: 60,
  codeSize: 320,
  saberOrientation: 'vertical',
};

export const LAYOUT_CATALOG: Record<string, CardLayout> = {
  default: DEFAULT_LAYOUT,
  instagram: SQUARE_LAYOUT,
  story: TALL_LAYOUT,
};

export function getLayout(id: string): CardLayout {
  return LAYOUT_CATALOG[id] ?? DEFAULT_LAYOUT;
}
