import type { BladeConfig } from '@kyberstation/engine';

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface CardSnapshotOptions {
  config: BladeConfig;
  /** What the blade is called. Without it, the design's own name. */
  presetName?: string;
  /** A QR code that opens the design, no larger than the layout's `codeSize`. */
  code?: HTMLCanvasElement;
  layout?: CardLayout;
  theme?: CardTheme;
  /** Size of the picture, where it should differ from the layout's. */
  width?: number;
  height?: number;
}

/** Where everything goes, in pixels of the card at its own size. */
export interface CardLayout {
  id: string;
  width: number;
  height: number;
  /** The left edge of all words, and the line the app's name stands on. */
  left: number;
  top: number;
  /** The room for the saber, side blades included. */
  heroY: number;
  heroH: number;
  /** The saber lies between these: left and right, or top and bottom when it stands. */
  saberFrom: number;
  saberTo: number;
  /** The blade's name: the line it stands on, and its size. The rest follows from it. */
  nameY: number;
  nameSize: number;
  /** The most room for the QR code, bottom right. */
  codeSize: number;
  /** Lying when left out. A standing saber has its tip at the top. */
  saberOrientation?: 'horizontal' | 'vertical';
}

export interface CardTheme {
  id: string;
  /** How much of the blade's color is behind it, 0 to 1. */
  backdropBladeWash: number;
  backdropMid: string;
  backdropOuter: string;
  backdropEdge: string;
  /** How the blade's light lands on the card. */
  bladeComposite: GlobalCompositeOperation;
  /** The blade's name, its settings, and whose card it is. */
  name: string;
  text: string;
  quiet: string;
}

/** What every part of the card is drawn from. */
export interface CardContext {
  ctx: Ctx;
  options: CardSnapshotOptions;
  layout: CardLayout;
  theme: CardTheme;
}
