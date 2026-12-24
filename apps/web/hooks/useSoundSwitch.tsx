'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { SoundFontDialog } from '@/components/shared/lazyParts';
import { toggleMute } from '@/lib/audioEngineSingleton';
import { useAudioFontStore } from '@/stores/audioFontStore';
import { useAudioMuteStore } from '@/stores/audioMuteStore';

export interface SoundSwitch {
  on: boolean;
  label: string;
  title: string;
  press: () => void;
  /** Put it somewhere on the page. */
  dialog: ReactNode;
}

/** Sound on or off. Without a sound font there is nothing to turn on, so it asks for one. */
export function useSoundSwitch(): SoundSwitch {
  const muted = useAudioMuteStore((s) => s.muted);
  const fontName = useAudioFontStore((s) => s.fontName);
  const [choosing, setChoosing] = useState(false);
  const on = !muted && fontName !== null;
  return useMemo(
    () => ({
      on,
      label: on ? 'Sound on' : 'Sound off',
      title:
        fontName === null
          ? 'Choose a sound font from your computer to hear it'
          : on
            ? `You hear ${fontName}. Press to turn it off`
            : `Hear ${fontName}`,
      press: () => (fontName === null ? setChoosing(true) : toggleMute()),
      dialog: choosing ? <SoundFontDialog onClose={() => setChoosing(false)} /> : null,
    }),
    [on, fontName, choosing],
  );
}
