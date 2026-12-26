'use client';

import { useDeferredValue, useMemo } from 'react';
import { addToQueueWithToast, sayAboutList } from '@/lib/addToQueue';
import { useWholeDesign } from '@/lib/blades';
import { onList, takeOff, updatePreset, useSaberList } from '@/lib/saberList';

const BASE = 'inline-flex min-h-7 items-center gap-1 rounded-interactive border px-2.5 text-ui-xs transition-colors';

/** Puts the open design on the saber's list, replaces the older one there, or takes it off again. */
export function AddToQueueButton({ className = BASE }: { className?: string }) {
  const design = useWholeDesign();
  const shown = useDeferredValue(design);
  const { entries } = useSaberList();
  const here = useMemo(() => onList(entries, shown), [entries, shown]);

  const press = () => {
    // Asked again, because the button may be a moment behind.
    const now = onList(entries, design);
    if (!now) addToQueueWithToast(design);
    else if (now.same) {
      takeOff(new Set([now.entry.id]));
      sayAboutList(`Took "${now.entry.presetName}" off your saber's list`);
    } else {
      updatePreset(now.entry.id, design);
      sayAboutList(`Your saber's list has the new "${now.entry.presetName}"`);
    }
  };

  const [sign, text, title] = !here
    ? ['+', 'Add to saber', 'Put this design on the list of presets for your saber. The whole list goes on it together.']
    : here.same
      ? ['✓', 'On your saber', `"${here.entry.presetName}" is on the list for your saber. Press to take it off.`]
      : ['↻', 'Update on saber', `You changed this design after it went on the list. Press to replace the older "${here.entry.presetName}" there.`];
  return (
    <button
      type="button"
      data-help="add-to-saber"
      onClick={press}
      aria-pressed={here?.same ?? false}
      title={title}
      className={`${className} ${here?.same ? 'border-border-light text-text-primary hover:border-accent' : 'border-accent-border bg-accent-dim text-accent hover:border-accent'}`}
    >
      <span aria-hidden="true">{sign}</span>
      <span>{text}</span>
    </button>
  );
}
