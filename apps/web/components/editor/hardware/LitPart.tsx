'use client';

import { litPartOf, SHORTEST_LIT_PART } from '@kyberstation/codegen';
import { inferBladeInches } from '@/lib/bladeLengths';
import { useBladeStore } from '@/stores/bladeStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { HelpTooltip } from '@/components/shared/HelpTooltip';

/** `24` or `23.5`: no more precise than half an inch. */
const half = (inches: number) => String(Math.round(inches * 2) / 2);

/** How much of the blade this design uses, for a short blade in a long tube. */
export function LitPart() {
  const config = useBladeStore((s) => s.config);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const saberInches = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId)?.blade?.inches);
  const part = litPartOf(config);
  const inches = saberInches ?? inferBladeInches(config.ledCount);
  const says = part < 1 ? `Uses ${half(part * inches)} of ${half(inches)} inches` : `Uses all ${half(inches)} inches`;
  return (
    <div data-testid="hw-lit-part">
      <div className="mb-1 flex items-center gap-1 text-ui-xs text-text-muted">
        <label htmlFor="hw-lit">How much of the blade lights up</label>
        <HelpTooltip about="How much of the blade lights up"
          text="For a short blade in a long tube. The whole design is squeezed into the part you pick: the ignition still takes its set time, and every effect stays inside. The rest stays dark. Side blades and a crystal are not shortened."
          proffie="Remap<> and LinearSectionF<>" />
      </div>
      <input id="hw-lit" type="range" min={SHORTEST_LIT_PART * 100} max={100} step={1} value={Math.round(part * 100)} aria-valuetext={says}
        onChange={(e) => updateConfig({ litPart: Number(e.target.value) >= 100 ? undefined : Number(e.target.value) / 100 })}
        className="h-6 w-full accent-accent" />
      <p className="text-ui-sm text-text-secondary">
        {says}. {part < 1 && 'Part of this design. It needs new software on the saber: presets on the SD card and other boards light the whole blade.'}
      </p>
    </div>
  );
}
