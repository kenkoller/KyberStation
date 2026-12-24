// @vitest-environment jsdom
// Everything KyberStation plays is a file of the user's own sound font, and the
// one ProffieOS would play. Without a font it is silent.

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as audio from '@/lib/audioEngineSingleton';
import { FontChooser } from '@/components/shared/FontChooser';
import { FontSounds, sortSounds } from '@/components/editor/audio/FontSounds';
import { SOUND_EVENTS } from '@/components/editor/audio/audioCatalog';
import { useSoundSwitch } from '@/hooks/useSoundSwitch';
import { forTheBoard } from '@/lib/soundPicks';
import { useAudioFontStore } from '@/stores/audioFontStore';
import { useAudioMuteStore } from '@/stores/audioMuteStore';
import { useFontExtrasStore } from '@/stores/fontExtrasStore';
import { openFont, recordingContext, soundFont, wav, type Played } from './helpers/soundFont';

const db = vi.hoisted(() => ({
  saved: null as { manifest: unknown; audioData: unknown } | null,
  picked: new Map<string, ArrayBuffer>(),
}));
vi.mock('@/lib/fontDB', async (original) => ({
  ...(await original<object>()),
  saveFontToDB: async (_name: string, manifest: unknown, audioData: unknown) => void (db.saved = { manifest, audioData }),
  loadFontFromDB: async () => db.saved,
  getLastUsedFontName: async () => (db.saved ? 'Test' : null),
  savePickedSound: async (font: string, part: string, data: ArrayBuffer) => void db.picked.set(`${font}/${part}`, data),
  loadPickedSound: async (font: string, part: string) => db.picked.get(`${font}/${part}`) ?? null,
  deletePickedSound: async (font: string, part: string) => void db.picked.delete(`${font}/${part}`),
}));

vi.mock('@/lib/soundPicks', async (original) => ({ ...(await original<object>()), forTheBoard: vi.fn() }));

const FULL = {
  'out1.wav': 1, 'in1.wav': 1, 'pstoff.wav': 1, 'hum.wav': 2, 'clsh1.wav': 1, 'blst1.wav': 1, 'force1.wav': 1, 'stab1.wav': 1,
  'bgnlock.wav': 0.5, 'lockup.wav': 2, 'endlock.wav': 1, 'bgnlb.wav': 0.5, 'lb.wav': 2, 'endlb.wav': 1,
  'bgndrag.wav': 0.5, 'drag.wav': 2, 'enddrag.wav': 1, 'bgnmelt.wav': 0.5, 'melt.wav': 2, 'endmelt.wav': 1,
};

let played: Played[];
const files = () => played.map((p) => p.file);

beforeEach(() => {
  played = [];
  db.saved = null;
  audio.__setAudioContextFactoryForTesting(recordingContext(played));
});
afterEach(() => {
  cleanup();
  audio.__resetAudioEngineForTesting();
  useAudioFontStore.getState().clearFont();
  useAudioMuteStore.getState().setMuted(true);
  vi.useRealTimers();
});

describe('without a font', () => {
  it('plays nothing at all', () => {
    vi.useFakeTimers();
    audio.playIgnition();
    for (const effect of ['clash', 'blast', 'stab', 'force', 'lockup', 'drag', 'melt', 'lightning']) {
      audio.playEffect(effect);
      audio.releaseEffect(effect);
    }
    vi.advanceTimersByTime(2000);
    audio.playRetraction();
    expect(played).toEqual([]);
    expect(audio.isAudioEngineInitialised()).toBe(false);
  });
});

describe('with a font', () => {
  it.each([
    ['clash', ['clsh1.wav']],
    ['blast', ['blst1.wav']],
    ['stab', ['stab1.wav']],
    ['force', ['force1.wav']],
    ['lockup', ['bgnlock.wav', 'lockup.wav', 'endlock.wav']],
    ['drag', ['bgndrag.wav', 'drag.wav', 'enddrag.wav']],
    ['melt', ['bgnmelt.wav', 'melt.wav', 'endmelt.wav']],
    ['lightning', ['bgnlb.wav', 'lb.wav', 'endlb.wav']],
  ])('%s plays its own files', (effect, expected) => {
    openFont(FULL);
    audio.playEffect(effect);
    audio.releaseEffect(effect);
    expect(files()).toEqual(expected);
  });

  it('is silent for an effect the font has no sound for', () => {
    openFont({ 'hum.wav': 1, 'swng1.wav': 1 });
    for (const effect of ['clash', 'blast', 'stab', 'force', 'lockup', 'lightning']) audio.playEffect(effect);
    expect(played).toEqual([]);
  });

  it('turns on with out and then the hum, and off with in and then pstoff', () => {
    vi.useFakeTimers();
    openFont(FULL);
    audio.playIgnition();
    expect(files()).toEqual(['out1.wav']);
    vi.advanceTimersByTime(1000);
    expect(played[1]).toMatchObject({ file: 'hum.wav', loop: true, stopped: false });
    audio.playRetraction();
    expect(played[1].stopped).toBe(true);
    expect(played.slice(2)).toMatchObject([{ file: 'in1.wav', at: 0 }, { file: 'pstoff.wav', at: 1 }]);
  });

  it('starts no hum once the blade has gone out again', () => {
    vi.useFakeTimers();
    openFont(FULL);
    audio.playIgnition();
    vi.advanceTimersByTime(100);
    audio.playRetraction();
    vi.advanceTimersByTime(3000);
    expect(files()).not.toContain('hum.wav');
  });

  it('hums with a font opened while the blade is lit, and changes the hum with the font', () => {
    vi.useFakeTimers();
    audio.playIgnition();
    openFont(FULL);
    audio.ensureAudioEngineInit();
    expect(files()).toContain('hum.wav');
    openFont({ 'humm1.wav': 1 }, 'Other');
    expect(played.find((p) => p.file === 'hum.wav')!.stopped).toBe(true);
    expect(files().at(-1)).toBe('humm1.wav');
    openFont({ 'clsh1.wav': 1 }, 'No hum');
    expect(played.every((p) => p.stopped)).toBe(true);
  });

  it('comes back on the next visit with every file under its own name', async () => {
    const paths = ['Test/clsh/001.wav', 'Test/blst/001.wav', 'Test/hum.wav', 'Test/notes.wav'];
    await audio.loadFont(paths.map(wav));
    await waitFor(() => expect(db.saved).not.toBeNull());
    useAudioFontStore.getState().clearFont();
    audio.__resetAudioEngineForTesting();
    await audio.restoreLastFont();
    expect(useAudioFontStore.getState().fontName).toBe('Test');
    expect(useAudioFontStore.getState().sounds.map((s) => s.file.path).sort()).toEqual([...paths].sort());
  });
});

describe('the sound switch', () => {
  const Switch = () => {
    const sound = useSoundSwitch();
    return (
      <>
        <button title={sound.title} onClick={sound.press}>{sound.label}</button>
        {sound.dialog}
      </>
    );
  };

  it('asks for a font when there is none', async () => {
    useAudioMuteStore.getState().setMuted(false);
    render(<Switch />);
    const button = screen.getByRole('button', { name: 'Sound off' });
    expect(button.title).toBe('Choose a sound font from your computer to hear it');
    fireEvent.click(button);
    expect(await screen.findByRole('button', { name: 'Choose a font folder' })).toBeTruthy();
  });

  it('turns the sound on and off with one', () => {
    openFont(FULL);
    render(<Switch />);
    fireEvent.click(screen.getByRole('button', { name: 'Sound off' }));
    expect(useAudioMuteStore.getState().muted).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Sound on' }));
    expect(useAudioMuteStore.getState().muted).toBe(true);
  });
});

describe('choosing a font', () => {
  const pick = (paths: string[]) => fireEvent.change(screen.getByLabelText('Sound font folder'), { target: { files: paths.map(wav) } });

  it('opens it, turns the sound on and says so', async () => {
    const onOpened = vi.fn();
    render(<FontChooser onOpened={onOpened} />);
    pick(['Vader/hum.wav', 'Vader/clsh1.wav']);
    await waitFor(() => expect(onOpened).toHaveBeenCalled());
    expect(useAudioFontStore.getState().fontName).toBe('Vader');
    expect(useAudioMuteStore.getState().muted).toBe(false);
  });

  it('lets the user pick one from a folder with several', async () => {
    render(<FontChooser />);
    pick(['Fonts/Vader/hum.wav', 'Fonts/Luke/hum.wav']);
    fireEvent.click(await screen.findByRole('button', { name: 'Luke' }));
    await waitFor(() => expect(useAudioFontStore.getState().fontName).toBe('Luke'));
    expect(useAudioFontStore.getState().sounds).toHaveLength(1);
  });

  it('says what to look for when there is no font in the folder', () => {
    render(<FontChooser />);
    pick(['Music/song.wav']);
    expect(screen.getByRole('alert').textContent).toMatch(/No sound font in there/);
  });
});

describe('the list of sounds', () => {
  it('shows every file exactly once', () => {
    const sounds = soundFont({ ...FULL, 'clash1.wav': 1, 'spin1.wav': 1, 'boot.wav': 1, 'mystery.wav': 1, 'swingl1.wav': 1, 'swingh1.wav': 1, 'swng1.wav': 1 });
    const { events, saber, others } = sortSounds(sounds);
    const listed = [...events, ...saber].flatMap((e) => e.files).concat(others);
    expect(listed).toHaveLength(sounds.length);
    expect(new Set(listed).size).toBe(sounds.length);
    expect(others.map((s) => s.file.name).sort()).toEqual(['clash1.wav', 'mystery.wav', 'spin1.wav']);
  });

  it('plays a file when pressed and turns the sound on', () => {
    openFont(FULL);
    render(<FontSounds onSwings={() => {}} />);
    fireEvent.click(within(screen.getByRole('region', { name: 'Clash' })).getByRole('button', { name: 'Play clsh1.wav' }));
    expect(files()).toEqual(['clsh1.wav']);
    expect(useAudioMuteStore.getState().muted).toBe(false);
    expect(screen.getByRole('button', { name: 'Stop clsh1.wav' })).toBeTruthy();
  });

  it('says what the saber does without a sound', () => {
    openFont({ 'hum.wav': 1, 'clsh1.wav': 1, 'lockup.wav': 1 });
    render(<FontSounds onSwings={() => {}} />);
    const section = (name: string) => screen.getByRole('region', { name }).textContent;
    expect(section('Stab')).toMatch(/plays Clash in its place/);
    expect(section('Melt')).toMatch(/plays Lockup in its place/);
    expect(section('Force')).toMatch(/Force is silent/);
    for (const { label } of SOUND_EVENTS) expect(section(label)).toBeTruthy();
  });

  it('holds a lockup until End is pressed', () => {
    openFont(FULL);
    render(<FontSounds onSwings={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Hear Lockup' }));
    expect(files()).toEqual(['bgnlock.wav', 'lockup.wav']);
    fireEvent.click(screen.getByRole('button', { name: 'End Lockup' }));
    expect(files().at(-1)).toBe('endlock.wav');
  });
});

describe('a sound of your choice for an effect', () => {
  // The file says which one it is, and so does what is decoded from it.
  const tone = (name: string) => {
    const bytes = new TextEncoder().encode(name).buffer as ArrayBuffer;
    return Object.defineProperties(new File(['x'], name.split('/').pop()!), {
      webkitRelativePath: { value: name },
      arrayBuffer: { value: async () => bytes },
    });
  };
  const open = () => audio.loadFont(['Test/hum.wav', 'Test/clsh1.wav', 'Test/clsh2.wav', 'Test/blst1.wav'].map(tone));
  const clash = () => within(screen.getByRole('region', { name: 'Clash' }));
  const picks = () => useFontExtrasStore.getState().fonts.test?.sounds;

  beforeEach(() => {
    db.picked.clear();
    useFontExtrasStore.setState({ fonts: {} });
    const Recording = recordingContext(played);
    class Decoding extends Recording {
      decodeAudioData = async (data: ArrayBuffer) =>
        ({ duration: 1, name: new TextDecoder().decode(data).split('/').pop() }) as unknown as AudioBuffer;
    }
    audio.__setAudioContextFactoryForTesting(Decoding);
    vi.mocked(forTheBoard).mockImplementation(async (data) => data);
  });

  it('plays in place of all the font has, and the font’s own come back', async () => {
    await open();
    render(<FontSounds onSwings={() => {}} />);
    fireEvent.click(clash().getByRole('button', { name: 'Use another sound for Clash' }));
    fireEvent.change(clash().getByLabelText('Sound for Clash'), { target: { value: 'Test/blst1.wav' } });
    expect(await clash().findByText(/Your choice/)).toBeTruthy();
    expect(picks()).toEqual({ clash: { label: 'blst1', places: ['clsh1.wav', 'clsh2.wav'] } });
    expect(clash().getByRole('button', { name: 'Play blst1' })).toBeTruthy();
    for (let i = 0; i < 6; i++) audio.playEffect('clash');
    expect(new Set(files())).toEqual(new Set(['blst1.wav']));

    played.length = 0;
    fireEvent.click(clash().getByRole('button', { name: 'Use the font\'s own sound for Clash' }));
    await waitFor(() => expect(clash().queryByText(/Your choice/)).toBeNull());
    await waitFor(() => expect(clash().getByRole('button', { name: 'Play clsh2.wav' })).toBeTruthy());
    for (let i = 0; i < 20; i++) audio.playEffect('clash');
    expect(new Set(files())).toEqual(new Set(['clsh1.wav', 'clsh2.wav']));
    expect(db.picked.size).toBe(0);
  });

  it('can be a file, also for an effect the font has nothing for', async () => {
    await open();
    expect(await audio.pickSound('force', tone('Boom.mp3'))).toBe(true);
    expect(picks()).toEqual({ force: { label: 'Boom', places: ['force01.wav'] } });
    audio.playEffect('force');
    expect(files()).toEqual(['Boom.mp3']);
  });

  it('is still there on the next visit, unless the browser has lost the file', async () => {
    await open();
    await audio.pickSound('clash', tone('Boom.wav'));
    const visit = async () => {
      audio.__resetAudioEngineForTesting();
      useAudioFontStore.getState().clearFont();
      played.length = 0;
      await audio.restoreLastFont();
      audio.playEffect('clash');
      return files()[0];
    };
    expect(await visit()).toBe('Boom.wav');
    db.picked.clear();
    expect(await visit()).toMatch(/^clsh/);
    expect(picks()).toEqual({});
  });

  it('says so when a file can’t be read, and keeps the font’s own', async () => {
    await open();
    vi.mocked(forTheBoard).mockRejectedValue(new Error('not a sound'));
    render(<FontSounds onSwings={() => {}} />);
    fireEvent.click(clash().getByRole('button', { name: 'Use another sound for Clash' }));
    fireEvent.change(clash().getByLabelText('File for Clash'), { target: { files: [tone('notes.txt')] } });
    expect((await clash().findByRole('alert')).textContent).toContain('can\'t be read');
    expect(picks()).toBeUndefined();
  });
});
