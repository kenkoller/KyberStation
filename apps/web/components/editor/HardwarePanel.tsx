'use client';

// The saber someone owns: its board, blades, crystal and battery, kept in the
// saved saber, and what that means for the open design.

import type { BladeConfig } from '@kyberstation/engine';
import { BladePicker } from '@/components/editor/hardware/BladePicker';
import { BatteryPicker } from '@/components/editor/hardware/BatteryPicker';
import { CrystalPart } from '@/components/editor/hardware/CrystalPart';
import { LayoutPart } from '@/components/editor/hardware/LayoutPart';
import { OtherBladesPart } from '@/components/editor/hardware/OtherBladesPart';
import { LitPart } from '@/components/editor/hardware/LitPart';
import { LookPart } from '@/components/editor/hardware/LookPart';
import { link, Part, PickOne } from '@/components/editor/hardware/parts';
import { PowerPart } from '@/components/editor/hardware/PowerPart';
import { BoardClashNote } from '@/components/shared/BoardClashNote';
import { BoardPicker } from '@/components/shared/BoardPicker';
import { FitsYourSaber } from '@/components/shared/FitsYourSaber';
import { GoTo } from '@/components/shared/GoTo';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import { oldBattery } from '@/lib/batteryTypes';
import { stripTypeOf, type BladeChoice } from '@/lib/bladeCatalogue';
import { exportedBladeLeds, parseBladeLeds, usualBladeLeds } from '@/lib/bladeLeds';
import { changeSaber, pickBoard } from '@/lib/changeSaber';
import { getStripCount } from '@/lib/powerDraw';
import { useBladeStore } from '@/stores/bladeStore';
import { useChassisPickerStore } from '@/stores/chassisPickerStore';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

const STRIPS = [
  [1, '1 strip'], [2, '2 strips (most blades)'], [3, '3 strips'], [4, '4 strips'], [5, '5 strips'],
] as const;

const column = 'flex min-w-0 flex-col gap-3';

/** Which number of LEDs reaches the saber, when it isn't the one in the preview. */
function ExportedLeds() {
  const saber = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const updateProfile = useSaberProfileStore((s) => s.updateProfile);
  const openChassisPicker = useChassisPickerStore((s) => s.open);
  const ledCount = useBladeStore((s) => s.config.ledCount);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const usual = usualBladeLeds(saber);
  const exported = exportedBladeLeds(saber);
  return (
    <p className="text-ui-xs text-text-secondary" data-testid="hw-exported-leds">
      {exported !== undefined ? (
        <>
          config.h for {saber?.name}: <span className="font-mono">{exported}</span> LEDs.{' '}
          {saber?.bladeLeds !== undefined && saber.bladeLeds !== usual ? (
            <button type="button" onClick={() => updateProfile(saber.id, { bladeLeds: undefined })} className={link}>
              Use the maker&rsquo;s {usual}
            </button>
          ) : (
            'Pick a length or type a number to change it.'
          )}
          {ledCount !== exported && (
            <>
              {' '}This design is previewed with <span className="font-mono">{ledCount}</span>.{' '}
              <button type="button" onClick={() => updateConfig({ ledCount: exported })} className={link}>
                Preview with {exported}
              </button>
            </>
          )}
        </>
      ) : saber?.hardwareProfileId ? (
        'Your pasted config.h sets the number of LEDs on the saber. Here it only changes the preview.'
      ) : (
        <>
          <button type="button" onClick={() => openChassisPicker()} className={link}>Pick your saber</button>{' '}
          to have the number of LEDs in its config.h.
        </>
      )}
    </p>
  );
}

export function HardwarePanel(): JSX.Element {
  const ledCount = useBladeStore((s) => s.config.ledCount);
  const stripType = useBladeStore((s) => s.config.stripType);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const { boardId } = useBoardProfile();
  const saber = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));

  const pickBlade = ({ blade, leds, look }: BladeChoice) => {
    const own: Partial<BladeConfig> = {
      ...(leds && leds !== ledCount && { ledCount: leds }),
      ...(blade.strips && { stripType: stripTypeOf(blade.strips), bladeType: 'neopixel' as const }),
    };
    changeSaber({ blade, ...(leds && { bladeLeds: parseBladeLeds(leds) }) });
    if (Object.keys(own).length > 0) updateConfig(own);
    if (look) usePreviewSaberStore.getState().change(look);
  };
  const strips = saber?.blade?.strips ?? getStripCount(stripType);

  return (
    <div className="space-y-3" data-testid="hardware-panel">
      {saber && (
        <p className="text-ui-sm text-text-secondary" data-testid="hw-belongs-to">
          This belongs to: <span className="font-medium text-text-primary">{saber.name}</span>. <GoTo section="my-saber">Change saber</GoTo>
        </p>
      )}
      <FitsYourSaber />

      <div className="grid items-start gap-3 [@media(min-width:1000px)]:grid-cols-2 [@media(min-width:1360px)]:grid-cols-3">
        <div className={column}>
          <Part title="Board" testId="hw-section-config" help="The board inside your saber. It decides which files you can make for it.">
            <BoardPicker selectedBoardId={boardId} onSelect={pickBoard} variant="inline" />
            <BoardClashNote className="mt-2" />
          </Part>
          <LayoutPart />
          <CrystalPart />
        </div>

        <div className={column}>
          <Part title="Blade" testId="hw-blade" help="The blade you own. Its LEDs go into config.h; the rest is for the preview and the power estimate.">
            <BladePicker blade={saber?.blade} leds={ledCount} usual={usualBladeLeds(saber)} onPick={pickBlade} />
            <PickOne label="LED strips side by side" value={strips} note={saber?.blade?.model && !saber.blade.strips ? 'The shop doesn’t say, so check it. Most blades have 2.' : undefined} onPick={(n) => pickBlade({ blade: { ...saber?.blade, strips: Number(n) } })}
              help="Strips side by side in the tube all show the same, so your saber needs no setting for it. It changes the glow in the preview and the power estimate.">
              {STRIPS.map(([n, label]) => <option key={n} value={n}>{label}</option>)}
            </PickOne>
            <ExportedLeds />
            <LitPart />
          </Part>
        </div>

        {/* On a middling screen these two go side by side below the others. */}
        <div className="grid min-w-0 items-start gap-3 [@media(min-width:1000px)_and_(max-width:1359.98px)]:col-span-2 [@media(min-width:1000px)_and_(max-width:1359.98px)]:grid-cols-2">
          <Part title="Battery" testId="hw-battery-section" help="What powers your saber. It is saved with your saber and used by every estimate in the app. Nothing about it is exported.">
            <BatteryPicker battery={saber ? saber.battery : oldBattery()} onPick={(battery) => changeSaber({ battery })} />
          </Part>
          <PowerPart />
        </div>
      </div>
      <OtherBladesPart />
      <LookPart />
    </div>
  );
}
