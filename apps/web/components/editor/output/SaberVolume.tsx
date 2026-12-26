'use client';

import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { defaultVolume, VOLUME_MAX, VOLUME_MIN, VOLUME_STEP } from '@/lib/saberVolume';
import { useChassisPickerStore } from '@/stores/chassisPickerStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

/** The saber's loudness: saved with the active saber and written to config.h. */
export function SaberVolume({ id }: { id: string }) {
  const profile = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const updateProfile = useSaberProfileStore((s) => s.updateProfile);
  const openChassisPicker = useChassisPickerStore((s) => s.open);

  const fallback = defaultVolume(profile?.hardwareProfileId, profile?.customPasteConfig);
  const chosen = profile?.volume;
  const value = chosen ?? fallback;

  return (
    <div>
      <div className="flex items-center gap-3">
        <div className="text-ui-sm font-medium text-text-secondary shrink-0 flex items-center gap-1">
          <label htmlFor={id}>Volume</label>
          <HelpTooltip
            about="Volume"
            text="How loud the whole saber is. Lower it if the speaker distorts. Go above the default only if you know your speaker can take it."
            proffie="VOLUME"
          />
        </div>
        <input
          id={id}
          type="range"
          min={VOLUME_MIN}
          max={VOLUME_MAX}
          step={VOLUME_STEP}
          value={value ?? VOLUME_MIN}
          disabled={!profile}
          aria-valuetext={value === undefined ? 'Set by your pasted config' : String(value)}
          onChange={(e) => profile && updateProfile(profile.id, { volume: Number(e.target.value) })}
          className="flex-1 min-w-0 disabled:opacity-50"
        />
        <span className="text-ui-sm font-mono text-text-muted w-12 text-right tabular-nums">{value ?? '?'}</span>
      </div>
      <p className="text-ui-xs text-text-muted mt-1">
        {profile ? (
          'It changes the next time you put new software on your saber.'
        ) : (
          <>
            <button type="button" onClick={() => openChassisPicker()} className="underline text-accent">
              Pick your saber
            </button>{' '}
            to change this. It is saved with it.
          </>
        )}
        {profile && chosen !== undefined && (
          <button type="button" onClick={() => updateProfile(profile.id, { volume: undefined })} className="ml-2 underline text-accent">
            Use the default{fallback === undefined ? '' : ` (${fallback})`}
          </button>
        )}
      </p>
    </div>
  );
}
