'use client';
import { memo, useState } from 'react';
import { HiltRenderer } from '@/components/hilt/HiltRenderer';
import { resolveHilt, useHiltChoices } from '@/lib/hilts/choices';
import { Button } from '../composition/parts';
import { PictureList } from './PictureList';

/** Every hilt there is, or one kind of them. Picking one puts it on the saber in the preview. */
export const HiltShelf = memo(function HiltShelf({ chosen, onPick }: { chosen: string; onPick: (id: string) => void }) {
  const groups = useHiltChoices();
  const [only, setOnly] = useState<string | null>(null);
  // The last hilt of the user's own can go while only those show.
  const shown = groups.filter((g) => g.label === only);
  return (
    <div className="space-y-4">
      <div role="group" aria-label="Which hilts to show" className="flex flex-wrap gap-1.5">
        <Button help="hilt-kinds" pressed={shown.length === 0} onClick={() => setOnly(null)}>All</Button>
        {groups.map(({ label }) => (
          <Button key={label} help="hilt-kinds" pressed={only === label} onClick={() => setOnly(label)}>{label}</Button>
        ))}
      </div>
      <div className="space-y-4" data-help="hilt-pick">
        {(shown.length > 0 ? shown : groups).map((group) => (
          <section key={group.label} className="space-y-1.5">
            <h4 className="text-ui-sm text-text-secondary">{group.label}</h4>
            <PictureList wide name={group.label} items={group.hilts} chosen={chosen} onPick={onPick}
              picture={({ id }) => <HiltRenderer assembly={resolveHilt(id)} orientation="horizontal" longAxisSize={150} ariaLabel="" className="h-auto max-w-full" />} />
          </section>
        ))}
      </div>
    </div>
  );
});
