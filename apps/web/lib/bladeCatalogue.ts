// ─── Blades people can buy ───
//
// Only what shops publish, read 2026-12-24. The links and what is still in
// doubt are in docs/research/BLADES_ON_THE_MARKET.md. A blade is offered with
// its number of LEDs only when a shop names that number.

import { pickCover, type FlatBlade } from '@/lib/blade/flatBlade';
import type { PreviewSaber, TipId } from '@/lib/blade/previewSaber';

export const CATALOGUE_READ = '2026-12-24';

export interface CatalogueLength {
  inches: number;
  /** LEDs of one strip, which is the number a saber's settings need. Unset: not published. */
  leds?: number;
  /** The number comes from a search, though another length's page was opened. */
  searched?: true;
}

export interface CatalogueBlade {
  id: string;
  name: string;
  lengths: readonly CatalogueLength[];
  /** Outside widths it is sold in, in inches. Empty: not published. */
  widths: readonly number[];
  /** Strips side by side. Unset: not published. */
  strips?: 1 | 2 | 3 | 4;
  tip?: TipId;
  shape?: 'sword';
  /** How a flat blade looks on the shop's photos. Without it the shop shows no cover. */
  flat?: Partial<FlatBlade>;
  source: string;
  /** We opened the page ourselves. Otherwise the numbers are what a search shows for it. */
  opened: boolean;
}

const TCSS = 'https://www.thecustomsabershop.com/';
const CCS = 'https://www.ccsabers.com/products/';
const lengths = (...inches: number[]): CatalogueLength[] => inches.map((i) => ({ inches: i }));

/** With a published number of LEDs, named after the strip inside. */
export const BLADES_WITH_LEDS: readonly CatalogueBlade[] = [
  { id: 'kr-v2', name: 'KR Pixel Stick V2', lengths: [{ inches: 28, leds: 108, searched: true }, { inches: 32, leds: 122, searched: true }, { inches: 35, leds: 132 }], widths: [1, 0.875], strips: 2, tip: 'parabolic', opened: true, source: `${TCSS}Product/Index/1678` },
  { id: 'kr-v3', name: 'KR Pixel Stick V3', lengths: [{ inches: 32, leds: 122 }, { inches: 35, leds: 132 }], widths: [], opened: false, source: 'https://thesaberarmory.com/products/v3-kr-pixel-stick-rigid-led-pcb-strip' },
  { id: 'kr-v35', name: 'KR Pixel Stick v3.5', lengths: [{ inches: 33, leds: 125 }, { inches: 35.5, leds: 134 }], widths: [1], tip: 'parabolic', opened: false, source: 'https://thesaberarmory.com/products/complete-v3-5-pixel-stick-1-od-thin-walled-neopixel-blade' },
  { id: 'quantum', name: 'Quantum', lengths: [{ inches: 29.25, leds: 108 }, { inches: 33, leds: 123 }, { inches: 35.5, leds: 132 }], widths: [1, 0.875], strips: 4, tip: 'parabolic', opened: true, source: `${TCSS}Blades/Pixel-Blade-Supplies/Blade-Builder-Bundles/Quantum-Pixel-Show-Blade-1-OD-X-36-long` },
  { id: 'saberforge', name: 'Saberforge Pixel Blade', lengths: [{ inches: 26, leds: 90 }, { inches: 32, leds: 116 }, { inches: 37, leds: 135 }, { inches: 40, leds: 144 }], widths: [1], strips: 2, opened: true, source: 'https://help.saberforge.com/article/71-my-pixel-blade-is-not-lighting-up' },
  { id: 'padawan', name: 'Padawan Outpost Neopixel blade', lengths: [{ inches: 28, leds: 96 }, { inches: 32, leds: 114 }, { inches: 36, leds: 144 }], widths: [1, 0.875], opened: false, source: 'https://padawanoutpost.com/en-us/products/combat-saber-blades-1-inch' },
];

/** The shop names the lengths but not the number of LEDs. */
export const BLADES_WITHOUT_LEDS: readonly CatalogueBlade[] = [
  { id: '89sabers', name: '89sabers Neopixel blade', lengths: lengths(32, 36), widths: [1, 0.875], opened: false, source: 'https://www.saberbay.com/products/1-neopixel-show-89sabers-blade' },
  { id: 'artsabers', name: 'Artsabers 1" Pixel Blade', lengths: lengths(36), widths: [1], opened: true, source: 'https://artsabers.com/?p=79412' },
  { id: 'electrum', name: 'Electrum Sabercrafts Pixel Blade', lengths: lengths(28, 32, 36), widths: [], strips: 2, opened: false, source: 'https://electrumsabers.com/pixel-blade/' },
  { id: 'lgt', name: 'LGT Neopixel Blade', lengths: lengths(32, 36), widths: [1, 0.875], opened: false, source: `${CCS}lgt-neopixel-blade` },
  { id: 'saber-factory', name: 'The Saber Factory Neopixel blade', lengths: lengths(28, 32, 36), widths: [1, 0.875], strips: 2, tip: 'bullet', opened: false, source: 'https://www.thesaberfactory.com/products/blade-neopixel-replacement' },
  { id: 'sabermach', name: 'SaberMach N-pixel blade', lengths: lengths(32), widths: [1], strips: 2, tip: 'bullet', opened: true, source: 'https://www.sabermach.com/product/enma/' },
  { id: 'sabertrio-mid', name: 'Sabertrio Mid Grade Neo Blade', lengths: lengths(24, 30, 32, 36), widths: [1], strips: 2, tip: 'parabolic', opened: false, source: 'https://sabertrio.com/products/mid-grade-neo-blade' },
  { id: 'sabertrio-heavy', name: 'Sabertrio Heavy Grade Neo Blade', lengths: lengths(30, 32, 36, 40), widths: [1], strips: 2, tip: 'parabolic', opened: false, source: 'https://sabertrio.com/products/heavy-grade-neo-blade' },
  { id: 'sabertrio-mini', name: 'Sabertrio Mid Grade Neo Blade Mini', lengths: lengths(16, 20, 24), widths: [0.875], opened: false, source: 'https://sabertrio.com/products/mid-grade-neo-blade-mini' },
  { id: 'selecta', name: 'Selecta Sabers blade for NeoPixel', lengths: lengths(28, 32, 36), widths: [1], tip: 'bullet', opened: true, source: 'https://selectasabers.com/products/blade-for-pixel' },
  { id: 'txq', name: 'TXQ Neopixel Blade', lengths: lengths(32, 36), widths: [1, 0.875], opened: false, source: `${CCS}txq-neopixel-blade` },
  { id: 'vaders-vault', name: 'Vader’s Vault Pixel Blade', lengths: lengths(30, 32, 34, 36), widths: [1, 0.875], tip: 'parabolic', opened: true, source: 'https://vadersvault.com/1-pixel-blade' },
  { id: 'sabermach-flat', name: 'SaberMach DS Pixel Flat Blade', lengths: lengths(27), widths: [1], strips: 2, shape: 'sword', flat: { outline: 'slant', ...pickCover('edge'), coverColor: 'black' }, opened: true, source: 'https://www.sabermach.com/product/ds-pixel-flat-blade-custom-made-to-order/' },
  { id: 'artsabers-dark', name: 'Artsabers Darksaber blade', lengths: lengths(36), widths: [], shape: 'sword', flat: { outline: 'slant', ...pickCover('lightning'), coverColor: 'black' }, opened: true, source: 'https://artsabers.com/?p=85006' },
  { id: 'nsabers-flat', name: 'NSabers and SuperNeox flat blade', lengths: lengths(31.7), widths: [], shape: 'sword', opened: false, source: 'https://nsabers.com/products/flat-blade' },
];

export const CATALOGUE: readonly CatalogueBlade[] = [...BLADES_WITH_LEDS, ...BLADES_WITHOUT_LEDS];

/** How ProffieOS itself counts the LEDs of a blade nobody has a number for. */
export const COUNT_LEDS_URL = 'https://pod.hubbe.net/howto/how-many-leds-does-my-blade-have.html';

/** The blade in a saved saber. */
export interface SaberBlade {
  /** An id from the catalogue. Unset: the owner's own numbers. */
  model?: string;
  /** Its whole length. */
  inches?: number;
  /** LED strips side by side in it. */
  strips?: number;
}

export const SHORTEST_BLADE = 4;
export const LONGEST_BLADE = 48;

export function readSaberBlade(saved: unknown): SaberBlade | undefined {
  if (typeof saved !== 'object' || saved === null) return undefined;
  const { model, inches, strips } = saved as SaberBlade;
  const blade: SaberBlade = {
    ...(CATALOGUE.some((b) => b.id === model) && { model }),
    ...(typeof inches === 'number' && inches >= SHORTEST_BLADE && inches <= LONGEST_BLADE && { inches }),
    ...(typeof strips === 'number' && Number.isInteger(strips) && strips >= 1 && strips <= STRIP_IDS.length && { strips }),
  };
  return Object.keys(blade).length > 0 ? blade : undefined;
}

/** What picking a blade changes: the saber's blade, its LEDs when they are known, and how the preview draws it. */
export interface BladeChoice {
  blade: SaberBlade;
  leds?: number;
  look?: Partial<Pick<PreviewSaber, 'width' | 'tip' | 'shape' | keyof FlatBlade>>;
}

/** A blade from the catalogue at one of its lengths. What its shop doesn't say stays as it was. */
export function chooseBlade(model: CatalogueBlade, length: CatalogueLength, now: { strips?: number; width: number }): BladeChoice {
  const strips = model.strips ?? now.strips;
  return {
    blade: { model: model.id, inches: length.inches, ...(strips && { strips }) },
    leds: length.leds,
    look: {
      ...(model.widths.length > 0 && { width: model.widths.includes(now.width) ? now.width : model.widths[0] }),
      ...(model.tip && { tip: model.tip }),
      shape: model.shape ?? 'round',
      ...(model.shape && (model.flat ?? pickCover('none'))),
    },
  };
}

/** The length closest to the one you had. */
export const nearestLength = (model: CatalogueBlade, inches: number): CatalogueLength =>
  model.lengths.reduce((best, l) => (Math.abs(l.inches - inches) < Math.abs(best.inches - inches) ? l : best));

export const catalogueBlade = (id: string | undefined): CatalogueBlade | undefined => CATALOGUE.find((b) => b.id === id);

const STRIP_IDS = ['single', 'dual-neo', 'tri-neo', 'quad-neo', 'penta-neo'] as const;
/** The design's own name for this many strips. */
export const stripTypeOf = (strips: number) => STRIP_IDS[strips - 1] ?? 'single';
