// The saber on a phone that is held as its hilt: each blade whole, with its
// tip. In real proportions it would be as thin as a thread on such a small
// screen, so its length is drawn on a smaller scale than its width and the hilt.

import { inchesAside, type PlacedBlade } from './saberLayout';

/** From the tip to the end of the screen, as a share of its length. The usual blade ends between the buttons there. */
const ABOVE_TIP = 0.08;
/** How much of the screen's length shows the hilt of a saber with one blade. */
const HILT_SHOWN = 0.125;
/** A blade this wide still leaves room for its glow, and for the buttons at both sides. */
const INCH_OF_WIDTH = 0.083;
const INCH_OF_LENGTH = 0.041;
/** Between the tip of a side blade and the edge of the screen. */
const BESIDE_SIDE_BLADE = 14;
/** With a second blade all of the hilt shows, this much larger than the blades are long. */
const HILT_LARGER = 1.3;

export interface PhoneSaber {
  /** Where the main blade starts, from the end of the phone that is held. */
  startX: number;
  /** Pixels per inch of a blade that runs along the phone. */
  along: number;
  /** Pixels per inch of everything else: widths, the hilt, side blades. */
  inch: number;
  /** Blades are drawn this much wider than they are. */
  wider: number;
}

/**
 * Where it goes on a screen of `long` × `across` pixels, with the main blade
 * pointing right. `clear` is what the buttons take at the end that is held.
 */
export function phoneSaber(
  { blades, inches, hiltInches, showsHilt }: { blades: readonly PlacedBlade[]; inches: number; hiltInches: number; showsHilt: boolean },
  long: number,
  across: number,
  clear: number,
): PhoneSaber {
  const second = blades.find((b) => b.heading === 'left');
  const side = blades.find((b) => b.heading === 'up' || b.heading === 'down');
  const largest = Math.min(across * INCH_OF_WIDTH, long * INCH_OF_LENGTH, side ? (across / 2 - BESIDE_SIDE_BLADE) / inchesAside(blades) : Infinity);

  if (second) {
    const both = inches + second.length;
    const room = long * (1 - 2 * ABOVE_TIP);
    const inch = Math.min(largest, (HILT_LARGER * room) / (both + HILT_LARGER * hiltInches));
    const along = Math.min(inch, (room - hiltInches * inch) / both);
    return { startX: (long + hiltInches * inch + (second.length - inches) * along) / 2, along, inch, wider: 1.5 };
  }
  // Arms stay above the buttons.
  const startX = Math.max(showsHilt ? long * HILT_SHOWN : 0, side ? clear - side.x * largest : 0);
  return { startX, along: Math.min(largest, (long * (1 - ABOVE_TIP) - startX) / inches), inch: largest, wider: 1 };
}
