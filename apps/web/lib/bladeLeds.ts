import { byId as hardwareProfileById } from '@kyberstation/hardware-profiles';
import type { SaberProfile } from '@/stores/saberProfileStore';

export const MAX_BLADE_LEDS = 300;

/** A usable number of LEDs for the main blade, or undefined to keep the saber's own. */
export function parseBladeLeds(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_BLADE_LEDS ? value : undefined;
}

/** LEDs of the main blade as the saber's maker set it up. Unknown for a pasted config. */
export function usualBladeLeds(saber: Pick<SaberProfile, 'hardwareProfileId'> | null | undefined): number | undefined {
  return saber?.hardwareProfileId ? hardwareProfileById(saber.hardwareProfileId)?.blades[0]?.ledCount : undefined;
}

/** LEDs of the main blade that config.h gets. */
export function exportedBladeLeds(
  saber: Pick<SaberProfile, 'hardwareProfileId' | 'bladeLeds'> | null | undefined,
): number | undefined {
  const usual = usualBladeLeds(saber);
  return usual === undefined ? undefined : saber?.bladeLeds ?? usual;
}
