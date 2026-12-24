import { bead, cove, cut, groove, part, taper, tube } from '../shape';

/** The other end. */
export const POMMELS = [
  part('pommel', 'classic-pommel', 'Plain cap, belt ring', 'standard', [
    tube(6, 15), groove(13.6), tube(12, 15.4), groove(13.6), tube(7, 15.4), taper(4, 15.4, 12.4), tube(2, 12),
  ], [{ kind: 'loop', at: 14, side: 1 }]),
  part('pommel', 'dark-pommel', 'Black cap, vented', 'standard', [
    tube(5, 15), groove(13.4), cut(16, 15.6, { kind: 'slots', count: 9, width: 4 }, { on: 'dark' }), tube(5, 15.6, { on: 'dark' }), taper(4, 15.4, 12.6, { on: 'dark' }), tube(2, 12, { on: 'bright' }),
  ]),
  part('pommel', 'ornate-pommel', 'Stepped cone', 'standard', [
    tube(4, 15), bead(6, 16.6), cove(10, 15, 11), bead(4, 13.4, { on: 'accent' }), tube(3, 11), bead(9, 14.6), tube(3, 9),
  ]),
  part('pommel', 'curved-pommel', 'Rounded end', 'standard', [
    tube(4, 15), bead(4, 16, { on: 'accent' }), tube(14, 14.8), taper(6, 14.8, 13), taper(5, 13, 9.4), taper(3, 9.4, 5),
  ]),
  part('pommel', 'sage-pommel', 'Slim, rounded', 'narrow', [
    tube(4, 12), bead(3.4, 13, { on: 'accent' }), tube(10, 12), taper(6, 12, 9.6), taper(4, 9.6, 5.4),
  ]),
  part('pommel', 'pointed-pommel', 'Slim, pointed', 'narrow', [
    tube(5, 12), groove(10.8), bead(4, 13), taper(16, 12, 6.4), bead(4, 7.4, { on: 'accent' }), taper(8, 5, 2),
  ]),
  part('pommel', 'raw-pommel', 'Heavy and square', 'standard', [
    tube(5, 15), groove(13.2), tube(7, 16.6), groove(14), tube(7, 16.6), groove(14), tube(7, 16.6), taper(3, 16.4, 14.6),
  ], [{ kind: 'screw', at: 10, angle: -30 }, { kind: 'screw', at: 10, angle: 30 }]),
  part('pommel', 'windu-pommel', 'Steel bullet', 'standard', [
    tube(5, 15), tube(5, 16, { on: 'bright' }), tube(8, 14.8), bead(4, 15.8, { on: 'bright' }), taper(8, 14.6, 12, { on: 'bright' }), taper(5, 12, 7.4, { on: 'bright' }),
  ]),
  part('pommel', 'inquisitor-mount', 'Wide disk', 'standard', [
    tube(5, 15), groove(13), bead(8, 20), tube(4, 13.4, { on: 'dark' }), bead(6, 17.4),
  ]),
  part('pommel', 'anakin-rots-pommel', 'Flat cap, belt knob', 'standard', [
    tube(4, 15), groove(13.6), tube(14, 15), groove(13.6), tube(5, 15.8), tube(2.6, 13.6),
  ], [{ kind: 'knob', at: 13, side: 1 }]),
  part('pommel', 'ahsoka-clone-wars-pommel', 'Three steps', 'standard', [
    tube(6, 15), tube(6, 16.2), tube(8, 14.4), tube(4, 15.6, { on: 'accent' }), tube(6, 13), taper(4, 13, 9),
  ]),
  part('pommel', 'dooku-canon-pommel', 'Heavy hook end', 'standard', [
    tube(5, 14.6), bead(4, 16.4, { on: 'accent' }), { h: 24, r: 14.4, on: 'body', bend: -9 }, bead(5, 15.6, { on: 'accent' }), taper(6, 14, 10.4), taper(3, 10.4, 6),
  ]),
  part('pommel', 'ventress-pommel', 'Claw end', 'standard', [
    tube(4, 15), bead(4, 16, { on: 'accent' }), cut(16, 14.4, { kind: 'flutes', count: 12 }), taper(8, 14.4, 8), taper(4, 8, 4),
  ]),
  part('pommel', 'rey-tros-pommel', 'Gear cap', 'standard', [
    tube(5, 15), cut(14, 15.4, { kind: 'strap', every: 7 }, { on: 'wrap' }), groove(13.4), cut(9, 16.4, { kind: 'flutes', count: 24 }, { on: 'accent' }), tube(4, 13.4),
  ]),
  part('pommel', 'plo-koon-pommel', 'Stacked finial', 'standard', [
    tube(4, 15), bead(4, 16.4, { on: 'bright' }), tube(8, 14), bead(4, 15.4, { on: 'bright' }), tube(7, 12.4), bead(4, 13.8, { on: 'bright' }), taper(8, 11.6, 7.6),
  ]),
  part('pommel', 'plain-pommel', 'Flush cap', 'standard', [tube(4, 15), groove(14), tube(16, 15), taper(2.4, 15, 13)]),
  part('pommel', 'dual-emitter-bottom', 'Second blade', 'standard', [
    tube(10, 15), bead(4, 16.4, { on: 'bright' }), tube(4, 15), cut(17, 15, { kind: 'slots', count: 7, width: 5 }), tube(3, 15.4), groove(14), tube(4, 16.4),
  ]),
];
