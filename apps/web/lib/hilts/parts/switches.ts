import { bead, cut, family, groove, part, taper, tube } from '../shape';

const RED = '#b3202a';

/** Where the buttons are. */
export const SWITCHES = [
  ...family('Buttons',
    part('switch', 'plain-switch', 'Flush button', 'standard', [tube(40, 15)], [{ kind: 'button', at: 19, size: 3.6, on: 'bright' }]),
    part('switch', 'leia-rebels-switch', 'One button', 'standard', [
      tube(4, 15), groove(13.8), tube(32, 15), groove(13.8), tube(4, 15),
    ], [{ kind: 'button', at: 21, size: 4, on: 'accent' }]),
    part('switch', 'plo-koon-switch', 'Steel trim, round button', 'standard', [
      bead(4, 16.4, { on: 'bright' }), tube(5, 14.6), tube(36, 15), tube(5, 14.6), bead(4, 16.4, { on: 'bright' }),
    ], [{ kind: 'button', at: 27, size: 5, on: 'bright' }, { kind: 'light', at: 17, color: '#ffd27a' }]),
    part('switch', 'negotiator-switch', 'Knurled bands, raised button', 'standard', [
      tube(4, 15), bead(4, 16.4), cut(13, 15, { kind: 'knurl' }), bead(3.4, 16), tube(24, 15), bead(3.4, 16), cut(13, 15, { kind: 'knurl' }), tube(4, 15.4),
    ], [{ kind: 'button', at: 36, size: 5, on: 'accent' }, { kind: 'screw', at: 30, angle: 44 }, { kind: 'screw', at: 43, angle: 44 }]),
    part('switch', 'dooku-canon-switch', 'Jewel button', 'standard', [
      tube(5, 15), bead(3, 15.8, { on: 'accent' }), tube(30, 14.6), bead(3, 15.8, { on: 'accent' }), tube(7, 15),
    ], [{ kind: 'button', at: 23, size: 4.6, color: '#7a1018' }, { kind: 'screw', at: 14, angle: 0 }, { kind: 'screw', at: 32, angle: 0 }]),
    part('switch', 'curved-switch', 'Two oval pads', 'standard', [
      tube(6, 15), bead(3.6, 16.2, { on: 'accent' }), tube(42, 15), bead(3.6, 16.2, { on: 'accent' }), tube(8, 15),
    ], [{ kind: 'button', at: 22, size: 4, on: 'dark' }, { kind: 'button', at: 35, size: 4, on: 'accent' }, { kind: 'screw', at: 45, angle: 0 }]),
    part('switch', 'ventress-switch', 'Twin buttons', 'standard', [
      tube(6, 15), groove(13.6), tube(34, 15), groove(13.6), tube(6, 15),
    ], [{ kind: 'button', at: 18, size: 3.4, on: 'accent' }, { kind: 'button', at: 30, size: 3.4, on: 'accent' }]),
    part('switch', 'ahsoka-clone-wars-switch', 'Three small buttons', 'standard', [
      bead(4, 16), tube(40, 15), bead(4, 16), tube(3, 15),
    ], [{ kind: 'button', at: 13, size: 2.7, on: 'accent' }, { kind: 'button', at: 23, size: 2.7, on: 'accent' }, { kind: 'button', at: 33, size: 2.7, on: 'accent' }]),
    part('switch', 'vented-switch', 'Vents and a hidden button', ['wide', 'standard'], [
      tube(8, 18), taper(6, 18, 15), cut(26, 15, { kind: 'slots', count: 9, rows: 2, width: 3.4 }), groove(13.4), tube(22, 15), groove(13.4), tube(8, 15),
    ], [{ kind: 'button', at: 53, size: 3.4, color: RED }]),
  ),
  ...family('On a plate or box',
    part('switch', 'meridian-switch', 'Steel plate on black', 'standard', [
      groove(13.8, 1.2), bead(3, 16, { on: 'accent' }), groove(13.8, 1.2), tube(4, 15.4), groove(13.8, 1), tube(35, 15.2, { on: 'dark' }), groove(13.8, 1), tube(4, 15.4), groove(13.8, 1.2),
    ], [
      { kind: 'box', at: 28, w: 12, h: 29, on: 'bright' }, { kind: 'button', at: 23.6, size: 3.8, on: 'accent' }, { kind: 'light', at: 34.6, color: '#7fd0ff' },
      { kind: 'screw', at: 16.4, angle: 0 }, { kind: 'screw', at: 39.6, angle: 0 }, { kind: 'screw', at: 17, angle: -58 }, { kind: 'screw', at: 39, angle: -58 }, { kind: 'screw', at: 17, angle: 58 }, { kind: 'screw', at: 39, angle: 58 },
    ]),
    part('switch', 'graflex-switch', 'Clamp with a red button', 'standard', [
      tube(9, 15), tube(34, 16.4, { on: 'accent' }), tube(5, 15), groove(13.8), tube(16, 15), groove(13.8), tube(4, 15),
    ], [
      { kind: 'lever', at: 26, h: 26, out: 5.4, side: -1, on: 'accent' }, { kind: 'lever', at: 26, h: 10, out: 3, side: 1, on: 'accent' },
      { kind: 'box', at: 26, w: 13, h: 27, on: 'accent' }, { kind: 'button', at: 20, size: 3.8, color: RED },
      { kind: 'screw', at: 33, angle: 0 }, { kind: 'screw', at: 14, angle: -56 }, { kind: 'screw', at: 38, angle: -56 },
    ]),
    part('switch', 'anakin-rots-switch', 'Lever box', 'standard', [
      tube(6, 15), tube(30, 16, { on: 'accent' }), tube(4, 15), groove(13.6), tube(12, 15), bead(3, 15.8),
    ], [
      { kind: 'lever', at: 21, h: 22, out: 4.8, side: -1, on: 'accent' }, { kind: 'box', at: 21, w: 12, h: 22, on: 'dark' }, { kind: 'button', at: 16, size: 3, color: RED }, { kind: 'button', at: 26, size: 3, on: 'bright' },
    ]),
    part('switch', 'dark-switch', 'Black control box', 'standard', [
      tube(7, 15), groove(13.4), tube(46, 15.2), groove(13.4), tube(9, 15),
    ], [
      { kind: 'lever', at: 32, h: 34, out: 3.4, side: -1, on: 'dark' }, { kind: 'box', at: 32, w: 17, h: 38, on: 'dark' },
      { kind: 'button', at: 21, size: 3, on: 'bright' }, { kind: 'button', at: 31, size: 3, color: RED }, { kind: 'light', at: 40, color: '#4fd07a', angle: -8 }, { kind: 'light', at: 40, color: '#e8b04a', angle: 8 },
    ]),
    part('switch', 'windu-switch', 'Plate with two studs', 'standard', [
      tube(5, 15.4, { on: 'bright' }), groove(13.8), tube(40, 15), groove(13.8), tube(6, 15.4, { on: 'bright' }),
    ], [{ kind: 'box', at: 27, w: 14, h: 28, on: 'accent' }, { kind: 'button', at: 20, size: 3, on: 'bright' }, { kind: 'button', at: 33, size: 3, on: 'dark' }]),
    part('switch', 'inquisitor-switch', 'Twin pads, status lights', 'standard', [
      tube(5, 15.4), groove(13.6), cut(46, 15, { kind: 'tracks', count: 6 }, { on: 'body' }), groove(13.6), tube(5, 15.4),
    ], [{ kind: 'box', at: 30, w: 12, h: 34, on: 'dark' }, { kind: 'button', at: 20, size: 3, color: RED }, { kind: 'button', at: 30, size: 3, on: 'bright' }, { kind: 'light', at: 40, color: '#ff5a4a' }]),
  ),
  ...family('Lights, dials and levers',
    part('switch', 'lights-switch', 'Row of lights', 'standard', [
      tube(5, 15.4), groove(13.6), tube(42, 15), groove(13.6), tube(5, 15.4),
    ], [{ kind: 'lights', at: 21, count: 4, gap: 5.4, color: '#4fd07a' }, { kind: 'button', at: 41, size: 3.4, color: RED }]),
    part('switch', 'screen-switch', 'Small screen', 'standard', [
      tube(5, 15.4), groove(13.6), tube(43, 15), groove(13.6), tube(5, 15.4),
    ], [{ kind: 'screen', at: 21, w: 12, h: 18, color: '#7fd0ff' }, { kind: 'button', at: 41, size: 3, on: 'bright' }, { kind: 'screw', at: 11, angle: -58 }, { kind: 'screw', at: 45, angle: -58 }, { kind: 'screw', at: 11, angle: 58 }, { kind: 'screw', at: 45, angle: 58 }]),
    part('switch', 'dial-switch', 'Turning dial', 'standard', [
      tube(6, 15), groove(13.8), tube(36, 15.4), groove(13.8), tube(7, 15),
    ], [{ kind: 'dial', at: 21, size: 6.6, on: 'accent' }, { kind: 'button', at: 37, size: 2.6, on: 'dark' }]),
    part('switch', 'rey-tros-switch', 'Turning wheel', 'standard', [
      tube(8, 15), groove(13.6), cut(12, 16.8, { kind: 'flutes', count: 26 }, { on: 'accent' }), groove(13.6), tube(28, 15),
    ], [{ kind: 'button', at: 38, size: 3.6, on: 'dark' }]),
    part('switch', 'toggle-switch', 'Small lever at the side', 'standard', [
      tube(6, 15), bead(3.4, 16), tube(33, 14.8), bead(3.4, 16), tube(6, 15),
    ], [{ kind: 'toggle', at: 26, side: 1 }, { kind: 'button', at: 20, size: 3.6, on: 'accent' }, { kind: 'light', at: 32, color: '#ffd27a' }]),
  ),
  ...family('Slim',
    part('switch', 'sage-switch', 'Slim, one button', 'narrow', [
      tube(5, 12), groove(10.8), tube(28, 12.4), groove(10.8), tube(6, 12),
    ], [{ kind: 'button', at: 19, size: 3.6, on: 'accent' }, { kind: 'light', at: 28, color: '#7fd0ff' }]),
    part('switch', 'fulcrum-switch', 'Slim, long pad', 'narrow', [
      tube(6, 12), bead(3, 13), tube(37, 12), bead(3, 13), tube(7, 12),
    ], [{ kind: 'box', at: 27, w: 9, h: 24, on: 'dark' }, { kind: 'button', at: 21, size: 2.6, on: 'bright' }, { kind: 'light', at: 33, color: '#d6ecff' }]),
    part('switch', 'slim-lights-switch', 'Slim, three lights', 'narrow', [
      tube(5, 12), groove(10.8), tube(36, 12.2), groove(10.8), tube(5, 12),
    ], [{ kind: 'button', at: 15, size: 3, on: 'accent' }, { kind: 'lights', at: 30, count: 3, gap: 5, color: '#7fd0ff' }]),
  ),
];
