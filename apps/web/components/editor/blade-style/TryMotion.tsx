'use client';
import { useEffect } from 'react';
import { ScrubField } from '@/components/shared/ScrubField';
import { useBladeStore } from '@/stores/bladeStore';
import { INTERACTIVE_STYLES, type MotionInput } from './styleCatalog';

const NOTES = {
  clash: 'Turn the blade on, then press C (or the C button above the preview) to clash.',
  lockup: 'Turn the blade on, then press L (or the L button above the preview) to hold a lockup. Press it again to let go.',
  spells: 'On the saber, hold Aux and twist: right for ice, left for fire. With one button, hold it, point straight down and twist.',
  battery: 'Tilt all the way down to see the meter.',
  none: 'Best on a real saber: swing it in the dark.',
};

const SLIDERS = {
  angle: { label: 'Tilt', hint: 'Tilt the blade down or up.' },
  twist: { label: 'Twist', hint: 'Twist the hilt either way.' },
  swing: { label: 'Swing', hint: 'Swing the blade. The preview has no real sound, so its sound level follows the swing.' },
  battery: { label: 'Battery', hint: 'How full the battery is.' },
};

/** The prop's special abilities 3 and 4: hold Aux and twist right or left. */
const SPELLS = [
  { id: 3, label: 'Freeze' },
  { id: 4, label: 'Set on fire' },
] as const;

function MotionSlider({ input }: { input: keyof typeof SLIDERS }): JSX.Element {
  const value = useBladeStore((s) => s.motionSim[input]);
  const setMotionSim = useBladeStore((s) => s.setMotionSim);
  return (
    <ScrubField
      id={`try-motion-${input}`}
      label={SLIDERS[input].label}
      min={0}
      max={100}
      step={1}
      value={value}
      onChange={(v) => setMotionSim({ [input]: v })}
      format={(v) => `${v}%`}
      labelClassName="w-24"
      readoutClassName="w-10"
    />
  );
}

function SpellButtons(): JSX.Element {
  const castAbility = useBladeStore((s) => s.castAbility);
  const isOn = useBladeStore((s) => s.isOn);
  return (
    <div className="flex gap-2">
      {SPELLS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          disabled={!isOn}
          onClick={() => castAbility(id)}
          className="flex-1 rounded-interactive border border-border-subtle bg-bg-deep px-2 py-1 text-ui-xs text-text-primary hover:border-accent disabled:opacity-50"
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function BatterySliders(): JSX.Element {
  // Nothing else shows the battery, so don't leave the preview running low.
  useEffect(() => () => useBladeStore.getState().setMotionSim({ battery: 100 }), []);
  return (
    <>
      <MotionSlider input="angle" />
      <MotionSlider input="battery" />
    </>
  );
}

function Controls({ input }: { input: MotionInput }): JSX.Element {
  if (input === 'angle' || input === 'twist' || input === 'swing') {
    return (
      <>
        <MotionSlider input={input} />
        <p className="text-ui-xs text-text-muted">{SLIDERS[input].hint}</p>
      </>
    );
  }
  return (
    <>
      {input === 'spells' && <SpellButtons />}
      {input === 'battery' && <BatterySliders />}
      <p className="text-ui-xs text-text-secondary">{NOTES[input]}</p>
    </>
  );
}

/** Lets you play with a motion style right where you picked it. */
export function TryMotion({ styleId }: { styleId: string }): JSX.Element | null {
  const input = INTERACTIVE_STYLES.find((s) => s.id === styleId)?.input;
  if (!input) return null;

  return (
    <div className="space-y-2 bg-bg-surface rounded-panel p-2 border border-border-subtle" data-testid="try-motion">
      <Controls key={input} input={input} />
      <p className="text-ui-xs text-text-muted">
        On a saber this needs firmware built from the exported config. SD-card presets keep only the colors.
      </p>
    </div>
  );
}
