'use client';
import { memo } from 'react';
import { HiltRenderer } from '@/components/hilt/HiltRenderer';
import { resolveHilt, useHiltChoices } from '@/lib/hilts/choices';
import { PictureList } from './PictureList';

/** Every hilt there is. Picking one puts it on the saber in the preview. */
export const HiltShelf = memo(function HiltShelf({ chosen, onPick }: { chosen: string; onPick: (id: string) => void }) {
  return (
    <div className="space-y-4" data-help="hilt-pick">
      {useHiltChoices().map((group) => (
        <section key={group.label} className="space-y-1.5">
          <h4 className="text-ui-sm text-text-secondary">{group.label}</h4>
          <PictureList wide name={group.label} items={group.hilts} chosen={chosen} onPick={onPick}
            picture={({ id }) => <HiltRenderer assembly={resolveHilt(id)} orientation="horizontal" longAxisSize={134} ariaLabel="" className="h-auto max-w-full" />} />
        </section>
      ))}
    </div>
  );
});
