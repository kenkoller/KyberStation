'use client';

import { useEffect, useRef, useState } from 'react';
import { useMissingRecordings, useNameRecorder, type NameRecorder } from '@/hooks/useNameRecorder';
import { loadNameRecording } from '@/lib/fontDB';
import { NAME_SOURCES, type NameSource } from '@/lib/nameSources';
import { setSayNames, setSpokenName, useSaberList } from '@/lib/saberList';
import type { CardPresetEntry } from '@/stores/saberProfileStore';

const BUTTON = 'inline-flex min-h-7 items-center rounded-interactive border border-border-subtle px-2 text-ui-xs text-text-secondary hover:border-border-light hover:text-text-primary disabled:opacity-40';
const STRONG = 'inline-flex min-h-7 items-center rounded-interactive border border-accent-border bg-accent-dim px-2.5 text-ui-xs font-medium text-accent hover:border-accent';

/** Other boards number their sounds and have no name to say. */
const saysNames = (boardType: string | undefined) => /^Proffie\b/.test(boardType ?? '');

export interface SpokenNames {
  recorder: NameRecorder;
  missing: ReadonlySet<string>;
}

/** What the rows need to record names, or null while the option is off. */
export function useSpokenNames(): SpokenNames | null {
  const { entries, boardType, sayNames } = useSaberList();
  const recorder = useNameRecorder();
  const missing = useMissingRecordings(entries);
  return sayNames && saysNames(boardType) ? { recorder, missing } : null;
}

/** The option for the whole list. */
export function SayNamesOption({ missing }: { missing?: ReadonlySet<string> }) {
  const { entries, boardType, sayNames } = useSaberList();
  if (entries.length === 0 || !saysNames(boardType)) return null;
  const count = entries.filter((e) => e.spokenName && !missing?.has(e.spokenName.recording)).length;
  return (
    <div data-help="spoken-names" className="rounded-interactive border border-border-subtle px-2.5 py-1.5 text-left">
      <label className="flex min-h-7 cursor-pointer items-center gap-2 text-ui-sm text-text-primary">
        <input type="checkbox" checked={sayNames} onChange={(e) => setSayNames(e.target.checked)} className="h-3.5 w-3.5 shrink-0 accent-accent" />
        Say the name of each preset
      </label>
      <p className="pl-[22px] text-ui-xs text-text-muted">
        {!sayNames
          ? 'Your saber plays a recording of the name when you switch presets.'
          : count === 0
            ? 'Record a name for each preset below. Until then, your saber plays the sound of the font when you switch.'
            : count < entries.length
              ? `${count} of ${entries.length} presets ${count === 1 ? 'has' : 'have'} a recording. The others play the sound of their font.`
              : 'Every preset has its recording.'}
        {sayNames && ' The recordings are kept in this browser, and go on the card with the SD card files. Not tried on a saber from this app yet.'}
      </p>
    </div>
  );
}

const seconds = (s: number) => `${s.toFixed(1)} s`;

/** The recording of one preset, under its name in the list. */
export function SpokenNameLine({ entry, names: { recorder, missing } }: { entry: CardPresetEntry; names: SpokenNames }) {
  const { presetName: name, spokenName } = entry;
  const step = recorder.stepOf(entry.id);
  const line = useRef<HTMLDivElement>(null);
  const busy = step?.is === 'recording' || step?.is === 'working' || step?.is === 'asking';
  const wasBusy = useRef(false);
  // Stop is gone once it has been pressed. Whoever uses the keys goes on from here.
  useEffect(() => {
    if (wasBusy.current && !busy && document.activeElement === document.body) line.current?.querySelector('button')?.focus();
    wasBusy.current = busy;
  }, [busy]);

  const gone = spokenName !== undefined && missing.has(spokenName.recording);
  const sources = NAME_SOURCES.filter((s) => s.available());
  const button = (source: NameSource) => {
    const label = (spokenName && source.again) || source.label;
    return (
      <button key={source.id} type="button" className={BUTTON} aria-label={`${label}: ${name}`} title={source.hint} onClick={() => {
          silence();
          recorder.start(entry, source);
        }}>
        {label}
      </button>
    );
  };

  return (
    <div
      ref={line}
      data-help="spoken-names"
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !busy) return;
        // Only the recording ends, not the window around it.
        e.stopPropagation();
        recorder.cancel();
      }}
      className="flex w-full flex-wrap items-center gap-1.5 pb-1 text-ui-xs text-text-muted sm:pl-[140px]"
    >
      {step?.is === 'asking' && <span className="min-h-7 content-center">Allow the microphone in your browser…</span>}
      {step?.is === 'working' && <span className="min-h-7 content-center">Getting it ready…</span>}
      {step?.is === 'recording' && (
        <>
          <button type="button" autoFocus className={STRONG} onClick={recorder.stop}>
            <span aria-hidden="true" className="mr-1.5 h-2.5 w-2.5 bg-current" />
            Stop
          </button>
          <button type="button" className={BUTTON} onClick={recorder.cancel}>Cancel</button>
          <span>Say “{name}”, then press Stop. <Clock since={step.since} /></span>
        </>
      )}
      {!busy && (
        <>
          {spokenName && !gone && <PlayButton key={spokenName.recording} recording={spokenName.recording} name={name} seconds={spokenName.seconds} />}
          {sources.map(button)}
          {spokenName && (
            <button type="button" className={BUTTON} aria-label={`Remove the recording: ${name}`} title="Your saber plays the sound of the font again" onClick={() => setSpokenName(entry.id, undefined)}>
              Remove
            </button>
          )}
          {gone && <span className="text-text-primary">The recording isn’t in this browser. Record it again.</span>}
          {spokenName && !gone && spokenName.says !== name && <span className="text-text-primary">Recorded when this was called “{spokenName.says}”.</span>}
        </>
      )}
      <span role="status" className={step?.is === 'said' ? `basis-full ${step.wrong ? 'text-text-primary' : ''}` : 'sr-only'}>
        {step?.is === 'said' ? step.text : step?.is === 'recording' ? `Recording. Say ${name}, then press Stop.` : ''}
      </span>
    </div>
  );
}

function Clock({ since }: { since: number }) {
  const [now, setNow] = useState(since);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, []);
  return <span aria-hidden="true" className="tabular-nums">{seconds((now - since) / 1000)}</span>;
}

/** The one that plays now. Another one, or a recording, ends it. */
let playing: HTMLAudioElement | null = null;
const silence = () => playing?.pause();

function PlayButton({ recording, name, seconds: length }: { recording: string; name: string; seconds: number }) {
  const [on, setOn] = useState(false);
  const here = useRef(false);
  const mine = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      mine.current?.pause();
    };
  }, []);

  const play = async () => {
    silence();
    const sound = await loadNameRecording(recording).catch(() => null);
    if (!sound || !here.current) return;
    const url = URL.createObjectURL(new Blob([sound], { type: 'audio/wav' }));
    const audio = new Audio(url);
    const end = () => {
      URL.revokeObjectURL(url);
      if (playing === audio) playing = null;
      if (mine.current === audio) mine.current = null;
      setOn(false);
    };
    // At its end it pauses, too.
    audio.onpause = end;
    audio.onerror = end;
    playing = audio;
    mine.current = audio;
    setOn(true);
    await audio.play().catch(end);
  };
  return (
    <button type="button" className={BUTTON} aria-label={`${on ? 'Stop' : 'Play'}: ${name}`} onClick={() => (on ? mine.current?.pause() : void play())}>
      <span aria-hidden="true" className="mr-1.5">{on ? '■' : '▶'}</span>
      {on ? 'Stop' : 'Play'}
      {length > 0 && <span className="ml-1.5 tabular-nums text-text-muted">{seconds(length)}</span>}
    </button>
  );
}
