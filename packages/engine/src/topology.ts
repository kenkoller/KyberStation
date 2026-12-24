import { CROSSGUARD_TOPOLOGY, DEFAULT_TOPOLOGY, FOLDED_TOPOLOGY, STAFF_TOPOLOGY, type BladeTopology } from './types.js';

/** The shapes a saber can really have; see hardware-profiles' layout.ts. */
const SHAPES = { single: DEFAULT_TOPOLOGY, folded: FOLDED_TOPOLOGY, staff: STAFF_TOPOLOGY, crossguard: CROSSGUARD_TOPOLOGY };
export type TopologyShape = keyof typeof SHAPES;

export interface SaberTopologyOptions {
  mainLeds: number;
  /** In a staff's second blade or in each side blade. */
  otherLeds?: number;
  /** The other blades hang on the main blade's data wire and repeat it. */
  copies?: boolean;
  /** The other blades share a data wire of their own, so they show the same. */
  shared?: boolean;
}

/** A saber of this shape, blade after blade in one buffer: main blade first. */
export function saberTopology(shape: TopologyShape, { mainLeds, otherLeds = mainLeds, copies, shared }: SaberTopologyOptions): BladeTopology {
  const preset = SHAPES[shape];
  let next = 0;
  const segments = preset.segments.map((segment, i) => {
    const startLED = next;
    next += i === 0 ? mainLeds : otherLeds;
    return {
      ...segment, startLED, endLED: next - 1, ignitionDelay: 0, effectScoping: 'mirror-main' as const,
      ...(copies && i > 0 && { copiesMain: true }), ...(shared && i > 1 && { look: 1 }),
    };
  });
  return { ...preset, totalLEDs: next, segments };
}

/** The same saber with another number of LEDs in its main blade. Its back edge follows, and so does a second blade that was as long. */
export function withMainLeds(topology: BladeTopology, mainLeds: number): BladeTopology {
  const [main, ...others] = topology.segments;
  const before = main!.endLED - main!.startLED + 1;
  if (!mainLeds || before === mainLeds) return topology;
  let next = mainLeds;
  const moved = others.map((segment) => {
    const leds = segment.endLED - segment.startLED + 1;
    const startLED = next;
    next += segment.role === 'main-blade' || (segment.role === 'secondary-blade' && leds === before) ? mainLeds : leds;
    return { ...segment, startLED, endLED: next - 1 };
  });
  return { ...topology, totalLEDs: next, segments: [{ ...main!, startLED: 0, endLED: mainLeds - 1 }, ...moved] };
}
