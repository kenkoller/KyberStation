/** The hilts that come with KyberStation. Designs refer to them by id, so an id never changes. */

import type { AssemblyPart, HiltAssembly, HiltDesign, HiltKind } from './types';

type Look = Omit<HiltDesign, 'parts'>;

/** A part id, or a part with a finish or accent color of its own. */
type Piece = string | AssemblyPart;

const hilt = (id: string, displayName: string, kind: HiltKind, look: Look, ...pieces: Piece[]): HiltAssembly => ({
  id, displayName, kind, ...look, parts: pieces.map((p) => (typeof p === 'string' ? { partId: p } : p)),
});

const [GOLD, BRONZE, COPPER, STEEL, RED] = ['#d3a02f', '#94703a', '#ae6440', '#a9b1b9', '#9e2028'];
const [BROWN, TAN, GRAY] = ['#4a3220', '#8a5a33', '#5f6469'];
const [BRASS, BLUE] = ['#b08d45', '#23549c'];

const HILTS: HiltAssembly[] = [
  hilt('meridian', 'Meridian', 'straight', { length: 10.8, finish: 'steel', accent: BRASS }, 'meridian-emitter', 'meridian-switch', { partId: 'meridian-grip', finish: 'gunmetal' }, 'meridian-pommel'),
  hilt('minimal', 'Minimal', 'straight', { length: 10, finish: 'brushed', accent: STEEL }, 'leia-rebels-emitter', 'plain-switch', 'plain-grip', 'plain-pommel'),
  hilt('classic', 'Classic', 'straight', { length: 10.4, finish: 'steel', accent: STEEL }, 'flat-top', 'plain-switch', 'chrome-trim', 'ribbed-grip', 'classic-pommel'),
  hilt('graflex', 'Graflex', 'straight', { finish: 'steel' }, 'graflex-emitter', 'graflex-switch', 't-tracks-grip', 'classic-pommel'),
  hilt('flash-handle', 'Flash handle', 'straight', { finish: 'brass', accent: STEEL }, 'graflex-emitter', 'activation-box', 'plain-switch', 't-tracks-grip', 'classic-pommel'),
  hilt('mpp', 'MPP', 'straight', { finish: 'steel', accent: STEEL }, { partId: 'mpp-emitter', finish: 'gunmetal' }, 'dark-switch', 'mpp-grip', 'dark-pommel'),
  hilt('negotiator', 'Negotiator', 'straight', { finish: 'steel', accent: GOLD }, 'ornate-emitter', 'negotiator-switch', 'ribbed-grip', 'ornate-pommel'),
  hilt('luke-rotj', 'Thin Neck (ROTJ)', 'straight', { length: 10.6, finish: 'steel', accent: COPPER }, 'tapered', { partId: 'activation-box', accentColor: '#2a2d31' }, 'luke-rotj-grip', 'classic-pommel'),
  hilt('windu', 'Windu', 'straight', { length: 10.2, finish: 'steel', accent: GOLD }, 'flat-top', 'windu-switch', 'windu-grip', 'windu-pommel'),
  hilt('qui-gon', 'Qui-Gon', 'straight', { length: 10.4, finish: 'brushed', accent: COPPER }, 'plo-koon-emitter', 'leia-rebels-switch', 'ribbed-grip', 'plain-pommel'),
  hilt('anakin-rots', 'Anakin (ROTS)', 'straight', { length: 10.8, finish: 'steel' }, 'anakin-rots-emitter', 'anakin-rots-switch', 'anakin-rots-grip', 'anakin-rots-pommel'),
  hilt('rey-tros', 'Rey (TROS)', 'straight', { length: 10.4, finish: 'weathered', wrap: TAN }, 'rey-tros-emitter', 'rey-tros-switch', 'rey-tros-grip', 'rey-tros-pommel'),
  hilt('cal-kestis', 'Cal Kestis', 'straight', { finish: 'weathered', accent: COPPER, wrap: BROWN }, 'graflex-emitter', 'leia-rebels-switch', 'leather-wrap', 'covertec-grip', 'raw-pommel'),
  hilt('ahsoka-clone-wars', 'Ahsoka (Clone Wars)', 'straight', { length: 9.8, finish: 'brushed', accent: BRONZE, wrap: BROWN }, 'ahsoka-clone-wars-emitter', 'ahsoka-clone-wars-switch', 'ahsoka-clone-wars-grip', 'ahsoka-clone-wars-pommel'),
  hilt('plo-koon', 'Plo Koon', 'straight', { length: 10.8, finish: 'copper', accent: GOLD }, 'plo-koon-emitter', 'chrome-trim', 'plo-koon-switch', 'plo-koon-grip', 'plo-koon-pommel'),
  hilt('leia-rebels', 'Leia (Rebels)', 'straight', { length: 9.6, finish: 'white', accent: GOLD }, 'leia-rebels-emitter', 'leia-rebels-switch', 'leia-rebels-grip', 'classic-pommel'),
  hilt('starkiller', 'Starkiller', 'straight', { length: 10.6, finish: 'weathered', accent: BRONZE }, 'mpp-emitter', 'activation-box', 't-tracks-grip', 'raw-pommel'),
  hilt('savage', 'Savage', 'straight', { length: 10.4, finish: 'black', accent: BRONZE, wrap: GRAY }, { partId: 'maul-emitter', finish: 'gunmetal' }, 'dark-switch', 'taped-grip', { partId: 'raw-pommel', finish: 'gunmetal' }),
  hilt('inquisitor', 'Inquisitor', 'straight', { length: 10.4, finish: 'gunmetal', accent: RED }, 'ringed-emitter', 'inquisitor-switch', 'ribbed-grip', 'inquisitor-mount'),
  hilt('palpatine', 'Palpatine', 'straight', { finish: 'gold', accent: STEEL }, 'ornate-emitter', 'gold-band', 'dooku-canon-switch', 'windu-grip', 'ornate-pommel'),
  hilt('ironwood', 'Ironwood', 'straight', { length: 10.6, finish: 'gunmetal', accent: BRASS, wrap: BROWN }, 'leaning-emitter', 'toggle-switch', 'wood-grip', 'hex-pommel'),
  hilt('blackline', 'Blackline', 'straight', { length: 10.6, finish: 'black', accent: STEEL }, { partId: 'angled-emitter', finish: 'gunmetal' }, 'screen-switch', 'carbon-grip', 'meridian-pommel'),
  hilt('anvil', 'Anvil', 'straight', { length: 10.4, finish: 'brushed', accent: COPPER }, 'hex-emitter', 'lights-switch', { partId: 'hex-grip', finish: 'gunmetal' }, 'hex-pommel'),
  hilt('briar', 'Briar', 'straight', { length: 10.8, finish: 'weathered', accent: BRONZE }, 'crown-emitter', 'dial-switch', 'studded-grip', 'spike-pommel'),
  hilt('lantern', 'Lantern', 'straight', { length: 11.6, finish: 'steel', accent: GOLD }, 'barred-emitter', 'leia-rebels-switch', 'chamber-barred', 'piped-grip', 'cage-pommel'),
  hilt('saddler', 'Saddler', 'straight', { length: 10.4, finish: 'brushed', accent: BRASS, wrap: TAN }, 'flat-top', 'zigzag-band', 'leia-rebels-switch', 'stacked-grip', 'chain-pommel'),
  hilt('dooku-canon', 'Dooku (Curved)', 'curved', { length: 11, finish: 'steel', accent: GOLD }, 'dooku-canon-emitter', 'dooku-canon-switch', 'dooku-canon-grip', 'dooku-canon-pommel'),
  hilt('count', 'Count', 'curved', { length: 10.8, finish: 'gunmetal', accent: BRONZE }, 'curved-emitter', 'curved-switch', 'curved-grip', 'curved-pommel'),
  hilt('ventress-pair', 'Ventress', 'curved', { length: 10, finish: 'gunmetal', accent: COPPER, wrap: '#6e1f22' }, 'ventress-emitter', 'ventress-switch', 'ventress-grip', 'ventress-pommel'),
  hilt('crescent', 'Crescent', 'curved', { length: 11, finish: 'steel', accent: BRASS, wrap: TAN }, 'meridian-emitter', 'rope-ring', 'curved-switch', 'curved-wood-grip', 'curved-pommel'),
  hilt('shoto-sage', 'Shoto', 'short', { length: 9, finish: 'steel', accent: BRONZE }, 'compact-emitter', 'sage-switch', 'short-grip', 'sage-pommel'),
  hilt('fulcrum-pair', 'Fulcrum', 'short', { finish: 'gunmetal', accent: STEEL }, 'compact-emitter', 'fulcrum-switch', 'fulcrum-grip', 'pointed-pommel'),
  hilt('ahsoka-fulcrum', 'Ahsoka (Fulcrum)', 'short', { finish: 'white', accent: STEEL }, 'compact-emitter', 'fulcrum-switch', 'fulcrum-grip', 'pointed-pommel'),
  hilt('sparrow', 'Sparrow', 'short', { length: 9, finish: 'copper', accent: STEEL }, 'slim-flare-emitter', 'slim-lights-switch', 'short-grip', 'slim-vented-pommel'),
  hilt('ren-vent', 'Vented Crossguard', 'guard', { finish: 'brushed', accent: RED, wrap: '#232427' }, 'vented-emitter', 'crossguard-quillon', 'dark-switch', 'taped-grip', 'raw-pommel'),
  hilt('kylo', 'Kylo (Crossguard)', 'guard', { finish: 'weathered', accent: RED, wrap: '#232427' }, 'vented-emitter', 'crossguard-quillon', 'leia-rebels-switch', 'covertec-grip', { partId: 'raw-pommel', finish: 'black' }),
  hilt('bastion', 'Bastion', 'guard', { length: 11.4, finish: 'gunmetal', accent: BRASS }, 'finned-emitter', 'tapered-guard', 'plain-switch', 'twisted-grip', 'cage-pommel'),
  hilt('zabrak-staff', 'Staff', 'staff', { length: 13, finish: 'steel', accent: STEEL }, 'dual-emitter-top', 'staff-body', 'dual-emitter-bottom'),
  hilt('maul-staff', 'Maul (Staff)', 'staff', { length: 13, finish: 'gunmetal', accent: RED }, 'dual-emitter-top', 'brass-band', 'staff-body', 'brass-band', 'dual-emitter-bottom'),
  hilt('tandem', 'Tandem', 'staff', { length: 13, finish: 'steel', accent: BLUE }, 'crown-emitter', 'hex-nut', 'staff-body', 'hex-nut', 'claw-second-blade'),
];

export const ASSEMBLY_CATALOG: Record<string, HiltAssembly> = Object.fromEntries(HILTS.map((h) => [h.id, h]));

export const getAssembly = (id: string): HiltAssembly | undefined => ASSEMBLY_CATALOG[id];
export const allAssemblies = (): HiltAssembly[] => HILTS;
