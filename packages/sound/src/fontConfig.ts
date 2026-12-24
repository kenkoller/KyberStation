/**
 * `smoothsw.ini` and `config.ini`, the two settings files ProffieOS reads from
 * a font folder. Names, defaults and format are ProffieOS 7.12's
 * (sound/smooth_swing_config.h, sound/hybrid_font.h, common/config_file.h).
 */

export type FontConfigFile = 'smoothsw.ini' | 'config.ini';

export interface FontSetting {
  file: FontConfigFile;
  /** The name ProffieOS looks for. */
  key: string;
  /** What ProffieOS uses when the file does not say. */
  defaultValue: number;
  min: number;
  max: number;
  step: number;
  label: string;
  help: string;
  unit?: string;
}

const smooth = (setting: Omit<FontSetting, 'file'>): FontSetting => ({ file: 'smoothsw.ini', ...setting });
const font = (setting: Omit<FontSetting, 'file'>): FontSetting => ({ file: 'config.ini', ...setting });

export const FONT_SETTINGS = {
  sensitivity: smooth({ key: 'SwingSensitivity', defaultValue: 450, min: 100, max: 1000, step: 10, unit: '°/s', label: 'Speed for full loudness', help: 'How fast you have to swing for the loudest swing sound. Lower reacts to smaller moves.' }),
  threshold: smooth({ key: 'SwingStrengthThreshold', defaultValue: 20, min: 5, max: 150, step: 1, unit: '°/s', label: 'Swings start at', help: 'Slower moves than this make no swing sound.' }),
  sharpness: smooth({ key: 'SwingSharpness', defaultValue: 1.75, min: 0.5, max: 5, step: 0.05, label: 'Sharpness', help: 'Low: the sound grows evenly with speed. High: it stays quiet, then jumps up in a fast swing.' }),
  volume: smooth({ key: 'MaxSwingVolume', defaultValue: 3, min: 0, max: 6, step: 0.1, unit: '×', label: 'Swing loudness', help: 'How loud the fastest swing is.' }),
  ducking: smooth({ key: 'MaximumHumDucking', defaultValue: 75, min: 0, max: 100, step: 1, unit: '%', label: 'Hum steps back', help: 'How much quieter the hum gets in the fastest swing.' }),
  transition1: smooth({ key: 'Transition1Degrees', defaultValue: 45, min: 5, max: 180, step: 1, unit: '°', label: 'First blend', help: 'How far the blade turns while the low and high swing sounds blend. Small is abrupt, large is soft.' }),
  transition2: smooth({ key: 'Transition2Degrees', defaultValue: 160, min: 5, max: 180, step: 1, unit: '°', label: 'Second blend', help: 'The same for the blend half a turn later.' }),
  accentSpeed: smooth({ key: 'AccentSwingSpeedThreshold', defaultValue: 0, min: 0, max: 1000, step: 10, unit: '°/s', label: 'Extra swing sound from', help: 'Swings faster than this also play one of the font’s single swing sounds (swng or swing files). 0 turns them off.' }),
  slash: smooth({ key: 'AccentSlashAccelerationThreshold', defaultValue: 260, min: 0, max: 1000, step: 10, unit: '°/s²', label: 'Slash sound from', help: 'A swing that starts more suddenly than this plays a slsh file instead, if the font has one.' }),
  humVolume: font({ key: 'volHum', defaultValue: 15, min: 0, max: 16, step: 1, unit: '/ 16', label: 'Hum loudness', help: 'Loudness of the hum in this font.' }),
  effectVolume: font({ key: 'volEff', defaultValue: 16, min: 0, max: 16, step: 1, unit: '/ 16', label: 'Effects loudness', help: 'Loudness of ignition, clash, blast and the other single sounds.' }),
  humStart: font({ key: 'humStart', defaultValue: 100, min: 0, max: 2000, step: 10, unit: 'ms', label: 'Hum starts before ignition ends', help: 'How long before the end of the ignition sound the hum comes in.' }),
  accentVolume: font({ key: 'ProffieOSMaxSwingVolume', defaultValue: 2, min: 0, max: 4, step: 0.1, unit: '×', label: 'Extra swing loudness', help: 'How loud the extra swing sound is in a fast swing.' }),
  accentSharpness: font({ key: 'ProffieOSSwingVolumeSharpness', defaultValue: 0.5, min: 0.1, max: 3, step: 0.1, label: 'Extra swing sharpness', help: 'Low: the extra sound is loud at once. High: only the fastest swings make it loud.' }),
  accentDucking: font({ key: 'ProffieOSSmoothSwingDucking', defaultValue: 0.2, min: 0, max: 1, step: 0.05, label: 'Swing steps back for it', help: 'How much the normal swing sound gets quieter while the extra one plays.' }),
  accentOverlap: font({ key: 'ProffieOSSwingOverlap', defaultValue: 0.5, min: 0, max: 1, step: 0.05, label: 'Next one can start after', help: 'The part of an extra swing sound that has to play before the next may start. 1 is all of it.' }),
  accentRelease: font({ key: 'ProffieOSSwingLowerThreshold', defaultValue: 200, min: 0, max: 600, step: 10, unit: '°/s', label: 'A new swing counts below', help: 'The blade has to slow down to this before another extra swing sound can play.' }),
  // Only for fonts without low and high swing sounds. The slash setting for them,
  // ProffieOSSlashAccelerationThreshold, is longer than the 32 letters ProffieOS
  // reads of a name, so no file can change it.
  plainSpeed: font({ key: 'ProffieOSSwingSpeedThreshold', defaultValue: 250, min: 50, max: 1000, step: 10, unit: '°/s', label: 'Swing sound from', help: 'How fast you have to swing to hear a swing sound.' }),
} as const satisfies Record<string, FontSetting>;

export type FontSettingId = keyof typeof FONT_SETTINGS;
export type FontSettings = Record<FontSettingId, number>;

export const FONT_SETTING_IDS = Object.keys(FONT_SETTINGS) as FontSettingId[];

export const DEFAULT_FONT_SETTINGS = Object.fromEntries(
  FONT_SETTING_IDS.map((id) => [id, FONT_SETTINGS[id].defaultValue]),
) as FontSettings;

/** Swing feels to start from. Everything they leave out stays as it is in the font. */
export const SWING_PRESETS: ReadonlyArray<{ id: string; label: string; help: string; values: Partial<FontSettings> }> = [
  { id: 'smooth', label: 'Smooth', help: 'Grows evenly, long soft blends', values: { sensitivity: 550, threshold: 15, sharpness: 1.2, volume: 2.5, ducking: 60, transition1: 70, transition2: 170 } },
  { id: 'snappy', label: 'Snappy', help: 'Full loudness from a flick of the wrist', values: { sensitivity: 280, threshold: 30, sharpness: 2.4, volume: 3, ducking: 80, transition1: 25, transition2: 120 } },
  { id: 'heavy', label: 'Heavy', help: 'Wants a big swing, then drowns the hum', values: { sensitivity: 650, threshold: 25, sharpness: 2, volume: 4, ducking: 95, transition1: 60, transition2: 160 } },
];

// ProffieOS: [a-z0-9_.] names in any case, spaces allowed around them and "=".
const LINE = /^(\s*)([A-Za-z0-9_.]+)(\s*=\s*)([-+]?[0-9.]+)?(.*)$/;

/** ProffieOS stops reading at the variable "end". */
const isEnd = (line: string) => /^\s*end(?![a-z0-9_.])/i.test(line);

/** Every value in the file, by lowercase name. The last one of a name counts. */
export function parseFontConfig(text: string): Map<string, number> {
  const values = new Map<string, number>();
  for (const line of text.split(/\r?\n/)) {
    if (isEnd(line)) break;
    const [, , name, , number] = LINE.exec(line) ?? [];
    const value = Number(number);
    if (name && number !== undefined && Number.isFinite(value)) values.set(name.toLowerCase(), value);
  }
  return values;
}

/** ProffieOS reads plain decimals only. */
const decimal = (value: number) => String(Number(value.toFixed(4)));

/**
 * `text` with `values` in it. Lines, comments, order and line endings it does
 * not have to touch stay as they are.
 */
export function mergeFontConfig(text: string | undefined, values: Readonly<Record<string, number>>): string {
  const newline = text?.includes('\r\n') ? '\r\n' : '\n';
  const lines = text ? text.split(/\r?\n/) : [];
  const found = lines.findIndex(isEnd);
  let end = found < 0 ? lines.length : found;
  // Add after the last line of text, not after the final line break.
  while (found < 0 && end > 0 && lines[end - 1].trim() === '') end--;

  for (const [key, value] of Object.entries(values)) {
    let at = -1;
    for (let i = 0; i < end; i++) if (LINE.exec(lines[i])?.[2].toLowerCase() === key.toLowerCase()) at = i;
    if (at < 0) {
      lines.splice(end++, 0, `${key}=${decimal(value)}`);
    } else {
      const [, indent, name, equals, , rest] = LINE.exec(lines[at])!;
      lines[at] = `${indent}${name}${equals}${decimal(value)}${rest}`;
    }
  }
  const merged = lines.join(newline);
  return merged.endsWith(newline) ? merged : merged + newline;
}
