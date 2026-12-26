'use client';

import { GoTo } from '@/components/shared/GoTo';
import { BLADE_DIAMETERS, BLADE_SHAPES, BLADE_TIPS, DIFFUSION_TYPES } from '@/lib/blade/previewSaber';
import { useHiltChoices, useHiltId } from '@/lib/hilts/choices';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';
import { useUIStore } from '@/stores/uiStore';
import { FlatBladePart } from './FlatBladePart';
import { Field, Part, PickOne, Tick } from './parts';

const option = (o: { id: string; label: string }) => <option key={o.id} value={o.id}>{o.label}</option>;

/** How the saber itself is drawn. Only for looking at: nothing here is exported. */
export function LookPart() {
  const { hilt, tube, width, tip, shape, showTube, change } = usePreviewSaberStore();
  const brightness = useUIStore((s) => s.brightness);
  const setBrightness = useUIStore((s) => s.setBrightness);
  const hilts = useHiltChoices();
  const hiltId = useHiltId(hilt);
  // Nobody sells a 3/4" pixel blade that we know of; a saved saber can still have one.
  const widths = BLADE_DIAMETERS.filter((d) => d.inches !== 0.75 || width === 0.75);
  return (
    <Part title="How it looks here" testId="preview-saber">
      <p className="text-ui-xs text-text-muted">Only for the preview, and saved with your saber. None of it goes into your files. Build your own hilt on the <GoTo section="hilt">Hilt page</GoTo>.</p>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-3">
        <PickOne label="Shape of the tube" value={shape} onPick={(v) => change({ shape: BLADE_SHAPES.find((s) => s.id === v)?.id })}>
          {BLADE_SHAPES.map(option)}
        </PickOne>
        {shape === 'round' && (
          <>
            <PickOne label="Tip" help="The end of the blade tube. Most blades sold for sabers have a parabolic tip." value={tip} onPick={(v) => change({ tip: BLADE_TIPS.find((t) => t.id === v)?.id })}>
              {BLADE_TIPS.map(option)}
            </PickOne>
            <PickOne label="Blade width" help="The outside width of the blade tube." value={width} onPick={(v) => change({ width: Number(v) })}>
              {widths.map((d) => <option key={d.inches} value={d.inches}>{d.label}</option>)}
            </PickOne>
          </>
        )}
        <PickOne label="Tube" help="How much the blade tube spreads the light. In a clear tube you see each LED." value={tube} onPick={(v) => change({ tube: v })}>
          {DIFFUSION_TYPES.map(option)}
        </PickOne>
        <PickOne label="Hilt" help="The hilt drawn next to the blade." value={hiltId} onPick={(v) => change({ hilt: v })}>
          {hilts.map((group) => <optgroup key={group.label} label={group.label}>{group.hilts.map(option)}</optgroup>)}
        </PickOne>
      </div>
      {shape === 'sword' && <FlatBladePart />}
      <Field label="Brightness of the preview" help="Your saber isn’t changed: it always runs at full brightness, and the power is counted that way.">
        {(id) => (
          <span className="flex max-w-sm items-center gap-2">
            <input id={id} type="range" min={0} max={100} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="h-6 flex-1 accent-accent" data-testid="hw-brightness" />
            <span className="w-10 text-right font-mono text-ui-xs tabular-nums text-text-secondary">{brightness}%</span>
          </span>
        )}
      </Field>
      <Tick help="show-tube" label="Plastic tube when the blade is off" checked={showTube} onChange={(on) => change({ showTube: on })} />
    </Part>
  );
}
