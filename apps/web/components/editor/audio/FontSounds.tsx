'use client';

import { useEffect, useState } from 'react';
import { placeSound, soundsFor, type FontSound } from '@kyberstation/sound';
import { listenTo, playEffect, releaseEffect, stopListening } from '@/lib/audioEngineSingleton';
import { useAudioFontStore } from '@/stores/audioFontStore';
import { useAudioMuteStore } from '@/stores/audioMuteStore';
import { SABER_SOUNDS, SOUND_EVENTS, type SoundEvent } from './audioCatalog';

/** The font's sounds, sorted by what plays them on the saber. */
export function sortSounds(sounds: readonly FontSound[]) {
  const played = new Set(SOUND_EVENTS.flatMap((e) => (e.parts ?? [e.main]).flatMap((part) => soundsFor(sounds, part)?.sounds ?? [])));
  const named = (names: readonly string[], among: readonly FontSound[]) =>
    among.filter(({ file }) => names.includes(placeSound(file.path).name ?? ''));

  const events = SOUND_EVENTS.map((event) => {
    const plays = soundsFor(sounds, event.main);
    const instead = plays && !event.names.includes(plays.name) ? SOUND_EVENTS.find((e) => e.names.includes(plays.name)) : undefined;
    return { event, files: named(event.names, [...played]), plays: plays !== null, instead };
  });
  const saber = SABER_SOUNDS.map(({ label, names }) => ({ label, files: named(names, sounds) })).filter((s) => s.files.length > 0);
  const listed = new Set([...events, ...saber].flatMap((e) => e.files));
  return { events, saber, others: sounds.filter((s) => !listed.has(s)) };
}

const chip = 'min-h-[28px] rounded-interactive border px-2 text-ui-xs font-mono transition-colors';
const quiet = 'border-border-subtle bg-bg-deep text-text-secondary hover:border-accent hover:text-text-primary';
const active = 'border-accent bg-accent-dim text-accent';
const card = 'space-y-1.5 rounded-panel border border-border-subtle bg-bg-surface p-3';

/** Every sound of the open font, under what plays it, to listen to. */
export function FontSounds({ onSwings }: { onSwings: () => void }) {
  const sounds = useAudioFontStore((s) => s.sounds);
  const [file, setFile] = useState<FontSound | null>(null);
  const [holding, setHolding] = useState<string | null>(null);

  // Leaving the page or opening another font ends what plays.
  useEffect(
    () => () => {
      stopListening();
      setFile(null);
      setHolding((effect) => {
        if (effect) releaseEffect(effect);
        return null;
      });
    },
    [sounds],
  );

  if (sounds.length === 0) return null;
  const { events, saber, others } = sortSounds(sounds);

  const press = (sound: FontSound) => {
    stopListening();
    if (sound === file) return setFile(null);
    setFile(sound);
    listenTo(sound, () => setFile(null));
  };
  const act = ({ effect, lasts }: SoundEvent) => {
    if (!effect) return;
    useAudioMuteStore.getState().setMuted(false);
    if (holding) releaseEffect(holding);
    setHolding(lasts && holding !== effect ? effect : null);
    if (holding !== effect) playEffect(effect);
  };

  const chips = (files: readonly FontSound[]) =>
    files.length > 0 && (
      <ul className="flex flex-wrap gap-1">
        {files.map((sound) => {
          const on = sound === file;
          return (
            <li key={sound.file.path}>
              <button
                type="button"
                aria-label={`${on ? 'Stop' : 'Play'} ${sound.file.name}`}
                onClick={() => press(sound)}
                className={`${chip} ${on ? active : quiet}`}
              >
                <span aria-hidden="true">{on ? '■' : '▶'}</span> {sound.file.name.replace(/\.wav$/i, '')}
              </button>
            </li>
          );
        })}
      </ul>
    );

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] items-start gap-2">
      {events.map(({ event, files, plays, instead }) => (
        <section key={event.id} aria-label={event.label} className={card}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-ui-sm font-semibold text-text-primary">{event.label}</h4>
            {event.effect && plays && (
              <button
                type="button"
                onClick={() => act(event)}
                aria-pressed={event.lasts ? holding === event.effect : undefined}
                aria-label={`${holding === event.effect ? 'End' : 'Hear'} ${event.label}`}
                title={event.lasts ? 'Plays it as the saber does: the beginning, then on and on until you press End' : 'Plays one of them, as the saber does'}
                className={`${chip} font-sans ${holding === event.effect ? active : quiet}`}
              >
                {holding === event.effect ? 'End' : 'Hear it'}
              </button>
            )}
            {event.id === 'smooth' && plays && (
              <button type="button" onClick={onSwings} className={`${chip} font-sans ${quiet}`}>
                Try a swing
              </button>
            )}
          </div>
          <p className="text-ui-xs text-text-secondary">{event.when}</p>
          {chips(files)}
          {!plays && <p className="text-ui-xs text-text-primary">{event.without}</p>}
          {instead && (
            <p className="text-ui-xs text-text-primary">This font has none. The saber plays {instead.label} in its place.</p>
          )}
        </section>
      ))}
      {saber.length > 0 && (
        <section aria-label="The saber itself" className={card}>
          <h4 className="text-ui-sm font-semibold text-text-primary">The saber itself</h4>
          {saber.map(({ label, files }) => (
            <div key={label} className="space-y-1">
              <p className="text-ui-xs text-text-secondary">{label}</p>
              {chips(files)}
            </div>
          ))}
        </section>
      )}
      {others.length > 0 && (
        <section aria-label="Other files" className={card}>
          <h4 className="text-ui-sm font-semibold text-text-primary">Other files</h4>
          <p className="text-ui-xs text-text-secondary">
            Your saber plays these only with extra settings, or not at all: because of their name, or because the font has better ones for
            the same thing.
          </p>
          {chips(others)}
        </section>
      )}
    </div>
  );
}
