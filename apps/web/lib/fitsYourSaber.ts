// ─── Does this design fit the saber? ───
//
// One answer for the whole app, from what is known elsewhere: the board
// (boardMatch), the way the design travels (saberPaths, deliverability), the
// room for firmware (firmwareCost) and the saber's own blades (saberSetup).

import type { BladeConfig } from '@kyberstation/engine';
import { litPartOf, looksOf, wholeDesign } from '@kyberstation/codegen';
import { separateBlades, setupProblems } from '@kyberstation/hardware-profiles';
import type { SaberProfile } from '@/stores/saberProfileStore';
import { exportedBladeLeds } from './bladeLeds';
import { bladesOf } from './blades';
import { boardClash } from './boardMatch';
import { customizedKnobs, getDeliverability, humanizeKnob, previewOnlySettings } from './deliverability';
import { firmwareSpace, kilobytes } from './firmwareCost';
import { propChoice, propWarnings } from './propFiles';
import { knownSaber, leftBehind, recommendedWay, type DeliveryWay } from './saberPaths';
import { saberHasCrystal, setupOf, wiringProfile } from './saberSetup';

export interface Fit {
  verdict: 'fits' | 'partly' | 'no' | 'ask';
  /** The whole answer in a few words. */
  headline: string;
  /** What won't work and why, the worst first. */
  points: string[];
  /** Good to know, but nothing is lost. */
  notes: string[];
}

export interface FitQuestion {
  config: BladeConfig;
  saber: SaberProfile | null | undefined;
  /** The board picked in the app, for people without a saved saber. */
  boardId: string;
  /** The other designs that go into the same firmware. */
  others?: readonly BladeConfig[];
  editMode?: boolean;
  /** The app makes the software itself. */
  canBuild?: boolean;
}

function wayFor(saber: SaberProfile | null | undefined, boardId: string, canBuild?: boolean): DeliveryWay {
  const known = saber ? knownSaber(saber) : null;
  if (known) return recommendedWay(known, saber, canBuild);
  if (boardId.startsWith('xenopixel')) return 'xenopixel';
  return boardId.startsWith('proffie') ? 'find-out' : 'notes';
}

const list = (names: readonly string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

/** What new software can't do for this design on this saber. */
function softwareTroubles({ config, saber, boardId, others = [], editMode }: FitQuestion): { no: string[]; partly: string[] } {
  const no: string[] = [];
  const partly: string[] = [];
  const profile = wiringProfile(saber);
  if (profile && (saber?.layout || saber?.crystal)) no.push(...setupProblems(profile, setupOf(saber)));

  const boardName = saber?.boardType ?? (boardId === 'proffie-v2.2' ? 'Proffie V2' : undefined);
  const chassis = { hardwareProfileId: saber?.hardwareProfileId, boardName, screen: saber?.hasScreen, setup: setupOf(saber) };
  const space = firmwareSpace(others.length > 0 ? others : [config], config, chassis, editMode);
  if (space.verdict !== 'fits') {
    const what = others.length > 1 ? `Your ${others.length} presets make` : 'This design makes';
    const size = `${what} a firmware of about ${kilobytes(space.base + space.styles)}, and the board has room for ${kilobytes(space.limit)}.`;
    if (space.verdict === 'over') no.push(`${size} Take something out.`);
    else partly.push(`${size} That is too close to call.`);
  }

  const blades = profile ? separateBlades(saber?.layout) : 0;
  partly.push(...propWarnings(propChoice(config), saber?.hardwareProfileId, [config], blades));
  const looks = looksOf(config, blades);
  const routes = looks.flatMap((look) => (customizedKnobs(look).has('modulation')
    ? getDeliverability(look, 'proffie').knobs.filter((k) => k.knob === 'modulation' && k.capability === 'partial').map((k) => k.reason) : []));
  partly.push(...new Set(routes));
  const left = [...new Set(looks.flatMap(previewOnlySettings))];
  if (left.length > 0) partly.push(`No saber gets these yet: ${left.join(', ')}.`);
  return { no, partly };
}

function goodToKnow({ config, saber, boardId }: FitQuestion): string[] {
  const notes: string[] = [];
  const leds = exportedBladeLeds(saber);
  if (leds !== undefined && leds !== config.ledCount) notes.push(`Your saber has ${leds} LEDs and this preview ${config.ledCount}. The design is stretched to fit.`);
  if (saber && config.crystal && !saberHasCrystal(saber)) notes.push('It has a look for a crystal chamber. Your saber has none, so that part is left out.');
  if (saber && config.otherBlades && wiringProfile(saber)) {
    const { names, why } = bladesOf(saber, boardId);
    if (names.length === 0 && !why) notes.push('It has settings for a second blade or side blades. Your saber has one blade, so they are left out there. The design keeps them.');
    else if (why && config.otherBlades.own) notes.push(`It has a look of its own for another blade. ${why}`);
  }
  return notes;
}

export function fitsYourSaber(asked: FitQuestion): Fit {
  const question = { ...asked, config: wholeDesign(asked.config) };
  const { config, saber, boardId } = question;
  const clash = saber ? boardClash(saber.boardType, saber.hardwareProfileId) : null;
  if (clash) return { verdict: 'no', headline: 'Check your board first', points: [clash.text], notes: [] };

  const notes = goodToKnow(question);
  const way = wayFor(saber, boardId, question.canBuild);
  switch (way) {
    case 'find-out':
      return { verdict: 'ask', headline: 'Pick your saber to see if this fits', points: [], notes: [] };
    case 'notes':
      return {
        verdict: 'no', headline: 'No files for this board', notes: [],
        points: ['KyberStation can’t make files that this board reads. You can download the colors and times and enter them in the app that came with your saber.'],
      };
    case 'xenopixel': {
      const used = customizedKnobs(config);
      const knobs = getDeliverability(config, 'xenopixel').knobs.filter((k) => used.has(k.knob));
      const lost = knobs.filter((k) => k.capability === 'dropped-silently').map((k) => humanizeKnob(k.knob));
      const close = knobs.filter((k) => k.capability === 'partial').map((k) => humanizeKnob(k.knob));
      const points = [
        ...(lost.length > 0 ? [`Xenopixel can’t do: ${lost.join(', ')}.`] : []),
        ...(close.length > 0 ? [`Your saber shows the closest it has for the ${list(close)}.`] : []),
      ];
      return points.length > 0 ? { verdict: 'partly', headline: 'Fits your saber in part', points, notes } : { verdict: 'fits', headline: 'Fits your saber', points, notes };
    }
  }

  const software = softwareTroubles(question);
  if (way === 'sd-card') {
    const lost = leftBehind(config);
    if (lost.length === 0) return { verdict: 'fits', headline: 'Fits your saber', points: [], notes };
    const all = software.no.length + software.partly.length === 0
      ? 'New software on the saber carries all of it.'
      : `New software on the saber carries more, but: ${[...software.no, ...software.partly].join(' ')}`;
    return { verdict: 'partly', headline: 'Fits your saber in part', points: [`From the SD card your saber can’t do: ${lost.join(', ')}. ${all}`], notes };
  }
  if (way === 'paste-config') {
    const shop = 'Each shop wires its sabers differently, so we need the config.h your saber came with before this can go on it. Paste it in Advanced, under Put it on my saber.';
    return { verdict: 'partly', headline: 'Needs your shop’s config.h', points: [...software.no, shop, ...software.partly], notes };
  }
  if (software.no.length > 0) return { verdict: 'no', headline: 'Does not fit your saber yet', points: [...software.no, ...software.partly], notes };
  if (software.partly.length > 0) return { verdict: 'partly', headline: 'Fits your saber in part', points: software.partly, notes };
  const part = litPartOf(config) < 1 ? ['It lights part of the blade, as you set it.'] : [];
  return { verdict: 'fits', headline: 'Fits your saber', points: [], notes: [...notes, ...part] };
}
