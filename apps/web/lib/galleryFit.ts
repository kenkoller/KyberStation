// What the gallery says about a blade and the saber someone has. A card speaks
// up only when the blade would be another one on that saber. Small losses, such
// as a weaker shimmer, are for the opened blade, and so is a blade that fits.

import type { BladeConfig } from '@kyberstation/engine';
import { mapBladeEffect } from '@kyberstation/codegen';
import type { SaberProfile } from '@/stores/saberProfileStore';
import { boardClash } from './boardMatch';
import { customizedKnobs, getDeliverability, type DesignKnob } from './deliverability';
import { deliveryLabel } from './deliveryLabel';
import { fitsYourSaber } from './fitsYourSaber';
import { knownSaber, recommendedWay } from './saberPaths';

export interface SaberToFit {
  saber: SaberProfile | null | undefined;
  boardId: string;
  /** The app makes the software for this saber itself. */
  canBuild: boolean;
}

/** What stands in the way of every blade, so that it is said once and not on each card. */
export function troubleWithAll({ saber, canBuild }: Omit<SaberToFit, 'boardId'>): string | null {
  const known = knownSaber(saber);
  if (!saber || !known) return null;
  const clash = boardClash(saber.boardType, saber.hardwareProfileId);
  if (clash) return clash.text;
  switch (recommendedWay(known, saber, canBuild)) {
    case 'notes':
      return 'KyberStation can’t make files that its board reads. You can still try, change, save and share every blade.';
    case 'paste-config':
      return 'Each shop wires its sabers differently, so we need the config.h it came with first. Paste it in Advanced, under Put it on my saber.';
    default:
      return null;
  }
}

/** Without these it is a different blade. */
const CHARACTER: ReadonlySet<DesignKnob> = new Set<DesignKnob>(['swingReaction', 'modulation', 'layers', 'reactions', 'phases']);
const STEADY = 1;

function onXenopixel(config: BladeConfig): string | null {
  if (config.importedRawCode) return 'Your Xenopixel only gets its colors.';
  const [effect] = mapBladeEffect(config.style);
  if (effect === STEADY && config.style !== 'stable' && config.style !== 'rotoscope') return 'Your Xenopixel shows it as a steady blade.';
  const used = customizedKnobs(config);
  const lost = getDeliverability(config, 'xenopixel').knobs.some((k) => CHARACTER.has(k.knob) && used.has(k.knob) && k.capability === 'dropped-silently');
  return lost ? 'Your Xenopixel leaves out how it reacts.' : null;
}

/** Why this blade can't be itself on this saber. Null when it can, and while nobody has said which saber it is. */
export function whyItDoesNotFit(config: BladeConfig, to: SaberToFit): string | null {
  const known = knownSaber(to.saber);
  if (!to.saber || !known || troubleWithAll(to)) return null;
  switch (recommendedWay(known, to.saber, to.canBuild)) {
    case 'sd-card':
      return deliveryLabel(config).label === 'Needs firmware' ? 'Your saber needs new software for this one.' : null;
    case 'xenopixel':
      return onXenopixel(config);
    case 'software': {
      const fit = fitsYourSaber({ config, ...to });
      return fit.verdict === 'no' ? (fit.points[0] ?? fit.headline) : null;
    }
    default:
      return null;
  }
}
