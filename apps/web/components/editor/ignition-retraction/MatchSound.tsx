'use client';
import { chosenLook, readSoundMatch, SHORTEST_SOUND_MS } from '@kyberstation/codegen';
import { soundLengths, type SoundLengths } from '@/lib/soundLengths';
import { useAudioFontStore } from '@/stores/audioFontStore';
import { useBladeStore } from '@/stores/bladeStore';

const CHOICES = [
  { id: 'ignition', label: 'Ignition', sound: 'ignition', effects: [] },
  { id: 'retraction', label: 'Retraction', sound: 'retraction', effects: [] },
  { id: 'blast', label: 'Blasts', sound: 'blast', effects: ['blast'] },
  { id: 'clash', label: 'Clashes and stabs', sound: 'clash', effects: ['clash', 'stab'] },
] as const;

function lengthText(lengths: SoundLengths, sound: (typeof CHOICES)[number]['sound']): string {
  const ms = lengths[sound];
  if (ms === undefined) return '';
  return ms < SHORTEST_SOUND_MS ? 'no sound in this font' : `about ${(ms / 1000).toFixed(1)} s`;
}

/** Which parts of the design last as long as their sound. */
export function MatchSound() {
  const config = useBladeStore((s) => s.config);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const fontName = useAudioFontStore((s) => s.fontName);
  const lengths = soundLengths(useAudioFontStore((s) => s.buffers));
  const on = readSoundMatch(config as Parameters<typeof readSoundMatch>[0]);
  const known = lengths.ignition !== undefined;
  // Looks from Combat Effects run on their own length slider.
  const looks = CHOICES.filter(({ id }) => on[id]).flatMap(({ effects }) =>
    effects.flatMap((e) => chosenLook(config as Parameters<typeof chosenLook>[0], e)?.label ?? []));

  return (
    <section aria-labelledby="match-sound" className="space-y-2 rounded-panel border border-border-subtle bg-bg-surface p-3">
      <h4 id="match-sound" className="text-ui-sm font-semibold text-text-primary">As long as the sound</h4>
      <p id="match-sound-says" className="text-ui-sm text-text-secondary">
        The saber measures the sound it plays and stretches the light to fit. Without a sound it takes the time you set.
      </p>
      <ul className="grid gap-x-4 sm:grid-cols-2">
        {CHOICES.map(({ id, label, sound }) => (
          <li key={id}>
            <label className="flex min-h-[28px] items-center gap-2 text-ui-sm text-text-primary">
              <input type="checkbox" aria-describedby="match-sound-says" checked={on[id] ?? false}
                onChange={(e) => updateConfig({ matchSound: { ...on, [id]: e.target.checked } })} />
              {label}
              <span className="text-text-secondary">{lengthText(lengths, sound)}</span>
            </label>
          </li>
        ))}
      </ul>
      {looks.length > 0 && (
        <p className="text-ui-xs text-text-primary">
          {looks.join(' and ')} {looks.length > 1 ? 'keep their' : 'keeps its'} own length. Only the plain effects follow the sound.
        </p>
      )}
      <p className="text-ui-xs text-text-secondary">
        {known
          ? `The preview uses the average length of the sounds in ${fontName ?? 'your font'}.`
          : 'No sound font is loaded, so the preview uses the times you set. Load one on the Audio page to see the real lengths.'}
        {' '}It needs new software on the saber, and has not been tried on one yet.
      </p>
    </section>
  );
}
