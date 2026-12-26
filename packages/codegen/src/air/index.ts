// ─── Words and pictures in the air ───────────────────────────────────
//
// Swing the blade in the dark in front of a camera with a long exposure, and
// the photo shows a word or a picture. Each angle of the swing has a column of
// dots, and the blade shows the one for where it is.
//
// `config.air` says what to write and how. This file turns that into dots and
// into a style; `saberCode.ts` has what the saber runs for it.

import type { BladeConfig, RGB } from '../ASTBuilder.js';
import { int, part, t } from '../motionStyles.js';
import type { StyleNode } from '../types.js';
import { drawText, inCapitals, missingLetters, textWidth, type LetterLook } from './letters.js';
import { airColumns, HANDS_TO_BLADE, MAX_COLORS, MAX_COLUMNS, MAX_ROWS, packPicture, pictureFromPixels, pictureNumbers, readPicture, type AirPicture } from './picture.js';

export type AirFill = 'color' | 'two' | 'rainbow' | 'style';
export type AirLetters = LetterLook | 'aurebesh';
export type AirStart = 'blast' | 'swing';

/** Part of a design, so it also comes from links and files: read it with `readAir`. */
export interface AirDesign {
  show: 'words' | 'picture';
  text?: string;
  letters?: AirLetters;
  /** The text as a browser drew it, for letters we have no strokes for. */
  drawn?: AirPicture;
  /** How wide that text is, in heights of its letters. */
  drawnWidth?: number;
  picture?: AirPicture;
  /** How wide that picture is when it isn't stretched, in degrees. */
  pictureDegrees?: number;
  /** How much of the swing it takes, in degrees. Left out, as much as looks natural. */
  degrees?: number;
  /** The part of the blade that writes, in percent from the hilt. */
  from?: number;
  to?: number;
  /** Start on the other side. */
  mirror?: boolean;
  /** What a swing needs before it paints: a press of the blast button (when left out), or nothing. */
  starts?: AirStart;
  /** What lights up words and one-color pictures. */
  fill?: AirFill;
  /** The blade style that lights them up, for 'style'. */
  fillStyle?: string;
}

export const AIR_STYLE = 'inTheAir';
/** The style this one replaced. Its designs open with their picture. */
export const OLD_AIR_STYLE = 'imageScroll';
export const isAirStyle = (style: unknown): boolean => style === AIR_STYLE || style === OLD_AIR_STYLE;

export const DEFAULT_AIR_TEXT = 'HELLO THERE';
export const MAX_AIR_TEXT = 24;
export const AIR_DEGREES = { min: 20, max: 160, mostByItself: 130 } as const;
/** The least of the blade that can write, in percent. */
export const AIR_SMALLEST = 15;
const WORDS = { from: 40, to: 98 };
/** Where pictures start by themselves. They end where words do. */
export const PICTURE_PART = { from: 25, to: WORDS.to };
/** A long text starts higher up by itself, so that its letters aren't squeezed to less than this. */
const NARROWEST = 0.6;
const HIGHEST_START = 62;

const num = (value: unknown, whenUnset: number, min: number, max: number): number =>
  Math.round(typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : whenUnset);

/** Letters taller than wide need this much of a swing for each time their height they are wide. */
function degreesPerHeight(from: number, to: number): number {
  const height = (to - from) / 100;
  return ((height / (HANDS_TO_BLADE + (from + to) / 200)) * 180) / Math.PI;
}

/** Where on the blade a text of this width starts, up to `to`. */
function startOf(heights: number, to: number): number {
  let from = WORDS.from;
  while (from < HIGHEST_START && heights * degreesPerHeight(from, to) * NARROWEST > AIR_DEGREES.mostByItself) from += 2;
  return from;
}

/** Everything about it, with what was left out filled in. */
export interface ReadyAir {
  picture: AirPicture | null;
  /** What it says, or '' for a picture. */
  text: string;
  degrees: number;
  /** The width at which it isn't stretched or squeezed. */
  naturalDegrees: number;
  from: number;
  to: number;
  mirror: boolean;
  starts: AirStart;
  fill: AirFill;
  fillStyle?: string;
}

const LOOKS: readonly AirLetters[] = ['bold', 'thin', 'aurebesh'];
const FILLS: readonly AirFill[] = ['color', 'two', 'rainbow', 'style'];

/** A text as a design may hold it. */
export const tidyText = (value: unknown): string =>
  Array.from(typeof value === 'string' ? value.replace(/\s+/g, ' ') : '').slice(0, MAX_AIR_TEXT).join('');

/** Whether the browser has to draw this text, because we have no strokes for it. */
export const needsDrawing = (text: string, letters: AirLetters = 'bold'): boolean =>
  letters === 'aurebesh' || missingLetters(text).length > 0;

function readDesign(value: unknown): AirDesign {
  const raw = (typeof value === 'object' && value !== null ? value : { show: 'words' }) as Record<string, unknown>;
  const read = readPicture(raw.picture);
  // Until a picture is chosen, the words stay.
  const show = raw.show === 'picture' && read ? 'picture' : 'words';
  return {
    show,
    text: raw.text === undefined ? DEFAULT_AIR_TEXT : tidyText(raw.text),
    letters: LOOKS.find((l) => l === raw.letters) ?? 'bold',
    drawn: readPicture(raw.drawn) ?? undefined,
    drawnWidth: typeof raw.drawnWidth === 'number' && raw.drawnWidth > 0 ? raw.drawnWidth : undefined,
    picture: read ?? undefined,
    pictureDegrees: typeof raw.pictureDegrees === 'number' && raw.pictureDegrees >= 1 ? raw.pictureDegrees : undefined,
    degrees: typeof raw.degrees === 'number' ? raw.degrees : undefined,
    from: typeof raw.from === 'number' ? raw.from : undefined,
    to: typeof raw.to === 'number' ? raw.to : undefined,
    mirror: raw.mirror === true,
    starts: raw.starts === 'swing' ? 'swing' : 'blast',
    fill: FILLS.find((f) => f === raw.fill) ?? 'color',
    fillStyle: typeof raw.fillStyle === 'string' ? raw.fillStyle : undefined,
  };
}

/** Drawing letters takes a moment, and a design is asked for its code many times. */
const drawnTexts = new Map<string, AirPicture>();

function wordsPicture(text: string, letters: LetterLook, columns: number, stretch: number): AirPicture {
  const key = `${letters} ${columns} ${stretch.toFixed(3)} ${inCapitals(text)}`;
  let picture = drawnTexts.get(key);
  if (!picture) {
    if (drawnTexts.size >= 200) drawnTexts.clear();
    picture = packPicture(drawText(text, letters, columns, MAX_ROWS, stretch), columns, MAX_ROWS);
    drawnTexts.set(key, picture);
  }
  return picture;
}

/** Fills in what a design leaves out and draws its words. */
export function readyAir(value: unknown): ReadyAir {
  const air = readDesign(value);
  const look: LetterLook = air.letters === 'thin' ? 'thin' : 'bold';
  const text = inCapitals(air.text ?? '');
  const drawn = needsDrawing(text, air.letters) ? air.drawn : undefined;
  const heights =
    air.show === 'picture' && air.picture ? air.picture.columns / air.picture.rows
    : drawn ? air.drawnWidth ?? drawn.columns / drawn.rows
    : textWidth(text, look);
  const start = air.show === 'picture' ? PICTURE_PART.from : startOf(heights, num(air.to, WORDS.to, AIR_SMALLEST, 100));
  const low = num(air.from, start, 0, 100 - AIR_SMALLEST);
  const to = num(air.to, WORDS.to, low + AIR_SMALLEST, 100);
  const perHeight = degreesPerHeight(low, to);
  const natural = Math.max(1, Math.round((air.show === 'picture' && air.pictureDegrees) || heights * perHeight));
  const degrees = num(air.degrees, Math.max(AIR_DEGREES.min, Math.min(AIR_DEGREES.mostByItself, natural)), AIR_DEGREES.min, AIR_DEGREES.max);
  const rest = { degrees, naturalDegrees: natural, from: low, to, mirror: air.mirror === true, starts: air.starts!, fill: air.fill!, fillStyle: air.fillStyle };

  if (air.show === 'picture' && air.picture) return { ...rest, picture: air.picture, text: '' };
  if (!text) return { ...rest, picture: null, text: '', degrees: 60, naturalDegrees: 60 };
  if (drawn) return { ...rest, picture: drawn, text: tidyText(air.text).trim() };
  return { ...rest, text, picture: wordsPicture(text, look, airColumns(degrees), degrees / natural) };
}

/** What an old picture design holds: rows from hilt to tip, three numbers a dot. */
function oldPicture(config: BladeConfig): AirPicture | null {
  const { imageData: data, imageWidth: width, imageHeight: height } = config;
  if (typeof data !== 'object' || data === null) return null;
  if (typeof width !== 'number' || typeof height !== 'number' || !(width >= 1) || !(height >= 1)) return null;
  const pixels = { data: data as ArrayLike<number>, width: Math.floor(width), height: Math.floor(height) };
  return pictureFromPixels(pixels, Math.min(MAX_COLUMNS, pixels.width), Math.min(48, pixels.height), MAX_COLORS);
}

/** What a design writes in the air, whichever of the two styles it was made with. */
export function airOf(config: BladeConfig): unknown {
  if (config.style !== OLD_AIR_STYLE) return config.air;
  const picture = oldPicture(config);
  return picture
    ? { show: 'picture', picture, mirror: config.scrollDirection === 'right-to-left', ...DEFAULT_OLD } satisfies AirDesign
    : config.air;
}
/** The old style used the whole blade. */
const DEFAULT_OLD = { from: 0, to: 100 };

/**
 * Whether the whole blade waits in the dark for a press of the blast button.
 * Then nothing else may light it up: a flash would be in the photo.
 */
export const waitsInTheDark = (config: BladeConfig): boolean => isAirStyle(config.style) && readDesign(airOf(config)).starts === 'blast';

/** An old picture design in today's form. Other designs come back as they are. */
export function updateAir<T extends BladeConfig>(config: T): T {
  if (config.style !== OLD_AIR_STYLE) return config;
  const next = { ...config, style: AIR_STYLE, air: airOf(config) };
  for (const key of ['imageData', 'imageWidth', 'imageHeight', 'scrollSpeed', 'scrollDirection', 'scrollRepeatMode'] as const) {
    delete next[key];
  }
  return next;
}

export interface AirColors {
  first: StyleNode | RGB;
  second: StyleNode | RGB;
  /** The look of a blade style, for the fill 'style'. */
  style: (id: string) => StyleNode;
}

/** The picture or the words, see-through around them. Null when there is nothing to show. */
export function airLayer(value: unknown, colors: AirColors): StyleNode | null {
  const { picture, degrees, from, to, mirror, starts, fill, fillStyle } = readyAir(value);
  if (!picture) return null;
  const dots = t('AirPicture', picture.columns, picture.rows, picture.colors.length, ...pictureNumbers(picture));
  const where = [dots, degrees, from, to, mirror ? 1 : 0, starts === 'blast' ? 1 : 0] as const;
  if (picture.colors.length > 0) return t('InTheAirL', ...where);
  const across = t('AcrossTheAirF', degrees, mirror ? 1 : 0);
  const light =
    fill === 'two' ? t('Mix', across, colors.first, colors.second)
    // Not all the way around, or it would end in the red it began with.
    : fill === 'rainbow' ? t('RotateColorsX', t('Scale', across, int(0), part(0.85)), { r: 255, g: 0, b: 0 })
    : fill === 'style' && fillStyle && !isAirStyle(fillStyle) ? colors.style(fillStyle)
    : colors.first;
  return t('AlphaL', light, t('InTheAirF', ...where));
}

/** The blade style: dark, except for what it writes. */
export const airStyle = (value: unknown, colors: AirColors): StyleNode => {
  const layer = airLayer(value, colors);
  return layer ? t('Layers', 'Black', layer) : t('Black');
};

/** How many bytes of the saber's memory the dots and colors take. */
export const airBytes = (value: unknown): number => {
  const { picture } = readyAir(value);
  return picture ? pictureNumbers(picture).length * 4 : 0;
};

export { AIR_TEMPLATES } from './saberCode.js';
export { airBlock, usesAir, withoutAirBlock } from './block.js';
export { inCapitals, missingLetters } from './letters.js';
export { airColumns, bentPicture, HANDS_TO_BLADE, MAX_COLORS, MAX_COLUMNS, MAX_ROWS, packPicture, pictureFromPixels, pictureNumbers, readPicture, unpackPicture } from './picture.js';
export type { AirPicture, Pixels } from './picture.js';
