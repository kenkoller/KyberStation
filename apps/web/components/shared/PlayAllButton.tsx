'use client';

import type { RefObject } from 'react';
import type { BladeEngine } from '@kyberstation/engine';
import { usePlayAll } from '@/hooks/usePlayAll';
import type { BladeControls } from '@/lib/playAll';

interface PlayAllButtonProps extends BladeControls {
  engineRef: RefObject<BladeEngine | null>;
  className?: string;
  /** On the phone's bar: a picture with the word under it. */
  short?: boolean;
}

/** One press for the whole show: on, every move and effect the design has, and off. */
export function PlayAllButton({ engineRef, className, short, ...controls }: PlayAllButtonProps) {
  const { playing, press } = usePlayAll(engineRef, controls);
  const name = playing ? 'Stop' : 'Play all';
  return (
    <button
      type="button"
      data-help="play-all"
      aria-label={name}
      data-on={playing}
      title={playing ? 'Stop here' : 'Plays everything this blade does, one after another: on and off, swings, clash, lockup and the rest'}
      onClick={press}
      className={className}
    >
      {short ? (
        <>
          <span aria-hidden="true" className="text-ui-md leading-[18px]">{playing ? '■' : '▷▷'}</span>
          <span className="text-ui-xs leading-none">{playing ? 'Stop' : 'All'}</span>
        </>
      ) : name}
    </button>
  );
}
