import type { BladeConfig, RGB } from '@kyberstation/engine';
import { generateStyleCode, sameLook } from '@kyberstation/codegen';
import { onThisSaber } from '@/lib/onThisSaber';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';
import { COLORS, SHELVES, type Look } from './looks';

export const sameColor = (a: RGB | undefined, b: RGB | undefined): boolean =>
  a !== undefined && b !== undefined && a.r === b.r && a.g === b.g && a.b === b.b;

/** The design a look opens as. */
export function openLook(look: Pick<Look, 'config'>, current: BladeConfig): BladeConfig {
  return onThisSaber(look.config, current);
}

/** Tells whether a look is the one on the blade being edited. */
export function showsLook(open: BladeConfig): (look: Pick<Look, 'config'>) => boolean {
  const { name, baseColor, style, otherBlades } = open;
  const whole = JSON.stringify(open);
  // With looks on other blades around it, only this blade's part can be the same.
  if (!otherBlades?.own) return (look) => look.config.name === name && JSON.stringify(openLook(look, open)) === whole;
  return (look) => look.config.style === style && sameColor(look.config.baseColor, baseColor) && sameLook(look.config, open);
}

const LOOK_NAMES = new Set([DEFAULT_CONFIG.name, ...SHELVES.flatMap((s) => s.looks.map((l) => l.name))]);

/** An edited "Yoda" isn't Yoda any more. Names people chose are kept. */
export function nameAfterEdit(name: string | undefined, galleryNames: ReadonlySet<string>): string {
  return !name || LOOK_NAMES.has(name) || galleryNames.has(name) ? 'My blade' : name;
}

/** Whether changing these settings would change the exported blade at all. */
export function changesBlade(config: BladeConfig, change: Partial<BladeConfig>): boolean {
  try {
    const code = (c: BladeConfig) => generateStyleCode(c, { comments: false });
    return code(config) !== code({ ...config, ...change });
  } catch {
    return true;
  }
}

/** Settings the simple editor can't show, if the design uses any. */
export function advancedParts(config: BladeConfig): 'code' | 'settings' | null {
  if (config.importedRawCode) return 'code';
  const { modulation } = config as { modulation?: { bindings?: readonly unknown[] } };
  const some = (list: readonly unknown[] | undefined) => (list?.length ?? 0) > 0;
  const uses =
    some(modulation?.bindings) || some(config.layers) || some(config.reactions) ||
    config.dualModeIgnition || (config.phases?.length ?? 0) > 1;
  return uses ? 'settings' : null;
}

export type SwingReaction = 'none' | 'brighter' | 'color';

export function swingReaction(config: BladeConfig): SwingReaction {
  if (config.motionSwingColorShift) return 'color';
  return (config.motionSwingBrighten ?? 0) > 0 ? 'brighter' : 'none';
}

/** The settings behind a swing reaction. Leaves out what it doesn't use. */
export function withSwingReaction(config: BladeConfig, reaction: SwingReaction, color?: RGB): BladeConfig {
  const next = { ...config };
  delete next.motionSwingBrighten;
  delete next.motionSwingColorShift;
  if (reaction === 'brighter') next.motionSwingBrighten = 45;
  if (reaction === 'color') next.motionSwingColorShift = color ?? contrastingColor(config.baseColor);
  return next;
}

/** The palette color furthest from this one. White is left out. */
export function contrastingColor(from: RGB): RGB {
  const distance = (c: RGB) => (c.r - from.r) ** 2 + (c.g - from.g) ** 2 + (c.b - from.b) ** 2;
  return COLORS.filter((c) => c.name !== 'White').reduce((best, c) =>
    distance(c.color) > distance(best.color) ? c : best,
  ).color;
}

export const toHex = ({ r, g, b }: RGB): string =>
  '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

export function fromHex(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return { r: n >> 16, g: (n >> 8) & 255, b: n & 255 };
}
