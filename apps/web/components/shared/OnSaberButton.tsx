'use client';

import type { BladeConfig } from '@kyberstation/engine';
import { addToQueueWithToast, sayAboutList } from '@/lib/addToQueue';
import { onThisSaber } from '@/lib/onThisSaber';
import { takeOff, useSaberList } from '@/lib/saberList';
import type { CardPresetEntry } from '@/stores/saberProfileStore';

const idOf = (s: CardPresetEntry['source']) => (s.type === 'builtin' ? s.presetId : s.type === 'custom' ? s.userPresetId : null);

/** Puts a blade on the list for the saber without opening it, and takes it off again. */
export function OnSaberButton({ name, config, source = { type: 'inline' }, className = '' }: {
  name: string;
  config: BladeConfig;
  /** Where the blade comes from. Without it, its name tells which one it is. */
  source?: CardPresetEntry['source'];
  className?: string;
}) {
  const { entries } = useSaberList();
  const on = entries.find((e) => e.source.type === source.type && (source.type === 'inline' ? e.presetName === name : idOf(e.source) === idOf(source)));
  const press = () => {
    if (on) {
      takeOff(new Set([on.id]));
      sayAboutList(`Took "${on.presetName}" off your saber's list`);
    } else addToQueueWithToast(onThisSaber({ ...config, name }), source);
  };
  return (
    <button
      type="button"
      data-help="on-saber"
      onClick={press}
      aria-pressed={on !== undefined}
      aria-label={`${name} on my saber`}
      title={on ? 'On the list for your saber. Press to take it off' : 'Add to the list for your saber'}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full bg-bg-deep/70 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
        on ? 'text-accent' : 'text-text-secondary hover:text-text-primary'
      } ${className}`}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {on ? <path d="M5 12.5 10 17.5 19 7" /> : <path d="M12 5v14M5 12h14" />}
      </svg>
    </button>
  );
}
