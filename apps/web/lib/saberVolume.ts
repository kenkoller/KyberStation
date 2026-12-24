import { byId as hardwareProfileById } from '@kyberstation/hardware-profiles';

/** ProffieOS's VOLUME. Small amplifiers in some hilts want much less than a stock board. */
export const VOLUME_MIN = 100;
export const VOLUME_MAX = 3000;
export const VOLUME_STEP = 50;
/** What the generic config uses when no saber is picked. */
export const DEFAULT_VOLUME = 2000;

/** A usable volume, or undefined to keep the saber's own default. */
export function parseVolume(value: unknown): number | undefined {
  return typeof value === 'number' && value >= VOLUME_MIN && value <= VOLUME_MAX ? value : undefined;
}

/** The volume an export uses when the user hasn't picked one. */
export function defaultVolume(hardwareProfileId?: string, customPasteConfig?: string): number | undefined {
  if (hardwareProfileId === 'custom-paste') {
    const pasted = Number(/^[ \t]*#define[ \t]+VOLUME[ \t]+(\d+)/m.exec(customPasteConfig ?? '')?.[1]);
    return Number.isFinite(pasted) && pasted > 0 ? pasted : undefined;
  }
  return (hardwareProfileId ? hardwareProfileById(hardwareProfileId)?.defaultVolume : undefined) ?? DEFAULT_VOLUME;
}
