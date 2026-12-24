import { byId as hardwareProfileById } from '@kyberstation/hardware-profiles';

/**
 * Tap sensitivity is ProffieOS's CLASH_THRESHOLD_G: how hard a hit has to be,
 * in G, to count as a clash. Lower means lighter taps count.
 */
export const TAP_THRESHOLD_MIN = 1;
export const TAP_THRESHOLD_MAX = 8;
/** Same step as the saber's own settings menu. */
export const TAP_THRESHOLD_STEP = 0.25;
/** What the generic config uses when no chassis is picked. */
export const DEFAULT_TAP_THRESHOLD = 3;

/** A usable threshold, or undefined to keep the saber's own default. */
export function parseTapThreshold(value: unknown): number | undefined {
  return typeof value === 'number' && value >= TAP_THRESHOLD_MIN && value <= TAP_THRESHOLD_MAX
    ? value
    : undefined;
}

const DEFINE = /^([ \t]*#define[ \t]+CLASH_THRESHOLD_G[ \t]+)\S+/m;

/** The value an export uses when the user hasn't picked one. */
export function defaultTapThreshold(
  hardwareProfileId?: string,
  customPasteConfig?: string,
): number | undefined {
  if (hardwareProfileId === 'custom-paste') {
    const pasted = Number(DEFINE.exec(customPasteConfig ?? '')?.[0].split(/\s+/).pop());
    return Number.isFinite(pasted) && pasted > 0 ? pasted : undefined;
  }
  const profile = hardwareProfileId ? hardwareProfileById(hardwareProfileId) : undefined;
  return profile?.clashThresholdG ?? DEFAULT_TAP_THRESHOLD;
}

/** Set a `#define` in a pasted config.h, adding the line if it has none. */
export function setDefineInConfig(configH: string, name: string, value?: number): string {
  const line = `#define ${name}${value === undefined ? '' : ` ${value}`}`;
  const existing = new RegExp(`^[ \\t]*#define[ \\t]+${name}\\b[^\\n/]*`, 'm');
  if (existing.test(configH)) return configH.replace(existing, (old) => line + (/\s*$/.exec(old)?.[0] ?? ''));
  return configH.replace(/^[ \t]*#ifdef[ \t]+CONFIG_TOP[^\n]*\n/m, (top) => `${top}${line}\n`);
}

/** Set the threshold in a pasted config.h, adding the line if it has none. */
export function setTapThresholdInConfig(configH: string, threshold: number): string {
  return DEFINE.test(configH)
    ? configH.replace(DEFINE, `$1${threshold}`)
    : setDefineInConfig(configH, 'CLASH_THRESHOLD_G', threshold);
}
