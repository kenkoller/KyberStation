/**
 * The crystal behind an opening in the hilt. The dark crystal is part of the
 * drawing; what lights up is kept apart, so the light can change many times a
 * second without drawing the hilt again.
 */

import { ellipse, pill, polygon } from './paths';
import type { Layer } from './draw';

export interface Crystal {
  /** The glow around the opening. */
  halo: { cy: number; rx: number; ry: number };
  /** The space behind the crystal. */
  room: string;
  /** The edge of the opening catches the light too. */
  rim: boolean;
  shape: string;
  /** The brightest part, in the middle. */
  core: string;
  /** What is in front: the crystal's own faces, and rods. */
  front: Layer[];
}

export type WindowStyle = 'slot' | 'cage' | 'gem' | 'hex' | 'barred';

interface Opening {
  style: WindowStyle;
  /** Middle, height, and half the width there is. */
  y: number;
  h: number;
  half: number;
  /** Paints for the frame, the rods and their shine. */
  frame: string;
  plate: string;
}

/** Frame and dark room first, then the crystal in it. */
export function crystalBehind({ style, y, h, half, frame, plate }: Opening): { layers: Layer[]; crystal: Crystal } {
  const top = y - h / 2;
  const cage = style === 'cage';
  /** The opening, or its frame when it is a little larger. */
  const opening = (more: number) => {
    const [x, v] = [half + more, h / 2 + more];
    if (style === 'gem') return ellipse(0, y, x, v);
    if (style === 'hex') return polygon([[0, y - v], [x, y - v * 0.62], [x, y + v * 0.62], [0, y + v], [-x, y + v * 0.62], [-x, y - v * 0.62]]);
    return pill(-x, y - v, 2 * x, 2 * v, cage ? 0.8 : x);
  };
  const room = opening(0);
  const around = opening(1.6);

  // Seen from the side: six corners, a bright face on the left and a dark one on the right.
  const w = style === 'gem' ? half * 0.62 : Math.min(half * 0.6, 6);
  const long = h * (cage ? 0.37 : style === 'gem' ? 0.36 : 0.42);
  const at = (x: number, v: number) => [x * w, y + v * long] as const;
  const [tip, end] = [at(-0.1, -1), at(0.15, 1)];
  const [upLeft, downLeft, upRight, downRight] = [at(-1, -0.44), at(-0.86, 0.62), at(0.92, -0.56), at(1, 0.5)];

  const front: Layer[] = [
    { d: polygon([tip, at(-0.24, -0.36), at(-0.3, 0.52), end, downLeft, upLeft]), fill: '#fff', opacity: 0.17 },
    { d: polygon([at(0.42, -0.44), upRight, downRight, at(0.5, 0.44)]), fill: '#000', opacity: 0.2 },
  ];
  if (cage) {
    const cup = h * 0.12;
    const cups = pill(-half * 0.6, top, half * 1.2, cup, 0.8) + pill(-half * 0.6, top + h - cup, half * 1.2, cup, 0.8);
    front.push({ d: cups, fill: frame }, { d: cups, fill: plate });
    for (const x of [-half * 0.84, half * 0.84]) {
      front.push({ d: pill(x - 1.1, top, 2.8, h, 0.5), fill: '#000', opacity: 0.55 }, { d: pill(x - 1.3, top, 2.6, h, 0.5), fill: frame });
    }
  } else if (style !== 'hex') {
    // Glass.
    front.push({ d: style === 'gem' ? ellipse(-half * 0.3, y - h * 0.24, half * 0.36, h * 0.09) : pill(-half * 0.72, top + half * 0.7, half * 0.26, h - half * 1.4, half), fill: '#fff', opacity: 0.2 });
  }

  if (style === 'barred') {
    const bars = (off: number) => [-0.25, 0, 0.25].map((t) => pill(-half - 0.6, y + t * h - 0.8 + off, 2 * half + 1.2, 1.6, 0.4)).join('');
    front.push({ d: bars(0.9), fill: '#000', opacity: 0.55 }, { d: bars(0), fill: frame });
  }

  return {
    layers: [...(cage ? [] : [{ d: around, fill: frame }]), { d: room, fill: '#07080a' }, { d: polygon([tip, upRight, downRight, end, downLeft, upLeft]), fill: '#4a545e' }],
    crystal: {
      halo: { cy: y, rx: half + 14, ry: h / 2 + 12 },
      room,
      rim: !cage,
      shape: polygon([tip, upRight, downRight, end, downLeft, upLeft]),
      core: polygon([at(0, -0.8), at(0.36, -0.3), at(0.32, 0.4), at(0.02, 0.78), at(-0.38, 0.36), at(-0.34, -0.34)]),
      front,
    },
  };
}
