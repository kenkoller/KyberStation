'use client';

// The choice of looks for one effect or for swings, with the sliders and color
// of the chosen one. The list itself is packages/codegen/src/effectLooks.ts.

import { useId } from 'react';
import { chosenLook, EFFECT_LOOKS, lookSettings, PLAIN_LOOKS, waitsInTheDark, type LookEffect, type LookSlider } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import { ScrubField } from '@/components/shared/ScrubField';
import { useLookTryout, type EffectHandlers } from '@/hooks/useLookTryout';
import { colorOf, LOOK_COLORS, withLook, withLookSetting } from '@/lib/effectLooks';
import { lookHelp } from '@/lib/lookHelp';
import { useBladeStore } from '@/stores/bladeStore';
import { Button, PickColor } from '../composition/parts';

/** Changes made one after another must build on each other, so read the design when it happens. */
const edit = (change: (config: BladeConfig) => BladeConfig) => {
  const { config, setConfig } = useBladeStore.getState();
  const next = change(config);
  if (next !== config) setConfig(next);
};

const unitText = ({ unit }: LookSlider) => (/^m?s$/.test(unit) ? ` ${unit}` : unit);

function LookSettings({ effect }: { effect: LookEffect }) {
  const config = useBladeStore((s) => s.config);
  const look = chosenLook(config, effect);
  if (!look) return null;
  const values = lookSettings(look, config.effectLookSettings?.[effect]);
  return (
    <div className="space-y-2 border-t border-border-subtle p-3">
      {look.sliders.map((slider) => (
        <ScrubField
          key={slider.id}
          label={slider.label}
          help={lookHelp(slider)}
          min={slider.min}
          max={slider.max}
          step={slider.unit === 'ms' ? 10 : 1}
          value={values[slider.id]!}
          unit={unitText(slider)}
          onChange={(value) => edit((c) => withLookSetting(c, effect, slider.id, value))}
          labelClassName="w-24 sm:w-36 text-ui-sm text-text-secondary"
          readoutClassName="w-16 sm:w-20 text-right"
        />
      ))}
      <LookColor effect={effect} />
    </div>
  );
}

/** The color of an effect. Stab has none of its own. */
export function LookColor({ effect }: { effect: LookEffect }) {
  const color = useBladeStore((s) => colorOf(s.config, effect));
  return (
    <>
      <PickColor value={color} onPick={(picked) => edit((c) => ({ ...c, [LOOK_COLORS[effect].key]: picked }))} />
      {effect === 'stab' && <p className="text-ui-xs text-text-secondary">Clash and Stab share this color.</p>}
    </>
  );
}

/** The flashes light painting goes without, unless every swing paints. */
const HITS: ReadonlySet<LookEffect> = new Set(['clash', 'blast', 'stab']);

interface LookPickerProps extends EffectHandlers {
  effect: LookEffect;
}

export function LookPicker({ effect, ...handlers }: LookPickerProps) {
  const chosen = useBladeStore((s) => chosenLook(s.config, effect)?.id ?? null);
  const ownLockup = useBladeStore((s) => effect === 'lockup' && s.config.style === 'meltdown');
  const dark = useBladeStore((s) => HITS.has(effect) && waitsInTheDark(s.config));
  const { play, note } = useLookTryout(handlers);
  const name = useId();
  const rows = [{ id: null, label: 'Plain', about: PLAIN_LOOKS[effect] }, ...EFFECT_LOOKS[effect]];
  /** The preview takes a moment to pick up another look. */
  const tryIt = (id: string | null) => {
    edit((c) => withLook(c, effect, id));
    play(effect, id === chosen ? 0 : 150);
  };
  if (ownLockup) {
    return <p className="text-ui-sm text-text-secondary">The Meltdown style draws its own lockup, so it has no other looks.</p>;
  }
  if (dark) {
    return <p className="text-ui-sm text-text-secondary">Light painting stays dark until it paints, so this flash is left out. It would be in your photo.</p>;
  }
  return (
    <fieldset className="min-w-0 space-y-1.5">
      <legend className="sr-only">Look</legend>
      <p role="status" className="min-h-[20px] text-ui-sm text-text-secondary">
        {note ?? 'Pick what the blade does. Try it picks a look and plays it.'}
      </p>
      {rows.map(({ id, label, about }) => {
        const selected = id === chosen;
        const silent = id === null && (effect === 'swing' || effect === 'force');
        return (
          <div key={id ?? 'plain'} className={`rounded border bg-bg-surface ${selected ? 'border-accent' : 'border-border-subtle'}`}>
            <div className="flex items-center gap-2 px-2 py-1">
              <label className="flex min-h-[40px] min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                <input
                  type="radio"
                  name={name}
                  checked={selected}
                  onChange={() => edit((c) => withLook(c, effect, id))}
                  className="h-4 w-4 shrink-0 cursor-pointer appearance-none rounded-full border border-text-muted bg-bg-deep checked:border-[5px] checked:border-accent"
                />
                <span className="min-w-0">
                  <span className={`block text-ui-sm font-medium ${selected ? 'text-accent' : 'text-text-primary'}`}>{label}</span>
                  <span className="block text-ui-xs text-text-secondary">{about}</span>
                </span>
              </label>
              {!silent && (
                <Button onClick={() => tryIt(id)}>
                  Try it<span className="sr-only">: {label}</span>
                </Button>
              )}
            </div>
            {selected && id !== null && <LookSettings effect={effect} />}
          </div>
        );
      })}
    </fieldset>
  );
}
