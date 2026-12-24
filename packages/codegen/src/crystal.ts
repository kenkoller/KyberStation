// ─── The light in a crystal chamber ───
//
// On the saber a crystal is a blade of its own, so it gets a style of its own.
// A style with an InOutTrL goes dark with the saber and ProffieOS cuts its
// power. One without never says it is black, so ProffieOS keeps it lit while
// the saber is off (`WS2811_Blade::Loop`), until IDLE_OFF_TIME if that is set.

import type { RGB } from './ASTBuilder.js';
import { FULL, int, t } from './motionStyles.js';
import type { StyleNode } from './types.js';

/** Mirrors the engine's type. */
export interface CrystalLook {
  look: 'blade' | 'steady' | 'breathe' | 'heartbeat' | 'flicker' | 'off';
  color?: RGB;
  always?: boolean;
}

export const CRYSTAL_LOOKS: readonly { id: CrystalLook['look']; label: string; about: string }[] = [
  { id: 'blade', label: 'Same as the blade', about: 'Shows the blade’s style, flashes included.' },
  { id: 'steady', label: 'Steady', about: 'One color that stays.' },
  { id: 'breathe', label: 'Slow breathing', about: 'Swells and dims every five seconds.' },
  { id: 'heartbeat', label: 'Heartbeat', about: 'Two quick beats, then a rest.' },
  { id: 'flicker', label: 'Flicker', about: 'Restless, like a cracked crystal.' },
  { id: 'off', label: 'Off', about: 'The chamber stays dark.' },
];

/** How long the saber may lie there before a crystal that stays lit goes dark. */
export const CRYSTAL_IDLE_MS = 10 * 60 * 1000;

type Design = { baseColor: RGB; crystal?: CrystalLook };

const known = (look: string | undefined) => CRYSTAL_LOOKS.some((l) => l.id === look);

/** The look a design gives the crystal. Anything unknown copies the blade. */
export function crystalLookOf({ baseColor, crystal }: Design): Required<CrystalLook> {
  const look = known(crystal?.look) ? crystal!.look : 'blade';
  const own = look !== 'blade' && look !== 'off';
  return { look, color: crystal?.color ?? baseColor, always: own && crystal?.always === true };
}

const dimmed = (color: RGB, part: number): StyleNode => t('Mix', int(part * FULL), 'Black', color);

/** What the crystal shows while it is lit. */
function light(look: CrystalLook['look'], color: RGB): StyleNode {
  switch (look) {
    case 'breathe':
      return t('Mix', t('Scale', t('Sin', int(12)), int(0.25 * FULL), int(FULL)), 'Black', color);
    case 'heartbeat': {
      const [rest, second] = [dimmed(color, 0.3), dimmed(color, 0.75)];
      return t('TransitionLoop', rest, t('TrConcat',
        t('TrFade', 70), color, t('TrFade', 180), rest, t('TrFade', 70), second, t('TrFade', 300), rest, t('TrDelay', 580)));
    }
    case 'flicker':
      return t('BrownNoiseFlicker', dimmed(color, 0.35), color, 200);
    default:
      return t('Layers', color);
  }
}

/** The crystal's own style, or null when it copies the blade. */
export function crystalStyle(design: Design): StyleNode | null {
  const { look, color, always } = crystalLookOf(design);
  if (look === 'blade') return null;
  if (look === 'off') return t('StylePtr', 'Black');
  const shown = light(look, color);
  return t('StylePtr', always ? shown : t('Layers', shown, t('InOutTrL', t('TrFade', 300), t('TrFade', 500))));
}
