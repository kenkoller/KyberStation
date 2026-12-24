import { bead, cove, cut, family, groove, part, times, tube } from '../shape';

const GROW = { grow: true } as const;

/** The part you hold. `grow` marks what gets longer or shorter with the hilt. */
export const GRIPS = [
  ...family('Ribs and grooves',
    part('grip', 'ribbed-grip', 'Deep ribs', 'standard', [
      tube(5, 15.4), groove(13), cut(84, 15.6, { kind: 'ribs', every: 9.4, depth: 3 }, { on: 'dark', grow: true }), groove(13), tube(7, 15),
    ]),
    part('grip', 'luke-rotj-grip', 'Black rings, steel gaps', 'standard', [
      tube(8, 15), groove(13.2), ...times(5, tube(9, 15.4, { on: 'dark', grow: true }), tube(4, 13.4, { on: 'bright' })), tube(9, 15.4, { on: 'dark', grow: true }), groove(13.2), tube(9, 15),
    ]),
    part('grip', 'covertec-grip', 'Belt knob, half ribs', 'standard', [
      tube(6, 15), groove(13.6), cut(46, 15.4, { kind: 'ribs', every: 6.6, depth: 2 }, { on: 'dark', grow: true }), groove(13.6), tube(30, 15), groove(13.6), tube(10, 15),
    ], [{ kind: 'knob', at: 76, side: 1 }, { kind: 'screw', at: 76, angle: 0 }]),
    part('grip', 'windu-grip', 'Flutes between steel bands', 'standard', [
      tube(5, 15.6, { on: 'bright' }), cut(37, 14.8, { kind: 'flutes', count: 14 }, GROW), bead(5, 16.2, { on: 'bright' }), cut(37, 14.8, { kind: 'flutes', count: 14 }, GROW), tube(5, 15.6, { on: 'bright' }),
    ]),
    part('grip', 'twisted-grip', 'Twisted grooves', 'standard', [
      tube(5, 15.8), groove(13.4), cut(84, 15.2, { kind: 'spiral', count: 10, lead: 150 }, GROW), groove(13.4), tube(6, 15.8),
    ]),
    part('grip', 'anakin-rots-grip', 'Black insets', 'standard', [
      tube(6, 15), groove(13.4), cut(74, 15, { kind: 'slots', count: 7, rows: 2, width: 6.4 }, GROW), groove(13.4), tube(12, 15),
    ]),
  ),
  ...family('Texture',
    part('grip', 'meridian-grip', 'Knurled, steel bands', 'standard', [
      tube(5, 15.4), groove(13.6, 1.4), ...times(2, cut(25, 15, { kind: 'knurl' }, GROW), groove(13.6, 1), tube(2.8, 15.8, { on: 'bright' }), groove(13.6, 1)), cut(25, 15, { kind: 'knurl' }, GROW), groove(13.6, 1.4), tube(5, 15.4),
    ]),
    part('grip', 'leia-rebels-grip', 'Fine knurling', 'standard', [
      tube(8, 15), groove(13.8), cut(68, 15, { kind: 'knurl' }, GROW), groove(13.8), tube(10, 15),
    ]),
    part('grip', 'studded-grip', 'Raised studs', 'standard', [
      tube(5, 15.6), groove(13.4), cut(84, 14.8, { kind: 'studs', count: 10, rows: 11, size: 1.9 }, { on: 'dark', grow: true }), groove(13.4), tube(6, 15.6),
    ]),
    part('grip', 't-tracks-grip', 'Rubber strips', 'standard', [
      tube(5, 15), groove(13.8), cut(84, 15, { kind: 'tracks', count: 7 }, GROW), groove(13.8), tube(7, 15),
    ]),
    part('grip', 'mpp-grip', 'Six black ridges', 'standard', [
      tube(5, 15.4), groove(13.4), cut(92, 14.6, { kind: 'tracks', count: 6 }, { on: 'body', grow: true }), groove(13.4), tube(6, 15.4),
    ]),
  ),
  ...family('Leather, wood and carbon',
    part('grip', 'rey-tros-grip', 'Wound strap', 'standard', [
      bead(3.6, 16, { on: 'accent' }), cut(90, 15, { kind: 'strap', every: 9 }, { on: 'wrap', grow: true }), bead(3.6, 16, { on: 'accent' }),
    ]),
    part('grip', 'taped-grip', 'Crossed straps', 'standard', [
      tube(4, 15.4), groove(13.6), cut(86, 14.6, { kind: 'cross', every: 14 }, { on: 'dark', grow: true }), groove(13.6), tube(4, 15.4),
    ]),
    part('grip', 'ahsoka-clone-wars-grip', 'Diamond weave', 'standard', [
      bead(4, 16), cut(76, 14.8, { kind: 'cross', every: 11 }, { on: 'accent', grow: true }), bead(4, 16), tube(4, 15),
    ]),
    part('grip', 'stacked-grip', 'Stacked leather rings', 'standard', [
      tube(4, 16), groove(13.8, 1), cut(84, 15.2, { kind: 'stack', every: 5.2 }, { on: 'wrap', grow: true }), groove(13.8, 1), tube(4, 16),
    ]),
    part('grip', 'wood-grip', 'Wood with metal rings', 'standard', [
      bead(4, 16.2, { on: 'accent' }), cut(41, 15.2, { kind: 'wood' }, { on: 'wrap', grow: true }), bead(4, 16.2, { on: 'accent' }), cut(41, 15.2, { kind: 'wood' }, { on: 'wrap', grow: true }), bead(4, 16.2, { on: 'accent' }),
    ]),
    part('grip', 'carbon-grip', 'Carbon fiber', 'standard', [
      tube(6, 15.6), groove(13.6), cut(86, 15, { kind: 'carbon' }, { on: 'dark', grow: true }), groove(13.6), tube(6, 15.6),
    ]),
  ),
  ...family('Curved',
    part('grip', 'curved-grip', 'Curved, black ribs', 'standard', [
      tube(6, 15), { h: 86, r: 15, on: 'dark', bend: -14, grow: true, cut: { kind: 'ribs', every: 7.2, depth: 1.8 } }, tube(6, 15),
    ]),
    part('grip', 'dooku-canon-grip', 'Curved, ringed', 'standard', [
      bead(4, 16, { on: 'accent' }), { h: 88, r: 14.6, on: 'dark', bend: -17, grow: true, cut: { kind: 'ribs', every: 11, depth: 1.2 } }, bead(4, 16, { on: 'accent' }),
    ]),
    part('grip', 'ventress-grip', 'Curved leather', 'standard', [
      bead(4, 15.8, { on: 'accent' }), { h: 70, r: 14.6, on: 'wrap', bend: -16, grow: true, cut: { kind: 'ribs', every: 5.8, depth: 0.9 } }, bead(4, 15.8, { on: 'accent' }),
    ]),
    part('grip', 'curved-wood-grip', 'Curved, wood', 'standard', [
      bead(4, 16, { on: 'accent' }), cut(84, 14.8, { kind: 'wood' }, { on: 'wrap', bend: -15, grow: true }), bead(4, 16, { on: 'accent' }),
    ]),
  ),
  ...family('Plain and shaped',
    part('grip', 'plain-grip', 'Smooth', 'standard', [tube(128, 15, GROW)]),
    part('grip', 'plo-koon-grip', 'Smooth with steel trims', 'standard', [
      tube(26, 15, GROW), bead(4, 16.2, { on: 'bright' }), tube(28, 14.8, GROW), bead(4, 16.2, { on: 'bright' }), tube(28, 14.8, GROW), bead(4, 16.2, { on: 'bright' }), tube(5, 15),
    ]),
    part('grip', 'hex-grip', 'Six flat sides', 'standard', [
      tube(5, 15.4), groove(13.4), cut(41, 16.6, { kind: 'facets', count: 6 }, GROW), groove(13.4), bead(3, 15.6, { on: 'accent' }), groove(13.4), cut(41, 16.6, { kind: 'facets', count: 6 }, GROW), groove(13.4), tube(5, 15.4),
    ]),
    part('grip', 'piped-grip', 'Pipes along the sides', 'standard', [
      tube(6, 15.8), groove(13.2), cut(82, 13.6, { kind: 'rings', every: 8.2 }, { on: 'dark', grow: true }), groove(13.2), tube(6, 15.8),
    ], [-52, 52, -128, 128].map((angle) => ({ kind: 'pipe' as const, at: 9, h: 79, angle, on: 'accent' as const }))),
  ),
  ...family('Slim or for a staff',
    part('grip', 'fulcrum-grip', 'Slim, waisted', 'narrow', [
      tube(6, 12), bead(3, 13), cut(30, 12, { kind: 'rings', every: 5 }, GROW), cove(12, 12, 12), cut(30, 12, { kind: 'rings', every: 5 }, GROW), bead(3, 13), tube(5, 12),
    ]),
    part('grip', 'short-grip', 'Slim ribs', 'narrow', [
      tube(5, 12), groove(10.6), cut(52, 12.4, { kind: 'ribs', every: 7.4, depth: 1.8 }, { on: 'dark', grow: true }), groove(10.6), tube(5, 12),
    ]),
    part('grip', 'staff-body', 'Long staff body', 'standard', [
      tube(8, 15), cut(58, 15, { kind: 'ribs', every: 8.2, depth: 2 }, { on: 'dark', grow: true }), bead(5, 16.4, { on: 'bright' }), tube(22, 15), bead(5, 16.4, { on: 'bright' }), cut(58, 15, { kind: 'ribs', every: 8.2, depth: 2 }, { on: 'dark', grow: true }), tube(8, 15),
    ], [{ kind: 'button', at: 82, size: 4, color: '#b3202a' }]),
  ),
];
