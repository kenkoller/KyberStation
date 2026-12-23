'use client';
import { ScrubField } from '@/components/shared/ScrubField';
import { useBladeStore } from '@/stores/bladeStore';
import { INTERACTIVE_STYLES, type MotionInput } from './styleCatalog';

const NOTES = {
  clash: 'Ignite the blade, then press C (or the C button above the preview) to clash.',
  lockup: 'Ignite the blade, then press L (or the L button above the preview) to hold a lockup. Press it again to let go.',
  none: 'Best on a real saber: swing it in the dark.',
};

const SLIDERS: Record<Exclude<MotionInput, keyof typeof NOTES>, { label: string; hint: string }> = {
  angle: { label: 'Tilt', hint: 'Tilt the blade down or up.' },
  twist: { label: 'Twist', hint: 'Twist the hilt either way.' },
  swing: { label: 'Swing', hint: 'Swing the blade. The preview has no real sound, so its sound level follows the swing.' },
};

/** Lets you play with a motion style right where you picked it. */
export function TryMotion({ styleId }: { styleId: string }): JSX.Element | null {
  const motionSim = useBladeStore((s) => s.motionSim);
  const setMotionSim = useBladeStore((s) => s.setMotionSim);
  const input = INTERACTIVE_STYLES.find((s) => s.id === styleId)?.input;
  if (!input) return null;

  return (
    <div className="space-y-2 bg-bg-surface rounded-panel p-2 border border-border-subtle" data-testid="try-motion">
      {input === 'clash' || input === 'lockup' || input === 'none' ? (
        <p className="text-ui-xs text-text-secondary">{NOTES[input]}</p>
      ) : (
        <>
          <ScrubField
            id="try-motion"
            label={SLIDERS[input].label}
            min={0}
            max={100}
            step={1}
            value={motionSim[input]}
            onChange={(v) => setMotionSim({ [input]: v })}
            format={(v) => `${v}%`}
            labelClassName="w-24"
            readoutClassName="w-10"
          />
          <p className="text-ui-xs text-text-muted">{SLIDERS[input].hint}</p>
        </>
      )}
      <p className="text-ui-xs text-text-muted">
        On a saber this needs firmware built from the exported config. SD-card presets keep only the colors.
      </p>
    </div>
  );
}
