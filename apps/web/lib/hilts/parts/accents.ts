import { bead, cut, groove, part, taper, tube } from '../shape';

/** Rings and other extras, to put anywhere between the two ends. */
export const RINGS = [
  part('accent-ring', 'brass-band', 'Band', 'standard', [groove(13.8, 1.2), tube(6, 16, { on: 'accent' }), groove(13.8, 1.2)]),
  part('accent-ring', 'bronze-band', 'Round ring', 'standard', [groove(13.8, 1), bead(6, 17, { on: 'accent' }), groove(13.8, 1)]),
  part('accent-ring', 'gold-band', 'Double ring', 'standard', [bead(3.6, 16.6, { on: 'accent' }), groove(13.8, 1.4), bead(3.6, 16.6, { on: 'accent' })]),
  part('accent-ring', 'silver-band', 'Steel band', 'standard', [groove(13.8, 1.2), tube(6, 16, { on: 'bright' }), groove(13.8, 1.2)]),
  part('accent-ring', 'chrome-trim', 'Thin steel lines', 'standard', [tube(2, 15), tube(1.6, 15.8, { on: 'bright' }), groove(14, 1.2), tube(1.6, 15.8, { on: 'bright' }), tube(2, 15)]),
  part('accent-ring', 'black-band', 'Black O-rings', 'standard', [bead(3.4, 16.2, { on: 'dark' }), tube(1.6, 14.4), bead(3.4, 16.2, { on: 'dark' }), tube(1.6, 14.4), bead(3.4, 16.2, { on: 'dark' })]),
  part('accent-ring', 'gear-ring', 'Toothed ring', 'standard', [groove(13.8, 1.2), cut(8, 17, { kind: 'flutes', count: 28 }, { on: 'accent' }), groove(13.8, 1.2)]),
  part('accent-ring', 'choke', 'Narrow neck', 'standard', [taper(4, 15, 12), tube(8, 11.8, { on: 'accent' }), taper(4, 12, 15)]),
  part('accent-ring', 'leather-wrap', 'Leather strap', 'standard', [groove(13.8, 1), cut(17, 15.6, { kind: 'strap', every: 5.8 }, { on: 'wrap' }), groove(13.8, 1)]),
  part('accent-ring', 'activation-box', 'Clamp', 'standard', [tube(3, 15), tube(16, 16.4, { on: 'accent' }), tube(3, 15)], [
    { kind: 'lever', at: 11, h: 11, out: 5, side: -1, on: 'accent' }, { kind: 'box', at: 11, w: 12, h: 12, on: 'accent' }, { kind: 'button', at: 11, size: 3, on: 'dark' },
  ]),
  part('accent-ring', 'crossguard-quillon', 'Crossguard', ['wide', 'standard'], [
    tube(4, 18), groove(16), tube(20, 18.4), groove(14.6), taper(4, 17, 15),
  ], [{ kind: 'guard', at: 15.8, r: 7.6, reach: 48 }, { kind: 'screw', at: 9, angle: -34 }, { kind: 'screw', at: 9, angle: 34 }, { kind: 'screw', at: 22.6, angle: -34 }, { kind: 'screw', at: 22.6, angle: 34 }]),
];

/** Sections with a crystal in them. */
export const CHAMBERS = [
  part('chamber', 'chamber-slot', 'Long window', 'standard', [tube(4, 15), groove(13.8), tube(40, 15.4), groove(13.8), tube(4, 15)], [{ kind: 'window', style: 'slot', at: 25.8, h: 29, w: 13 }]),
  part('chamber', 'chamber-cage', 'Open cage', 'standard', [tube(5, 15.6), tube(36, 13.4, { on: 'dark' }), tube(5, 15.6)], [{ kind: 'window', style: 'cage', at: 23, h: 36, w: 24 }]),
  part('chamber', 'chamber-gems', 'Three round windows', 'standard', [tube(4, 15), groove(13.8), tube(42, 15.2), groove(13.8), tube(4, 15)], [14, 26.8, 39.6].map((at) => ({ kind: 'window' as const, style: 'gem' as const, at, h: 8.4, w: 8.4 }))),
];
