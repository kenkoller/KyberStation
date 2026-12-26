'use client';

import { usePreviewSaberStore } from '@/stores/previewSaberStore';
import {
  BLADES_WITH_LEDS, BLADES_WITHOUT_LEDS, CATALOGUE_READ, catalogueBlade, chooseBlade, COUNT_LEDS_URL, LONGEST_BLADE, nearestLength, SHORTEST_BLADE,
  type BladeChoice, type CatalogueBlade, type SaberBlade,
} from '@/lib/bladeCatalogue';
import { BLADE_LENGTHS, bladeLedNote, inferBladeInches } from '@/lib/bladeLengths';
import { MAX_BLADE_LEDS } from '@/lib/bladeLeds';
import { Choices, link, NumberField, PickOne } from './parts';

const OTHER = '';

function About({ model, known }: { model: CatalogueBlade; known: boolean }) {
  const page = <a href={model.source} target="_blank" rel="noreferrer" className={link}>The page for it</a>;
  return (
    <p className="text-ui-xs text-text-muted" data-testid="hw-blade-source">
      {!known && (
        <>
          We found no number of LEDs for this blade. Ask the shop, or{' '}
          <a href={COUNT_LEDS_URL} target="_blank" rel="noreferrer" className={link}>count them with your saber</a>, and type it below.{' '}
        </>
      )}
      {page}, {model.opened ? `read ${CATALOGUE_READ}` : `found through a search on ${CATALOGUE_READ}, so check it there`}.
      {model.widths.length === 0 && ' It doesn’t say how wide the blade is.'}
    </p>
  );
}

/**
 * The blade someone owns: one that shops sell, or their own numbers. The LEDs
 * always stay theirs to type, because makers change their strips.
 */
export function BladePicker({ blade, leds, usual, onPick }: {
  blade: SaberBlade | undefined;
  /** LEDs of one strip in the main blade. */
  leds: number;
  /** LEDs the maker of this saber counts with, if we know. They are what a blade of that length has here. */
  usual?: number;
  onPick: (choice: BladeChoice) => void;
}) {
  const width = usePreviewSaberStore((s) => s.width);
  const model = catalogueBlade(blade?.model);
  const inches = blade?.inches ?? inferBladeInches(leds);
  const now = { strips: blade?.strips, width };
  const makersInches = usual === undefined ? undefined : inferBladeInches(usual);
  const ledsAt = (b: { inches: number; ledCount: number }) => (usual !== undefined && b.inches === makersInches ? usual : b.ledCount);
  const lengths = model
    ? model.lengths.map((l) => ({ id: l.inches, label: `${l.inches}"`, about: l.leds ? `${l.leds} LEDs` : undefined }))
    : BLADE_LENGTHS.map((b) => ({ id: b.inches, label: b.label, about: b.inches === makersInches ? `${usual} LEDs on your saber` : `usually ${b.ledCount} LEDs` }));

  const pickModel = (id: string) => {
    const next = catalogueBlade(id);
    onPick(next ? chooseBlade(next, nearestLength(next, inches), now) : { blade: { ...blade, model: undefined, inches }, look: { shape: 'round' } });
  };
  const pickLength = (length: number) => {
    const known = model?.lengths.find((l) => l.inches === length);
    if (model && known) onPick(chooseBlade(model, known, now));
    else {
      const usually = BLADE_LENGTHS.find((b) => b.inches === length);
      onPick({ blade: { ...blade, inches: length }, leds: usually && ledsAt(usually) });
    }
  };
  const names = (blades: readonly CatalogueBlade[]) => blades.map((b) => <option key={b.id} value={b.id}>{b.name}</option>);
  const published = model?.lengths.find((l) => l.inches === inches)?.leds;

  return (
    <div className="space-y-3">
      <PickOne label="Which blade" help="Pick the blade you bought and the length, the LEDs, the width and the tip follow. Not in the list? Take “Another blade” and type its numbers."
        value={model?.id ?? OTHER} onPick={pickModel}>
        <option value={OTHER}>Another blade, or not sure</option>
        <optgroup label="Number of LEDs known">{names(BLADES_WITH_LEDS)}</optgroup>
        <optgroup label="You type the number of LEDs">{names(BLADES_WITHOUT_LEDS)}</optgroup>
      </PickOne>
      {model && <About model={model} known={published !== undefined} />}
      <Choices label="Blade length" help="blade-length" options={lengths} value={inches} onPick={pickLength} />
      <div className="grid grid-cols-2 gap-3">
        {!model && (
          <NumberField label="Length in inches" value={inches} min={SHORTEST_BLADE} max={LONGEST_BLADE} step={0.125}
            onChange={(n) => onPick({ blade: { ...blade, inches: n } })} testId="hw-inches" />
        )}
        <NumberField label="LEDs" help="LEDs of one strip, from the hilt to the tip. If the maker of your saber names a number, use that one." value={leds} min={1} max={MAX_BLADE_LEDS}
          onChange={(n) => onPick({ blade: { ...blade, inches }, leds: n })} testId="hw-led-override"
          note={published !== undefined && published !== leds ? `The shop says ${published}.` : undefined} />
      </div>
      {!model && <p className="text-ui-xs text-text-muted" data-testid="hw-led-note">{bladeLedNote(inferBladeInches(leds))}</p>}
    </div>
  );
}
