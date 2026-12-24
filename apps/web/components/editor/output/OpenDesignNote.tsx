'use client';
import { AddToQueueButton } from '@/components/editor/AddToQueueButton';
import type { NamedDesign } from '@/lib/saberPaths';
import { useWholeDesign } from '@/lib/blades';
import { onList } from '@/lib/saberList';

/**
 * Exports hold the presets on the list. Says so when the blade on screen isn't
 * one of them, or was changed after it was put there.
 */
export function OpenDesignNote({ list }: { list: readonly NamedDesign[] }) {
  const config = useWholeDesign();
  const here = onList(list, config);
  if (here?.same) return null;
  const name = config.name ?? 'This blade';
  return (
    <div role="note" className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-ui-sm text-text-primary">
      <span>
        <span aria-hidden="true">⚠</span>{' '}
        {here
          ? `You changed ${name} after it went on the list. The list has the older one.`
          : `The open design, ${name}, is not on the list, so it won't be on the saber.`}
      </span>
      <AddToQueueButton />
    </div>
  );
}
