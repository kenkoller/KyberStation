'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useBladeEngine } from '@/hooks/useBladeEngine';
import type { useAudioEngine } from '@/hooks/useAudioEngine';
import { useBladeStore } from '@/stores/bladeStore';

type Audio = ReturnType<typeof useAudioEngine>;

/**
 * A blade engine with its sounds, lit shortly after it mounts. The returned
 * functions never change, so they can go to memoized components.
 */
export function useBladeControls(audio: Audio) {
  const { engineRef, toggle: toggleBlade, triggerEffect, releaseEffect } = useBladeEngine();
  const audioRef = useRef(audio);
  audioRef.current = audio;

  const toggle = useCallback(() => {
    const wasOn = useBladeStore.getState().isOn;
    toggleBlade();
    if (wasOn) audioRef.current.playRetraction();
    else audioRef.current.playIgnition();
  }, [toggleBlade]);

  const trigger = useCallback(
    (type: string, params?: { strength?: number }) => {
      triggerEffect(type, params);
      audioRef.current.playEffect(type);
    },
    [triggerEffect],
  );

  const release = useCallback(
    (type: string) => {
      releaseEffect(type);
      audioRef.current.releaseEffect(type);
    },
    [releaseEffect],
  );

  // The engine is new, so its blade is off whatever the store says.
  useEffect(() => {
    useBladeStore.getState().setIsOn(false);
    const timer = setTimeout(() => {
      if (!useBladeStore.getState().isOn) toggle();
    }, 500);
    return () => clearTimeout(timer);
  }, [toggle]);

  return { engineRef, toggle, trigger, release };
}
