'use client';

import { HelpTooltip } from '@/components/shared/HelpTooltip';
import {
  defaultTapThreshold,
  TAP_THRESHOLD_MAX,
  TAP_THRESHOLD_MIN,
  TAP_THRESHOLD_STEP,
} from '@/lib/tapSensitivity';
import { useChassisPickerStore } from '@/stores/chassisPickerStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { useUIStore } from '@/stores/uiStore';

/**
 * How hard a hit has to be to count as a clash. Saved with the active saber
 * and written to config.h, so it only matters for firmware exports.
 */
export function TapSensitivity({ id }: { id: string }) {
  const profile = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const updateProfile = useSaberProfileStore((s) => s.updateProfile);
  const openChassisPicker = useChassisPickerStore((s) => s.open);
  const editMode = useUIStore((s) => s.editMode);

  const fallback = defaultTapThreshold(profile?.hardwareProfileId, profile?.customPasteConfig);
  const chosen = profile?.tapThresholdG;
  const value = chosen ?? fallback;

  return (
    <div>
      <div className="flex items-center gap-3">
        <div className="text-ui-sm font-medium text-text-secondary shrink-0 flex items-center gap-1">
          <label htmlFor={id}>Tap force</label>
          <HelpTooltip
            about="Tap force"
            text="How hard a hit has to be, in G, before the saber reacts with a clash. Lower it if light taps are missed. Raise it if swings set off clashes."
            proffie="CLASH_THRESHOLD_G"
          />
        </div>
        <input
          id={id}
          type="range"
          min={TAP_THRESHOLD_MIN}
          max={TAP_THRESHOLD_MAX}
          step={TAP_THRESHOLD_STEP}
          value={value ?? TAP_THRESHOLD_MIN}
          disabled={!profile}
          aria-valuetext={value === undefined ? 'Set by your pasted config' : `${value} G`}
          onChange={(e) =>
            profile && updateProfile(profile.id, { tapThresholdG: Number(e.target.value) })
          }
          className="flex-1 min-w-0 disabled:opacity-50"
        />
        <span className="text-ui-sm font-mono text-text-muted w-12 text-right tabular-nums">
          {value === undefined ? '' : `${value.toFixed(2)}G`}
        </span>
      </div>
      <p className="text-ui-xs text-text-muted mt-1">
        {profile ? (
          'Lower reacts to lighter taps. It changes the next time you put new software on your saber.'
        ) : (
          <>
            <button type="button" onClick={() => openChassisPicker()} className="underline text-accent">
              Pick your saber
            </button>{' '}
            to change this. It is saved with it.
          </>
        )}
        {profile && editMode && ' With Edit Mode on, you can also change it on the saber.'}
        {profile && chosen !== undefined && (
          <button
            type="button"
            onClick={() => updateProfile(profile.id, { tapThresholdG: undefined })}
            className="ml-2 underline text-accent"
          >
            Use the default{fallback === undefined ? '' : ` (${fallback}G)`}
          </button>
        )}
      </p>
    </div>
  );
}
