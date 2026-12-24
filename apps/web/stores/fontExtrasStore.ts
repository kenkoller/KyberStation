'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { FontConfigFile, FontSettingId, FontSettings, SoundPart } from '@kyberstation/sound';
import { effectiveSettings, ownSettings, type FontExtras } from '@/lib/fontFolderFiles';
import type { ScreenImage } from '@/lib/screenImages';
import type { SoundPick } from '@/lib/soundPicks';

interface FontExtrasState {
  /** By lowercase folder name: the card's file system doesn't tell them apart either. */
  fonts: Record<string, FontExtras>;
  /** Remember the settings files a font came with. */
  setOwnFiles: (folder: string, own: Partial<Record<FontConfigFile, string>>) => void;
  tune: (folder: string, values: Partial<FontSettings>) => void;
  /** Back to what the font came with. */
  resetTuning: (folder: string) => void;
  setImage: (folder: string, image: ScreenImage, frames: string[]) => void;
  setFramesPerSecond: (folder: string, framesPerSecond: number) => void;
  /** Null: back to the font's own sound. */
  setSound: (folder: string, part: SoundPart, pick: SoundPick | null) => void;
}

export const useFontExtrasStore = create<FontExtrasState>()(
  persist(
    (set) => {
      const change = (folder: string, update: (font: FontExtras) => Partial<FontExtras>) =>
        set(({ fonts }) => {
          const key = folder.toLowerCase();
          const font = fonts[key] ?? { folder, tuned: {} };
          return { fonts: { ...fonts, [key]: { ...font, folder, ...update(font) } } };
        });
      return {
        fonts: {},
        setOwnFiles: (folder, own) => change(folder, () => ({ own })),
        tune: (folder, values) =>
          change(folder, (font) => {
            const own = ownSettings(font);
            const tuned = { ...font.tuned, ...values };
            // Set back to the font's own value: nothing to write.
            for (const id of Object.keys(tuned) as FontSettingId[]) if (tuned[id] === own[id]) delete tuned[id];
            return { tuned };
          }),
        resetTuning: (folder) => change(folder, () => ({ tuned: {} })),
        setImage: (folder, image, frames) =>
          change(folder, (font) => {
            const images = { ...font.images, [image]: frames };
            if (frames.length === 0) delete images[image];
            return { images };
          }),
        setFramesPerSecond: (folder, framesPerSecond) => change(folder, () => ({ framesPerSecond })),
        setSound: (folder, part, pick) =>
          change(folder, (font) => {
            const sounds = { ...font.sounds };
            if (pick) sounds[part] = pick;
            else delete sounds[part];
            return { sounds };
          }),
      };
    },
    { name: 'kyberstation-font-extras' },
  ),
);

export const fontExtrasOf = (folder: string | null): FontExtras | undefined =>
  folder ? useFontExtrasStore.getState().fonts[folder.toLowerCase()] : undefined;

/** What the saber will use for this font. */
export const settingsOf = (folder: string | null): FontSettings => effectiveSettings(fontExtrasOf(folder));
