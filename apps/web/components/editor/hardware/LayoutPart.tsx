'use client';

import {
  DATA_PINS, dataPinName, MOST_OTHER_LEDS, POWER_PINS, powerPinName, saberWires, setupProblems, wiringOf, WIRINGS,
  type BladeWire, type OtherWiring, type SaberLayout, type SaberShape,
} from '@kyberstation/hardware-profiles';
import { LONGEST_DELAY_MS } from '@kyberstation/codegen';
import type { OtherBlades } from '@kyberstation/engine';
import { changeSaber } from '@/lib/changeSaber';
import { setupOf, wiringProfile } from '@/lib/saberSetup';
import { useBladeStore } from '@/stores/bladeStore';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { ColorOrSame } from './ColorOrSame';
import { Choices, NumberField, Part, PickOne, Problem, Tick } from './parts';

const SHAPES: ReadonlyArray<{ id: SaberShape; label: string; about: string }> = [
  { id: 'single', label: 'One blade', about: 'Also a flat blade with strips side by side' },
  { id: 'staff', label: 'Staff', about: 'A blade at each end' },
  { id: 'crossguard', label: 'Crossguard', about: 'A main blade and two short ones' },
  { id: 'folded', label: 'Flat, one long strip', about: 'Up one edge and back down the other' },
];

const WIRING_NAMES: Readonly<Record<OtherWiring, { staff: string; crossguard: string }>> = {
  own: { staff: 'Its own data wire', crossguard: 'A data wire for each' },
  shared: { staff: '', crossguard: 'One data wire for both, so they show the same' },
  chained: { staff: '', crossguard: 'One data wire, one blade after the other' },
  before: { staff: '', crossguard: 'On the main blade’s wire, before the main blade' },
  copies: { staff: 'Soldered to the main blade’s wire (it repeats the main blade)', crossguard: 'Soldered to the main blade’s wire (they repeat the main blade)' },
};

/** Which data wire and which power pads a blade is on. */
export function Wire({ name, wire, onChange }: { name: string; wire: BladeWire; onChange: (wire: BladeWire) => void }) {
  return (
    <fieldset className="rounded-interactive border border-border-subtle p-2">
      <legend className="px-1 text-ui-xs text-text-muted">{name}</legend>
      <PickOne label="Data wire" value={wire.dataPin} onPick={(pin) => onChange({ ...wire, dataPin: DATA_PINS.find((p) => p === pin) ?? wire.dataPin })}>
        {DATA_PINS.map((pin) => <option key={pin} value={pin}>{dataPinName(pin)}</option>)}
      </PickOne>
      <div role="group" aria-label={`Power pads, ${name}`} className="mt-2 flex flex-wrap gap-x-4">
        {POWER_PINS.map((pin) => (
          <Tick key={pin} label={powerPinName(pin)} checked={wire.powerPins.includes(pin)}
            onChange={(on) => onChange({ ...wire, powerPins: POWER_PINS.filter((p) => (p === pin ? on : wire.powerPins.includes(p))) })} />
        ))}
      </div>
    </fieldset>
  );
}

/** What the other blades show. This is part of the design. */
function OtherBladesLook({ staff }: { staff: boolean }) {
  const { otherBlades, baseColor } = useBladeStore((s) => s.config);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const { color, delayMs, afterMain } = otherBlades ?? {};
  const change = (part: OtherBlades) => updateConfig({ otherBlades: { ...otherBlades, ...part } });
  const start = afterMain ? 'after' : delayMs ? 'later' : 'together';
  return (
    <div className="space-y-3" data-help="other-blades">
      <p className="text-ui-xs text-text-muted">In this design, {staff ? 'the second blade' : 'the side blades'}:</p>
      <div className="grid grid-cols-2 gap-3">
        <ColorOrSame label={staff ? 'Color of the second blade' : 'Color of the side blades'} same="Same as the main blade" color={color} start={baseColor} onPick={(next) => change({ color: next })} />
        <PickOne label="Lights up" value={start} onPick={(how) => change({ afterMain: how === 'after' || undefined, delayMs: how === 'later' ? delayMs || 300 : undefined })}>
          <option value="together">With the main blade</option>
          <option value="later">A moment later</option>
          <option value="after">When the main blade is out</option>
        </PickOne>
        {start === 'later' && (
          <NumberField label="How much later, in ms" value={delayMs} min={1} max={LONGEST_DELAY_MS} onChange={(ms) => change({ delayMs: ms })} />
        )}
      </div>
    </div>
  );
}

/** How many blades the saber has and how they are wired. Kept with the saber, and exported. */
export function LayoutPart() {
  const saber = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const mainLeds = useBladeStore((s) => s.config.ledCount);
  const layout = saber?.layout;
  const shape = layout?.shape ?? 'single';
  const profile = wiringProfile(saber);
  const wiring = layout && wiringOf(layout);
  const setup = setupOf(saber, mainLeds);
  const staff = shape === 'staff';

  const pickShape = (id: SaberShape) => {
    if (id === shape) return;
    changeSaber({ layout: id === 'single' ? undefined : { shape: id } });
    if (id === 'folded' || shape === 'folded') usePreviewSaberStore.getState().change({ shape: id === 'folded' ? 'sword' : 'round' });
  };
  const change = (part: Partial<SaberLayout>) => layout && changeSaber({ layout: { ...layout, ...part } });

  const wires = profile && layout ? saberWires(profile, setup).others : [];
  const names = staff ? ['Second blade'] : wires.length > 1 ? ['First side blade', 'Second side blade'] : ['Side blades'];
  const problems = profile && layout ? setupProblems(profile, setup) : [];

  return (
    <Part title="Shape" testId="hw-layout" help="How many blades your saber has. It is saved with your saber, and config.h gets a part for each blade.">
      <Choices label="Shape of the saber" options={SHAPES} value={shape} onPick={pickShape} />
      {!profile && layout && (
        <p className="text-ui-sm text-text-secondary">Your pasted config.h says which blades there are and how they are wired. What you pick here only changes the preview.</p>
      )}
      {shape === 'folded' && (
        <p className="text-ui-sm text-text-secondary">
          Set the LEDs below to the number on one edge. The other edge gets the same, and both light up from the hilt.
        </p>
      )}
      {layout && WIRINGS[shape].length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3">
            {wiring !== 'copies' && (
              <NumberField label={staff ? 'LEDs in the second blade' : 'LEDs in each side blade'} value={layout.otherLeds ?? (staff ? mainLeds : undefined)} min={1} max={MOST_OTHER_LEDS}
                onChange={(n) => change({ otherLeds: n })} testId="hw-other-leds"
                note={staff ? undefined : 'Shops rarely say. Count them, or ask your maker.'} />
            )}
            {profile && (
              <PickOne label="How it is wired" value={wiring ?? ''} onPick={(id) => change({ wiring: WIRINGS[shape].find((w) => w === id), wires: undefined })}
                help="If you didn’t build the saber yourself, ask its maker. With the wrong wire the blade stays dark.">
                {WIRINGS[shape].map((w) => <option key={w} value={w}>{WIRING_NAMES[w][staff ? 'staff' : 'crossguard']}</option>)}
              </PickOne>
            )}
          </div>
          {wires.length > 0 && (
            <details className="text-ui-sm" data-help="wires">
              <summary className="min-h-[28px] cursor-pointer text-text-secondary">Wires on the board</summary>
              <div className="mt-2 space-y-2">
                <p className="text-ui-xs text-text-muted">
                  The usual ones that are still free. Change them if your saber is wired another way. The names are the ones on the Proffieboard wiring diagrams.
                </p>
                {wires.map((wire, i) => (
                  <Wire key={i} name={names[i] ?? `Blade ${i + 2}`} wire={wire} onChange={(next) => change({ wires: wires.map((w, j) => (j === i ? next : w)) })} />
                ))}
              </div>
            </details>
          )}
          {problems.length > 0 && <Problem testId="hw-layout-problems">{problems.join(' ')}</Problem>}
          {profile && wiring !== 'copies' && <OtherBladesLook staff={staff} />}
        </>
      )}
    </Part>
  );
}
