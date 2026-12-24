'use client';
import type { BladeConfig } from '@kyberstation/engine';
import { addToQueueWithToast, sameDesign } from '@/lib/addToQueue';
import { useBladeStore } from '@/stores/bladeStore';

/**
 * Exports hold the presets on the list. Says so when the blade on screen isn't
 * one of them, or was changed after it was put there.
 */
export function OpenDesignNote({ list }: { list: ReadonlyArray<{ presetName: string; config: BladeConfig }> }) {
  const config = useBladeStore((s) => s.config);
  if (list.some((d) => sameDesign(d.config, config))) return null;
  const name = config.name ?? 'This blade';
  const older = list.some((d) => d.presetName === config.name);
  return (
    <div role="note" className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-ui-sm text-text-primary">
      <span>
        <span aria-hidden="true">⚠</span>{' '}
        {older
          ? `You changed ${name} after it went on the list. The list has the older one.`
          : `The open design, ${name}, is not on the list, so it won't be on the saber.`}
      </span>
      <button
        type="button"
        onClick={() => addToQueueWithToast(config)}
        className="touch-target rounded border border-accent-border px-2.5 py-1 text-ui-sm text-accent hover:bg-accent-dim"
      >
        Add it to the list
      </button>
    </div>
  );
}
