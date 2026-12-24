'use client';

import { useEffect } from 'react';
import { useAudioFontStore } from '@/stores/audioFontStore';
import { useAudioMuteStore } from '@/stores/audioMuteStore';
import {
  loadFont,
  playEffect,
  playIgnition,
  playRetraction,
  releaseEffect,
  restoreLastFont,
  toggleMute,
  updateSwing,
} from '@/lib/audioEngineSingleton';

/** The app's audio engine, for components. It opens the last font again on the first use. */
export function useAudioEngine() {
  const muted = useAudioMuteStore((s) => s.muted);
  const fontName = useAudioFontStore((s) => s.fontName);

  useEffect(() => {
    void restoreLastFont();
  }, []);

  return { playIgnition, playRetraction, playEffect, releaseEffect, loadFont, updateSwing, muted, toggleMute, fontName };
}
