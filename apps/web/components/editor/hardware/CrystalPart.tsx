'use client';

import { useState } from 'react';
import { CRYSTAL_IDLE_MS, CRYSTAL_LOOKS, crystalLookOf, type CrystalLook } from '@kyberstation/codegen';
import { hasCrystal, MOST_OTHER_LEDS, saberWires, setupProblems } from '@kyberstation/hardware-profiles';
import { useSaberPower } from '@/hooks/useSaberPower';
import { hoursFrom } from '@/lib/batteryEstimate';
import { changeSaber } from '@/lib/changeSaber';
import { BOARD_IDLE_MA, MA_PER_CHANNEL } from '@/lib/powerDraw';
import { saberHasCrystal, setupOf, wiringProfile } from '@/lib/saberSetup';
import { useWholeDesign } from '@/lib/blades';
import { useBladeStore } from '@/stores/bladeStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { ColorOrSame } from './ColorOrSame';
import { Wire } from './LayoutPart';
import { NumberField, Part, PickOne, Problem, Tick } from './parts';

const IDLE_MINUTES = CRYSTAL_IDLE_MS / 60000;

/** What the crystal shows. Part of the design. */
function Look() {
  const config = useWholeDesign();
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const { battery, lights } = useSaberPower();
  const { look, color, always } = crystalLookOf(config);
  const change = (part: Partial<CrystalLook>) => updateConfig({ crystal: { look, ...config.crystal, ...part } });
  const own = look !== 'blade' && look !== 'off';
  const ma = Math.round(((color.r + color.g + color.b) / 255) * MA_PER_CHANNEL * lights.crystalLeds + BOARD_IDLE_MA);
  return (
    <>
      <div className="grid grid-cols-2 gap-3" data-help="crystal-look">
        <PickOne label="In this design it is" value={look} note={CRYSTAL_LOOKS.find((l) => l.id === look)?.about}
          onPick={(id) => change({ look: CRYSTAL_LOOKS.find((l) => l.id === id)?.id ?? 'blade' })}>
          {CRYSTAL_LOOKS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
        </PickOne>
        {own && <ColorOrSame label="Color of the crystal" same="Same as the blade" color={config.crystal?.color} start={config.baseColor} onPick={(next) => change({ color: next })} />}
      </div>
      {own && <Tick help="crystal-always" label="Also while the blade is off" checked={always} onChange={(on) => change({ always: on || undefined })} />}
      {always && (
        <p className="text-ui-sm text-text-secondary" data-testid="hw-crystal-cost">
          This uses your battery while the saber lies there: up to {ma} mA, which would empty a full one in about {Math.max(1, Math.round(hoursFrom(battery.capacityMah, ma)))} hours.
          So the crystal goes dark {IDLE_MINUTES} minutes after you turn the blade off, until the next time you turn it on.
        </p>
      )}
    </>
  );
}

/** A crystal chamber that lights up: whether the saber has one, and what it shows. */
export function CrystalPart() {
  const saber = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const [asked, setAsked] = useState(false);
  const profile = wiringProfile(saber);
  if (!profile) {
    return (
      <Part title="Crystal chamber" testId="hw-crystal">
        <p className="text-ui-sm text-text-secondary">Your pasted config.h says what lights your saber has. Each of them gets the same style as the blade.</p>
      </Part>
    );
  }
  const makers = hasCrystal(profile);
  const { crystal } = saber ?? {};
  const setup = setupOf(saber);
  const wire = saberWires(profile, setup).crystal;
  // The layout's own problems are listed under Shape.
  const problems = crystal ? setupProblems(profile, setup).filter((p) => p.includes('crystal')) : [];
  return (
    <Part title="Crystal chamber" testId="hw-crystal" help="Some sabers have a crystal inside that lights up. On the board it is a small blade of its own, so it can have its own look.">
      {makers ? (
        <p className="text-ui-sm text-text-secondary">Your saber comes with one, so its wiring is known.</p>
      ) : (
        <>
          <Tick label="My saber has a crystal chamber that lights up" checked={asked || Boolean(crystal)}
            onChange={(on) => { setAsked(on); if (!on) changeSaber({ crystal: undefined }); }} />
          {(asked || crystal) && (
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="LEDs in the chamber" value={crystal?.leds} min={1} max={MOST_OTHER_LEDS} testId="hw-crystal-leds"
                note={crystal ? undefined : 'Type how many there are. Your maker knows.'}
                onChange={(leds) => changeSaber({ crystal: { ...crystal, leds } })} />
              {crystal && (
                <PickOne label="How it is wired" value={crystal.wire === 'before' ? 'before' : 'own'} onPick={(id) => changeSaber({ crystal: { leds: crystal.leds, ...(id === 'before' && { wire: 'before' as const }) } })}>
                  <option value="own">Its own data wire</option>
                  <option value="before">On the main blade&rsquo;s wire, before the blade</option>
                </PickOne>
              )}
            </div>
          )}
          {crystal && wire && (
            <details className="text-ui-sm" data-help="wires">
              <summary className="min-h-[28px] cursor-pointer text-text-secondary">Wires on the board</summary>
              <div className="mt-2"><Wire name="Crystal chamber" wire={wire} onChange={(next) => changeSaber({ crystal: { ...crystal, wire: next } })} /></div>
            </details>
          )}
          {problems.length > 0 && <Problem>{problems.join(' ')}</Problem>}
        </>
      )}
      {saberHasCrystal(saber) && <Look />}
    </Part>
  );
}
