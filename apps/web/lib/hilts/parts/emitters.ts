import { bead, cove, cut, family, groove, part, taper, tube } from '../shape';

/** The end the blade comes out of. The first section is the opening. */
export const EMITTERS = [
  ...family('With openings',
    part('emitter', 'graflex-emitter', 'Flared, long slots', 'standard', [
      tube(2.6, 17.6), taper(5, 17.2, 15.2), tube(4, 15), cut(25, 15, { kind: 'slots', count: 7, width: 5.6 }), tube(4, 15),
      groove(13.6), tube(5, 15.6), groove(13.6), tube(9, 15),
    ]),
    part('emitter', 'meridian-emitter', 'Flared, brass inside', 'standard', [
      tube(2.4, 17.8, { on: 'bright' }), taper(4.4, 17.6, 15.8), groove(14.4, 1.2), tube(2.6, 15.8), cut(20, 15.4, { kind: 'slots', count: 7, width: 6.2, core: 'accent' }), tube(2.6, 15.8),
      groove(13.8, 1.4), cove(5, 15.4, 13.4), cut(11, 13.4, { kind: 'rings', every: 2.2 }), taper(3.4, 13.4, 15.2), tube(4, 15.2),
    ]),
    part('emitter', 'ahsoka-clone-wars-emitter', 'Stepped, wide windows', 'standard', [
      tube(4, 16.2), groove(14.2), tube(4, 15.4), cut(15, 14.6, { kind: 'slots', count: 5, width: 9 }), tube(4, 15.4), groove(13.6), bead(4, 16, { on: 'accent' }), tube(10, 15),
    ]),
    part('emitter', 'dual-emitter-top', 'Staff end, slotted', 'standard', [
      tube(4, 16.4), groove(14), tube(3, 15.4), cut(17, 15, { kind: 'slots', count: 7, width: 5 }), tube(4, 15), bead(4, 16.4, { on: 'bright' }), tube(10, 15),
    ]),
    part('emitter', 'curved-emitter', 'Short slim vents', 'standard', [
      tube(3, 16.6), taper(3, 16.4, 15), cut(16, 15, { kind: 'slots', count: 9, width: 3.4 }), groove(13.6), tube(9, 15), bead(3.6, 16.2, { on: 'accent' }), tube(13, 15),
    ]),
    part('emitter', 'leaning-emitter', 'Slanted vents', 'standard', [
      tube(4, 16.4), taper(3, 16.2, 15.2), cut(24, 15.2, { kind: 'slots', count: 7, width: 4.8, lean: 28 }), tube(3, 15.2), groove(13.6), tube(4, 16, { on: 'bright' }), groove(13.6), tube(11, 15),
    ]),
    part('emitter', 'vented-emitter', 'Two rows of vents, wide base', ['standard', 'wide'], [
      tube(4, 15.6), groove(13.8), tube(3, 15), cut(20, 15, { kind: 'slots', count: 9, rows: 2, width: 3.6 }), tube(3, 15), taper(7, 15, 18), tube(4, 18), groove(16), tube(8, 18),
    ]),
    part('emitter', 'maul-emitter', 'Short and heavy', 'standard', [
      tube(5, 16.8), groove(14.4), tube(5, 16.8), groove(14.4), cut(14, 15.4, { kind: 'holes', count: 9, rows: 2, size: 2 }), groove(14), tube(10, 15.4),
    ]),
    part('emitter', 'barred-emitter', 'Open bars', 'standard', [
      tube(4, 16.6), groove(14.4, 1.2), tube(3, 15.8), cut(24, 15.6, { kind: 'bars', count: 9, width: 3, core: 10.4 }), tube(3, 15.8), groove(13.6), tube(12, 15),
    ]),
  ),
  ...family('Ringed',
    part('emitter', 'mpp-emitter', 'Wide bell with cooling rings', 'standard', [
      tube(3, 19), taper(7, 18.6, 15.4), cut(19, 15.2, { kind: 'ribs', every: 3.8, depth: 1.8 }, { on: 'dark' }), tube(4, 15.6),
      groove(13.4), tube(14, 15), groove(13.4), tube(5, 15.4),
    ]),
    part('emitter', 'finned-emitter', 'Thin cooling fins', 'standard', [
      tube(3, 15.8), groove(12.8), cut(30, 17.4, { kind: 'ribs', every: 5, depth: 4.6, share: 0.42 }), tube(3, 14), bead(3.6, 16.4, { on: 'accent' }), tube(12, 15),
    ]),
    part('emitter', 'ornate-emitter', 'Stepped collars', 'standard', [
      tube(3, 15), bead(5, 17.8), tube(3, 15), bead(4, 16.8, { on: 'accent' }), cove(9, 15, 14), bead(3, 15.6), tube(11, 14.4),
      groove(13), bead(4, 16.4), tube(8, 15),
    ]),
    part('emitter', 'ringed-emitter', 'Ring mount', 'standard', [
      tube(3, 15), bead(6, 19), tube(4, 14.6, { on: 'dark' }), bead(4.6, 17.4), cut(18, 15, { kind: 'rings', every: 4.5 }), groove(13.4), tube(14, 15),
    ]),
    part('emitter', 'dooku-canon-emitter', 'Tall collar', 'standard', [
      tube(3, 14.8), bead(4, 16.8, { on: 'accent' }), cove(12, 15, 13.4), bead(3, 14.8), tube(12, 13.8), bead(4, 16.4, { on: 'accent' }), groove(13.4), tube(14, 15),
    ]),
    part('emitter', 'plo-koon-emitter', 'Twin steel bands', 'standard', [
      tube(3, 16.4), taper(3, 16.2, 15), tube(9, 15), bead(4, 16.6, { on: 'bright' }), tube(5, 14.4), bead(4, 16.6, { on: 'bright' }), cut(12, 14.8, { kind: 'flutes', count: 16 }), tube(8, 15),
    ]),
  ),
  ...family('Shaped',
    part('emitter', 'crown-emitter', 'Crown of claws', 'standard', [
      tube(3, 13.4, { on: 'bright' }), tube(14, 13, { on: 'dark' }), groove(12, 1.2), tube(6, 15.6), groove(13.6), bead(3.4, 16, { on: 'accent' }), tube(4, 15), cut(9, 15, { kind: 'rings', every: 3 }), tube(5, 15),
    ], [{ kind: 'claws', at: 0.8, h: 21, count: 6, out: 3.6 }]),
    part('emitter', 'angled-emitter', 'Cut at an angle', 'standard', [
      cut(13, 16.4, { kind: 'slant' }), tube(9, 16.4), groove(14), bead(3.4, 16, { on: 'accent' }), tube(5, 15), cut(10, 15, { kind: 'rings', every: 3.3 }), groove(13.8), tube(9, 15),
    ]),
    part('emitter', 'hex-emitter', 'Six flat sides', 'standard', [
      tube(3, 14.6, { on: 'bright' }), cut(22, 17, { kind: 'facets', count: 6 }), groove(13.6), tube(3, 15.4), cut(8, 15, { kind: 'holes', count: 11, rows: 1, size: 1.8 }), tube(3, 15.4), groove(13.8), tube(10, 15),
    ]),
    part('emitter', 'ventress-emitter', 'Fluted cup', 'standard', [
      tube(3, 16.8), cove(9, 16, 14.4), cut(14, 14.4, { kind: 'flutes', count: 14 }), bead(4, 16, { on: 'accent' }), tube(13, 15),
    ]),
    part('emitter', 'anakin-rots-emitter', 'Shrouded, side teeth', 'standard', [
      tube(3, 16.4), taper(4, 16.4, 15.4), tube(14, 15.2), groove(13.6), cut(12, 15.2, { kind: 'rings', every: 4 }), groove(13.6), tube(13, 15),
    ], [{ kind: 'fins', at: 13, h: 13, out: 2.6 }, { kind: 'screw', at: 8, angle: 0 }]),
  ),
  ...family('Plain',
    part('emitter', 'flat-top', 'Flat top with a steel rim', 'standard', [
      tube(6, 16.4, { on: 'bright' }), groove(14), tube(5, 15.6), groove(14), tube(18, 15), bead(3.4, 16, { on: 'accent' }), tube(12, 15),
    ]),
    part('emitter', 'leia-rebels-emitter', 'Plain and short', 'standard', [
      tube(3, 15.8), groove(14), tube(15, 15), groove(13.8), tube(4, 15.6), groove(13.8), tube(12, 15),
    ]),
    part('emitter', 'rey-tros-emitter', 'Plain, strap-wrapped base', 'standard', [
      tube(5, 16), groove(14), tube(13, 15), bead(3, 15.8, { on: 'accent' }), cut(26, 15, { kind: 'strap', every: 6.5 }, { on: 'wrap' }), tube(4, 15.4),
    ]),
    part('emitter', 'tapered', 'Long thin neck', 'standard', [
      tube(3, 15.6), bead(3, 16.4), taper(3, 15.4, 12.4), tube(4, 12.2), groove(11.2), tube(14, 12), groove(11.2), tube(4, 12.2), cove(10, 12.4, 15), tube(4, 15.4), groove(13.6), tube(6, 15),
    ]),
  ),
  ...family('Slim',
    part('emitter', 'compact-emitter', 'Slim, one ring', 'narrow', [
      tube(3, 14.4), taper(4, 14.2, 12.6), tube(10, 12.4), groove(11), bead(3.4, 13.4, { on: 'accent' }), groove(11), tube(14, 12),
    ]),
    part('emitter', 'slim-flare-emitter', 'Slim, flared with holes', 'narrow', [
      tube(2.6, 15), taper(6, 14.8, 12.2), cut(13, 12.2, { kind: 'holes', count: 7, rows: 2, size: 1.7 }), tube(2, 12.4), groove(10.8), bead(3, 13.2, { on: 'accent' }), tube(12, 12),
    ]),
  ),
];
