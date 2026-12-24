'use client';

import { useEffect, useRef, useState } from 'react';
import { insideFont, placeSound, soundsFor, type FontSound } from '@kyberstation/sound';
import { listenTo, pickSound, playEffect, releaseEffect, stopListening, unpickSound } from '@/lib/audioEngineSingleton';
import { useAudioFontStore } from '@/stores/audioFontStore';
import { useAudioMuteStore } from '@/stores/audioMuteStore';
import { useFontExtrasStore } from '@/stores/fontExtrasStore';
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

/** Smooth swings come in pairs that are made for each other, so those stay. */
const canPick = (event: SoundEvent) => event.id !== 'smooth';

/** A sound of your choice for one effect: another one of the font, or a file. */
function OwnChoice({ event, onDone }: { event: SoundEvent; onDone: () => void }) {
  const ownSounds = useAudioFontStore((s) => s.ownSounds);
  const [state, setState] = useState<'pick' | 'busy' | 'failed'>('pick');
  const input = useRef<HTMLInputElement>(null);
  const { events, saber, others } = sortSounds(ownSounds);
  const groups = [...events.map(({ event: e, files }) => ({ label: e.label, files })), ...saber, { label: 'Other files', files: others }];

  const use = async (sound: FontSound | File | undefined) => {
    if (!sound) return;
    setState('busy');
    if (await pickSound(event.main, sound)) onDone();
    else setState('failed');
  };
  return (
    <div className="space-y-1.5 border-t border-border-subtle pt-2">
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={`Sound for ${event.label}`}
          value=""
          disabled={state === 'busy'}
          onChange={(e) => void use(ownSounds.find((s) => s.file.path === e.target.value))}
          className="min-h-[28px] min-w-0 flex-1 rounded-interactive border border-border-subtle bg-bg-deep px-2 text-ui-sm text-text-primary"
        >
          <option value="">{state === 'busy' ? 'One moment…' : 'A sound of this font'}</option>
          {groups.filter((g) => g.files.length > 0).map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.files.map(({ file }) => <option key={file.path} value={file.path}>{file.name.replace(/\.wav$/i, '')}</option>)}
            </optgroup>
          ))}
        </select>
        <button type="button" disabled={state === 'busy'} onClick={() => input.current?.click()} className={`${chip} font-sans ${quiet}`}>
          A file on this computer
        </button>
        <input
          ref={input}
          type="file"
          accept="audio/*,.wav"
          className="hidden"
          aria-label={`File for ${event.label}`}
          onChange={(e) => {
            void use(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
      {state === 'failed' && (
        <p role="alert" className="text-ui-xs text-text-primary">
          That sound can't be read. Try another file, or open the font again.
        </p>
      )}
    </div>
  );
}

/** Every sound of the open font, under what plays it, to listen to. */
export function FontSounds({ onSwings }: { onSwings: () => void }) {
  const sounds = useAudioFontStore((s) => s.sounds);
  const fontName = useAudioFontStore((s) => s.fontName);
  const [file, setFile] = useState<FontSound | null>(null);
  const [holding, setHolding] = useState<string | null>(null);
  const [choosing, setChoosing] = useState<string | null>(null);
  const picks = useFontExtrasStore((s) => (fontName ? s.fonts[fontName.toLowerCase()]?.sounds : undefined));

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

  const chips = (files: readonly FontSound[], label?: string) =>
    files.length > 0 && (
      <ul className="flex flex-wrap gap-1">
        {files.map((sound) => {
          const on = sound === file;
          return (
            <li key={sound.file.path}>
              <button
                type="button"
                aria-label={`${on ? 'Stop' : 'Play'} ${label ?? sound.file.name}`}
                onClick={() => press(sound)}
                className={`${chip} ${on ? active : quiet}`}
              >
                <span aria-hidden="true">{on ? '■' : '▶'}</span> {label ?? sound.file.name.replace(/\.wav$/i, '')}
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
          {picks?.[event.main] ? (
            <>
              {chips(files.filter(({ file: f }) => picks[event.main]!.places.includes(insideFont(f.path))), picks[event.main]!.label)}
              {chips(files.filter(({ file: f }) => !picks[event.main]!.places.includes(insideFont(f.path))))}
              <p className="text-ui-xs text-text-primary">
                Your choice, in place of the font's own. It goes to your saber the next time you write its SD card.
              </p>
            </>
          ) : (
            chips(files)
          )}
          {!plays && <p className="text-ui-xs text-text-primary">{event.without}</p>}
          {instead && (
            <p className="text-ui-xs text-text-primary">This font has none. The saber plays {instead.label} in its place.</p>
          )}
          {canPick(event) && (
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                aria-expanded={choosing === event.id}
                aria-label={`Use another sound for ${event.label}`}
                onClick={() => setChoosing(choosing === event.id ? null : event.id)}
                className={`${chip} font-sans ${quiet}`}
              >
                Use another sound
              </button>
              {picks?.[event.main] && (
                <button
                  type="button"
                  aria-label={`Use the font's own sound for ${event.label}`}
                  onClick={() => void unpickSound(event.main)}
                  className={`${chip} font-sans ${quiet}`}
                >
                  Use the font's own
                </button>
              )}
            </div>
          )}
          {choosing === event.id && <OwnChoice event={event} onDone={() => setChoosing(null)} />}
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
