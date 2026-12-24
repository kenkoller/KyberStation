'use client';

import { useCallback, type MouseEvent } from 'react';
import { useUIStore } from '@/stores/uiStore';
import { playUISound } from '@/lib/uiSounds';

const TIME_SCALE_LABELS: Record<number, string> = {
  1: '1×',
  0.5: '½×',
  0.25: '¼×',
};

interface PauseButtonProps {
  /** The speed next to it. Leave out where another control for it is in sight. */
  speed?: boolean;
}

export function PauseButton({ speed = true }: PauseButtonProps) {
  const isPaused = useUIStore((s) => s.isPaused);
  const pauseScope = useUIStore((s) => s.pauseScope);
  const timeScale = useUIStore((s) => s.timeScale);
  const togglePause = useUIStore((s) => s.togglePause);
  const cycleTimeScale = useUIStore((s) => s.cycleTimeScale);

  const handleToggle = useCallback(
    (e: MouseEvent<HTMLButtonElement>) => {
      const scope: 'full' | 'partial' = e.shiftKey ? 'partial' : 'full';
      playUISound(isPaused ? 'toggle-off' : 'toggle-on');
      togglePause(scope);
    },
    [isPaused, togglePause],
  );

  const handleSpeedClick = useCallback(
    (e: MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      cycleTimeScale();
    },
    [cycleTimeScale],
  );

  const activeLabel = isPaused
    ? pauseScope === 'partial'
      ? 'Paused (blade live)'
      : 'Paused'
    : 'Pause';
  const titleText = isPaused
    ? 'Go on'
    : 'Freeze the picture. With Shift, everything stops except the blade.';

  const speedLabel = TIME_SCALE_LABELS[timeScale] ?? `${timeScale}×`;
  const isSlowed = timeScale < 1;

  return (
    <span className="inline-flex items-center gap-0.5">
      <button
        onClick={handleToggle}
        aria-label={isPaused ? 'Resume animations' : 'Pause all animations'}
        aria-pressed={isPaused}
        title={titleText}
        className={[
          `px-2 py-1 ${speed ? 'rounded-l' : 'rounded'} text-ui-xs font-medium border transition-colors`,
          'touch-target',
          isPaused
            ? pauseScope === 'partial'
              ? 'border-accent-border/60 text-accent bg-accent-dim/25'
              : 'border-accent-border/60 text-accent bg-accent-dim/40'
            : 'border-border-subtle text-text-muted hover:text-text-secondary hover:border-border-light',
        ].join(' ')}
      >
        <span aria-hidden="true" className="sm:mr-1">
          {isPaused ? '▶' : '⏸'}
        </span>
        {/* Icon only on phones: the label pushed the header past 375px. */}
        <span className="hidden sm:inline">{activeLabel}</span>
      </button>
      {/* No room in the phone header; Settings > Behavior has speed too. */}
      {speed && <span className="hidden sm:inline-flex">
        <button
          onClick={handleSpeedClick}
          aria-label={`Playback speed: ${speedLabel}. Click to cycle.`}
          title="Slow motion: 1×, ½×, ¼×. Only the preview slows down."
          className={[
            'px-1.5 py-1 rounded-r text-ui-xs font-mono font-medium border border-l-0 transition-colors',
            'touch-target',
            isSlowed
              ? 'border-accent-border/60 text-accent bg-accent-dim/30'
              : 'border-border-subtle text-text-muted hover:text-text-secondary hover:border-border-light',
          ].join(' ')}
        >
          {speedLabel}
        </button>
      </span>}
    </span>
  );
}
