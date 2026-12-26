// @vitest-environment jsdom
// From the button to a saber that says it runs the new software, with a
// pretend saber on the cable.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { createMemoryDirectory } from '../fixtures/runtimePresets/memoryDirectoryHandle';
import { soundsFor } from '@/lib/install/sounds';
import { askSaber } from '@/lib/install/saberTalk';
import { PretendSaber, software } from './pretendSaber';

const kept = vi.hoisted(() => new Map<string, { saber: string; data: ArrayBuffer; savedAt: number }>());
vi.mock('@/lib/fontDB', () => ({
  loadSaberBackup: async (saber: string) => kept.get(saber) ?? null,
  saveSaberBackup: async (saber: string, data: ArrayBuffer) => void kept.set(saber, { saber, data, savedAt: 1 }),
  lastSaberBackup: async () => (kept.size ? 1 : null),
  loadNameRecording: async () => new Uint8Array([1, 2, 3]).buffer,
}));
const saved = vi.hoisted(() => [] as string[]);
vi.mock('@/lib/saveFile', () => ({ saveFile: (_: unknown, name: string) => void saved.push(name) }));

import { PATIENCE, useInstallStore, type InstallJob } from '@/stores/installStore';

Object.assign(PATIENCE, { lookEvery: 5, updateMode: 40, restart: 40 });

const OLD = 'Dec 24 2026 10:00:00';
const NEW = 'Dec 25 2026 14:14:21';
const start = useInstallStore.getState();
const store = () => useInstallStore.getState();

let saber: PretendSaber;
let builder: ReturnType<typeof vi.fn>;
const job: InstallJob = {
  designs: [{ presetName: 'Darth Vader', fontName: 'Vader_KP_R1', config: DEFAULT_CONFIG }],
  makeFile: (designs) => designs.map((d) => d.fontName).join('\n'),
};

function plugIn(pretend: PretendSaber) {
  saber = pretend;
  vi.stubGlobal('navigator', pretend.navigator);
}

/** Every state the page went through, once each in a row. */
function watch(): string[] {
  const seen: string[] = [];
  useInstallStore.subscribe(({ state }) => {
    const name = state.at === 'working' ? state.step : state.at;
    if (seen.at(-1) !== name) seen.push(name);
  });
  return seen;
}
const until = (at: string) => vi.waitFor(() => expect(store().state.at).toBe(at), { timeout: 8000, interval: 10 });

beforeEach(() => {
  kept.clear();
  saved.length = 0;
  useInstallStore.setState(start, true);
  builder = vi.fn(async () => new Response(software(NEW) as BodyInit));
  vi.stubGlobal('fetch', builder);
  plugIn(new PretendSaber(OLD));
});
afterEach(() => {
  store().stop();
  vi.unstubAllGlobals();
});

describe('finding the saber', () => {
  it('asks for it once, and lets it tell about itself', async () => {
    await store().look();
    expect(store().saber).toBeNull();
    await store().connect();
    expect(store().saber).toEqual({
      mode: 'on',
      facts: { software: 'v7.12', installed: OLD, sounds: ['Ahsoka_KP', 'Rey', 'Vader_KP_R1'], common: false, names: [] },
    });

    // Next time nobody has to be asked.
    useInstallStore.setState(start, true);
    await store().look();
    expect(store().saber?.mode).toBe('on');
  });

  it('knows one it has written to, and opens it when nobody has said which saber it is', async () => {
    const { createProfile, updateProfile, switchProfile } = useSaberProfileStore.getState();
    const mine = createProfile('Gray saber');
    updateProfile(mine.id, { hardwareProfileId: '89sabers-v3.9-bt', softwareBuilt: OLD });
    const other = createProfile('Another');
    switchProfile(other.id);
    const inUse = () => useSaberProfileStore.getState().getActiveProfile()!;
    await store().connect();
    expect(inUse().name).toBe('Gray saber');
    expect(inUse().onItsCard?.sounds).toContain('Rey');

    // The user said it is another one: that stays, and what is on the card is kept with the right saber.
    updateProfile(other.id, { hardwareProfileId: '89sabers-v3.9' });
    switchProfile(other.id);
    useInstallStore.setState(start, true);
    await store().look();
    expect(inUse().name).toBe('Another');
    expect(inUse().onItsCard).toBeUndefined();
    useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  });

  it('asks again when a line gets lost', async () => {
    // The first hello, and the first question with its end.
    saber.loses = [1, 3, 4];
    await store().connect();
    expect(store().saber).toMatchObject({ mode: 'on', facts: { installed: OLD } });
    expect(saber.heard[0]).toBe('version');
  });

  it("can't see the sounds while the computer uses the card", async () => {
    saber.cardInUse = true;
    await store().connect();
    expect(store().saber).toMatchObject({ facts: { sounds: null, installed: OLD } });
  });

  it('helps when the list was empty', async () => {
    saber.mode = 'off';
    await store().connect();
    expect(store().saber).toBeNull();
    expect(store().hint).toMatch(/No saber was chosen/);
    expect(store().state.at).toBe('idle');
  });
});

describe('putting it on the saber', () => {
  it('goes all the way with one more click the first time, and none after that', async () => {
    await store().connect();
    const seen = watch();
    const done = store().install(job);
    await until('choose');
    await store().choose();
    await done;

    expect(seen).toEqual(['build', 'update-mode', 'choose', 'update-mode', 'backup', 'write', 'check', 'done']);
    expect(store().state).toEqual({ at: 'done', what: 'installed' });
    expect(store().saber).toMatchObject({ facts: { installed: NEW } });
    expect(builder.mock.calls[0]![1]).toMatchObject({ method: 'POST', body: 'Vader_KP_R1' });
    // The copy is of what was on it before.
    expect(new Uint8Array(kept.get('MOCK0001')!.data).slice(0, 8192)).toEqual(software(OLD));
    expect(saved).toEqual([expect.stringMatching(/^saber-backup-\d{4}-\d\d-\d\d-MOCK0001\.bin$/)]);

    const LATER = 'Dec 26 2026 09:00:00';
    builder.mockImplementation(async () => new Response(software(LATER) as BodyInit));
    seen.length = 0;
    await store().install(job);
    expect(seen).toEqual(['build', 'update-mode', 'write', 'check', 'done']);
    expect(store().saber).toMatchObject({ facts: { installed: LATER } });
    expect(new Uint8Array(kept.get('MOCK0001')!.data).slice(0, 8192)).toEqual(software(OLD));
  });

  it('leaves a saber alone that runs this software already', async () => {
    builder.mockImplementation(async () => new Response(software(OLD) as BodyInit));
    await store().connect();
    await store().install(job);
    expect(store().state).toEqual({ at: 'done', what: 'already' });
    expect(saber.heard).not.toContain('RebootDFU');
  });

  it('starts from update mode too', async () => {
    saber.mode = 'update';
    store().startInUpdateMode();
    const done = store().install(job);
    await until('choose');
    await store().choose();
    // It has never been asked for while it ran, so the page can't see it come back.
    await vi.waitFor(() => expect(store().state).toMatchObject({ step: 'check' }), { timeout: 8000 });
    saber.allowed.serial = true;
    await done;
    expect(store().state).toEqual({ at: 'done', what: 'installed' });
  });

  it('says what the compiler said, before anything happens to the saber', async () => {
    builder.mockImplementation(async () => new Response(JSON.stringify({ problem: 'compile', lines: ['x.h:1: error: y'] }), { status: 422 }));
    await store().connect();
    await store().install(job);
    expect(store().state).toMatchObject({ at: 'trouble', dark: false, trouble: { lines: ['x.h:1: error: y'] } });
    expect(saber.mode).toBe('on');

    builder.mockImplementation(async () => {
      throw new TypeError('Failed to fetch');
    });
    await store().install(job);
    expect(store().state).toMatchObject({ trouble: { title: "What we need for building didn't load" } });
  });

  it('can be stopped while it builds, and leaves the saber as it was', async () => {
    let finish = (_: Response) => {};
    builder.mockImplementation(() => new Promise<Response>((r) => (finish = r)));
    await store().connect();
    const done = store().install(job);
    await vi.waitFor(() => expect(builder).toHaveBeenCalled());
    expect(store().state).toMatchObject({ at: 'working', step: 'build' });
    store().stop();
    expect(store().state.at).not.toBe('working');
    // It comes too late.
    finish(new Response(software(NEW) as BodyInit));
    await done;
    await vi.waitFor(() => expect(store().state).toEqual({ at: 'idle' }));
    expect(saber.heard).not.toContain('RebootDFU');
    expect(saber.mode).toBe('on');
  });

  it('refuses software without its boot block', async () => {
    builder.mockImplementation(async () => new Response(software(NEW).slice(0x400) as BodyInit));
    await store().connect();
    await store().install(job);
    expect(store().state).toMatchObject({ at: 'trouble', dark: false });
    expect(saber.mode).toBe('on');
  });

  it('writes nothing without a copy', async () => {
    plugIn(new PretendSaber(OLD, { readLocked: true }));
    saber.allowed.usb = true;
    await store().connect();
    await store().install(job);
    expect(store().state).toMatchObject({ at: 'trouble', dark: false, trouble: { title: expect.stringMatching(/couldn't copy/) } });
    expect(saber.device.erasedPages.size).toBe(0);
    // It works as before, without a hand on it.
    expect(saber.mode).toBe('on');
  });

  it('refuses a saber with another board', async () => {
    plugIn(new PretendSaber(OLD, { memoryLayoutString: '@Internal Flash  /0x08000000/128*0002Kg' }));
    saber.allowed.usb = true;
    await store().connect();
    await store().install(job);
    expect(store().state).toMatchObject({
      at: 'trouble',
      dark: false,
      trouble: { title: 'This saber has another board than you said', text: expect.stringContaining('has a Proffieboard V2, and this software is for a V3') },
    });
    expect(saber.device.erasedPages.size).toBe(0);
    expect(saber.mode).toBe('on');
  });

  it('adds the folder for shared sounds only when the card has one', async () => {
    saber.folders = { common: { 'hum.wav': 1 } };
    await store().connect();
    void store().install(job);
    await vi.waitFor(() => expect(builder).toHaveBeenCalled());
    expect(builder.mock.calls[0]![1]).toMatchObject({ body: 'Vader_KP_R1;common' });
  });

  it('has the card ejected before the saber restarts, both ways', async () => {
    saber.allowed.usb = true;
    await store().connect();
    saber.cardInUse = true;
    const done = store().install(job);
    await until('eject');
    expect(store().state).toEqual({ at: 'eject', why: 'restart' });
    expect(builder).not.toHaveBeenCalled();
    saber.cardInUse = false;
    await done;
    expect(store().state).toEqual({ at: 'done', what: 'installed' });

    store().stop();
    await vi.waitFor(() => expect(store().saber?.mode).toBe('on'));
    saber.cardInUse = true;
    const back = store().putBack();
    await until('eject');
    saber.cardInUse = false;
    await back;
    expect(store().state).toEqual({ at: 'done', what: 'put-back' });
    expect(saber.tornOff).toBe(false);
  });

  it('goes on without that when there is nothing to eject, and can be stopped', async () => {
    saber.allowed.usb = true;
    await store().connect();
    saber.cardInUse = true;
    const stopped = store().install(job);
    await until('eject');
    store().stop();
    await stopped;
    expect(store().state.at).toBe('idle');
    expect(saber.mode).toBe('on');

    const done = store().install(job);
    await until('eject');
    store().goOn();
    await done;
    expect(store().state).toEqual({ at: 'done', what: 'installed' });
  });

  it('knows that folder from the list of sounds, and never offers it as one', async () => {
    saber.folders = { common: { 'hum.wav': 1 } };
    saber.canDir = false;
    await store().connect();
    expect(store().saber).toMatchObject({ facts: { sounds: ['Ahsoka_KP', 'Rey', 'Vader_KP_R1'], common: true } });
  });

  it('waits for a full card, which took a real saber 10 seconds', async () => {
    const waits: Record<string, number | undefined> = {};
    const ask = async (command: string, waitMs?: number) => {
      waits[command] = waitMs;
      return command === 'version' ? ['v7.12', `installed: ${OLD}`] : [];
    };
    await askSaber({ ask, close: async () => {} });
    expect(waits.list_fonts).toBeGreaterThanOrEqual(30_000);
  });

  it('says it stays dark when the cable comes loose while writing, and can go on from there', async () => {
    plugIn(new PretendSaber(OLD, { failOnDnload: 7 }));
    saber.allowed.usb = true;
    await store().connect();
    await store().install(job);
    expect(store().state).toMatchObject({ at: 'trouble', dark: true });
    expect(store().saber).toMatchObject({ mode: 'update' });
    await store().install(job);
    expect(store().state).toEqual({ at: 'done', what: 'installed' });
  });

  it('waits for a hand when the saber does not start by itself', async () => {
    saber.allowed.usb = true;
    saber.comesBack = false;
    await store().connect();
    const done = store().install(job);
    await until('power');
    saber.mode = 'on';
    await done;
    expect(store().state).toEqual({ at: 'done', what: 'installed' });
  });

  it('notices when the saber starts its old software', async () => {
    saber.allowed.usb = true;
    saber.comesBack = false;
    await store().connect();
    const done = store().install(job);
    await until('power');
    software(OLD).forEach((byte, i) => saber.device.writtenBytes.set(0x08000000 + i, byte));
    saber.mode = 'on';
    await done;
    expect(store().state).toMatchObject({ at: 'trouble', dark: false, trouble: { title: 'Your saber still runs the software it had' } });
  });

  it('can be stopped while it waits for a click', async () => {
    await store().connect();
    const done = store().install(job);
    await until('choose');
    store().stop();
    await done;
    expect(store().state.at).toBe('idle');
    expect(store().saber).toMatchObject({ mode: 'update', facts: { installed: OLD } });
    expect(saber.device.erasedPages.size).toBe(0);
  });

  it('puts back what was on it', async () => {
    saber.allowed.usb = true;
    await store().connect();
    await store().install(job);
    expect(store().saber).toMatchObject({ facts: { installed: NEW } });
    await store().putBack();
    expect(store().state).toEqual({ at: 'done', what: 'put-back' });
    expect(store().saber).toMatchObject({ facts: { installed: OLD } });
  });

  it('remembers what it put on the saber, to know it by, until the old software is back', async () => {
    const { createProfile, switchProfile } = useSaberProfileStore.getState();
    switchProfile(createProfile('Gray saber').id);
    const built = () => useSaberProfileStore.getState().getActiveProfile()!.softwareBuilt;
    saber.allowed.usb = true;
    await store().connect();
    expect(built()).toBeUndefined();
    await store().install(job);
    expect(built()).toBe(NEW);
    await store().putBack();
    expect(built()).toBeUndefined();
    useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  });
});

describe('spoken names', () => {
  const spokenName = { folder: 'KNameab12', recording: 'one', seconds: 1, says: 'Darth Vader' };
  const designs = [{ ...job.designs[0]!, spokenName }];

  beforeEach(() => {
    const profiles = useSaberProfileStore.getState();
    const profile = profiles.createProfile('Mine');
    profiles.switchProfile(profile.id);
    profiles.addCardEntry(profile.id, profile.cardConfigs[0]!.id, { ...designs[0]!, source: { type: 'inline' } });
    saber.allowed.usb = true;
  });

  it('go on the card, and into the software once the saber has seen them', async () => {
    const card = createMemoryDirectory();
    vi.stubGlobal('showDirectoryPicker', async () => card.handle);
    saber.cardInUse = true;
    await store().connect();
    const done = store().putNames(designs);
    await until('eject');
    expect(card.dirs.get('KNameab12')!.files.get('font.wav')).toHaveLength(3);
    saber.folders = { KNameab12: { 'font.wav': 3 } };
    saber.cardInUse = false;
    await done;
    expect(store().state.at).toBe('idle');
    expect(store().saber).toMatchObject({ facts: { names: ['KNameab12'] } });

    await store().install({ ...job, designs });
    expect(builder.mock.calls[0]![1]).toMatchObject({ body: 'KNameab12;Vader_KP_R1' });
  });

  it('are remembered for a saber that has no command to look for them', async () => {
    const card = createMemoryDirectory();
    vi.stubGlobal('showDirectoryPicker', async () => card.handle);
    saber.canDir = false;
    await store().connect();
    expect(store().saber).toMatchObject({ facts: { names: [], common: false } });
    await store().putNames(designs);
    expect(store().saber).toMatchObject({ facts: { names: ['KNameab12'] } });

    // The next visit too, until the recording is another one.
    useInstallStore.setState(start, true);
    await store().look();
    expect(store().saber).toMatchObject({ facts: { names: ['KNameab12'] } });
    const { getActiveProfile, updateProfile } = useSaberProfileStore.getState();
    updateProfile(getActiveProfile()!.id, { onItsCard: { names: [{ folder: 'KNameab12', bytes: 4 }] } });
    await store().look();
    expect(store().saber).toMatchObject({ facts: { names: [] } });
  });

  it('stay out of the software while they are not on the card, or an older one is', async () => {
    for (const folders of [{}, { KNameab12: { 'font.wav': 99 } }] as (typeof saber.folders)[]) {
      saber.folders = folders;
      await store().connect();
      expect(store().saber).toMatchObject({ facts: { names: [] } });
    }
    await store().install({ ...job, designs });
    expect(builder.mock.calls[0]![1]).toMatchObject({ body: 'Vader_KP_R1' });
  });
});

describe('sounds for each preset', () => {
  it('goes by the name that tells them apart, not by "Darth"', () => {
    const onCard = ['Darth_KP', 'Maul', 'Vader'];
    const named = (presetName: string) => ({ presetName, fontName: 'NotThere' });
    expect(soundsFor([named('Darth Vader'), named('Darth Maul')], onCard)).toEqual(['Vader', 'Maul']);
  });
});
