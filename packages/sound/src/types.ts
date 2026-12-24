export type SoundCategory =
  | 'hum'
  | 'swing'
  | 'clash'
  | 'blast'
  | 'lockup'
  | 'drag'
  | 'melt'
  | 'in'
  | 'out'
  | 'force'
  | 'stab'
  | 'quote'
  | 'boot'
  | 'font'
  | 'track'
  | 'ccbegin'
  | 'ccend'
  | 'swingl'
  | 'swingh'
  | 'bgndrag'
  | 'enddrag'
  | 'bgnlock'
  | 'endlock'
  | 'bgnlb'
  | 'endlb'
  | 'bgnmelt'
  | 'endmelt'
  | 'lb'
  | 'lowbatt'
  | 'color'
  | 'ccchange'
  | 'preon'
  | 'pstoff'
  /** ProffieOS has no use for it, or KyberStation doesn't sort it. */
  | 'other';

export type FontFormat = 'proffie' | 'cfx' | 'plecter' | 'generic';

export interface SoundFile {
  name: string;
  category: SoundCategory;
  index?: number; // e.g., swing01 -> 1
  path: string;
}

export interface SmoothSwingPair {
  index: number;
  low: SoundFile;
  high: SoundFile;
}

export interface FontManifest {
  format: FontFormat;
  files: SoundFile[];
  smoothSwingPairs: SmoothSwingPair[];
  categories: Record<SoundCategory, number>; // count per category
  warnings: string[];
}
