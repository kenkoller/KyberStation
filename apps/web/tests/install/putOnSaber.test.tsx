// @vitest-environment jsdom
// The page with the one button, with a pretend saber on the cable.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';
import { PretendSaber, software } from './pretendSaber';

const kept = vi.hoisted(() => new Map<string, { data: ArrayBuffer }>());
vi.mock('@/lib/fontDB', () => ({
  loadSaberBackup: async (saber: string) => kept.get(saber) ?? null,
  saveSaberBackup: async (saber: string, data: ArrayBuffer) => void kept.set(saber, { data }),
  lastSaberBackup: async () => [...kept.values()][0] ?? null,
  loadNameRecording: async () => new Uint8Array([1, 2, 3]).buffer,
}));
vi.mock('@/lib/saveFile', () => ({ saveFile: () => {} }));

import { PutOnSaber } from '@/components/install/PutOnSaber';
import { queuedDesigns, rememberSaber, type NamedDesign } from '@/lib/saberPaths';
import { SILENCE } from '@/lib/install/saberTalk';
import { SWITCH } from '@/lib/webusb/updateMode';
import { PATIENCE, useInstallStore } from '@/stores/installStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

Object.assign(PATIENCE, { lookEvery: 5, updateMode: 40, restart: 40 });
Object.assign(SWITCH, { signalMs: 1, goneMs: 1, helloMs: 40 });
Object.assign(SILENCE, { answered: 1, unanswered: 5 });

const start = useInstallStore.getState();
const builder = vi.fn(async (_url: string, _request?: RequestInit) => new Response(software('Dec 25 2026 14:14:21') as BodyInit));
let saber: PretendSaber;

const profile = () => useSaberProfileStore.getState().getActiveProfile()!;
function Page({ open }: { open?: NamedDesign[] }) {
  const inUse = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  return <PutOnSaber designs={open ?? queuedDesigns(inUse) ?? []} onUse={() => rememberSaber('89sabers-v3.9-bt')} />;
}
const press = async (name: string | RegExp) => {
  const button = await screen.findByRole('button', { name });
  await act(async () => void fireEvent.click(button));
};
const sentPresets = () => {
  const file = builder.mock.calls.at(-1)![1]!.body as string;
  return [...file.matchAll(/^\s*\{\s*"([^"]+)",/gm)].map((m) => m[1]);
};

beforeEach(() => {
  localStorage.clear();
  kept.clear();
  builder.mockClear();
  useInstallStore.setState(start, true);
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  rememberSaber('89sabers-v3.9-bt');
  const { addCardEntry } = useSaberProfileStore.getState();
  for (const [presetName, fontName] of [['Darth Vader', 'vader'], ['Ahsoka', 'ahsoka_kp'], ['Night Sky', 'night_sky']] as const) {
    addCardEntry(profile().id, profile().cardConfigs[0]!.id, { presetName, fontName, config: DEFAULT_CONFIG, source: { type: 'inline' } });
  }
  saber = new PretendSaber('Dec 24 2026 10:00:00');
  vi.stubGlobal('navigator', saber.navigator);
  vi.stubGlobal('fetch', builder);
});
afterEach(async () => {
  cleanup();
  // An install that is still going would end up in the next test.
  await waitFor(() => expect(useInstallStore.getState().state.at).not.toMatch(/working|connecting/));
  act(() => useInstallStore.getState().stop());
  vi.unstubAllGlobals();
});

describe('putting it on the saber', () => {
  it('goes from the cable to a saber that says it has the presets', async () => {
    render(<Page />);
    await press('Connect my saber');
    await screen.findByText('Your saber is connected.');

    // Every preset has a sound that is really on the card, under its name there.
    const sounds = () => (screen.getAllByRole('combobox') as HTMLSelectElement[]).map((s) => s.value);
    expect(sounds()).toEqual(['Vader_KP_R1', 'Ahsoka_KP', 'Rey']);
    fireEvent.change(screen.getByLabelText('Night Sky'), { target: { value: 'Ahsoka_KP' } });
    expect(sounds()).toEqual(['Vader_KP_R1', 'Ahsoka_KP', 'Ahsoka_KP']);
    await press(/^Light/);

    await press('Put 3 presets on my saber');
    await press('Choose STM32 BOOTLOADER');
    await screen.findByText('Your saber has your 3 presets', { exact: false });

    expect(sentPresets()).toEqual(['Vader_KP_R1', 'Ahsoka_KP', 'Ahsoka_KP']);
    expect(builder.mock.calls.at(-1)![1]!.body).toContain('#define CLASH_THRESHOLD_G 1.5');
    // The list keeps the names, for the next time and the other exports.
    expect(profile().cardConfigs[0]!.entries.map((e) => e.fontName)).toEqual(['Vader_KP_R1', 'Ahsoka_KP', 'Ahsoka_KP']);
  });

  it('finds a saber it knows by itself', async () => {
    saber.allowed.serial = true;
    render(<Page />);
    await screen.findByText('Your saber is connected.');
  });

  it('says which saber it is when it has written to it, and offers that one when another is open', async () => {
    const { createProfile, switchProfile, updateProfile } = useSaberProfileStore.getState();
    const mine = profile().id;
    updateProfile(mine, { name: 'Gray saber', softwareBuilt: 'Dec 24 2026 10:00:00' });
    saber.allowed.serial = true;
    render(<Page />);
    await screen.findByText('Gray saber is connected, with what you put on it before.');

    const other = createProfile('Black saber');
    updateProfile(other.id, { hardwareProfileId: '89sabers-v3.9' });
    act(() => switchProfile(other.id));
    expect(screen.getByRole('note').textContent).toMatch(/^This is Gray saber, and you have Black saber open/);
    await press('Use Gray saber');
    expect(profile().id).toBe(mine);
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('waits for the card while the computer has it open', async () => {
    saber.cardInUse = true;
    saber.allowed.serial = true;
    render(<Page />);
    await screen.findByText(/Eject the card on this computer/);
    expect((screen.getByRole('button', { name: 'Put 3 presets on my saber' }) as HTMLButtonElement).disabled).toBe(true);
    saber.cardInUse = false;
    await waitFor(() => expect(screen.getAllByRole('combobox')).toHaveLength(3), { timeout: 4000 });
  });

  it('lets a saber with its card in use go on when the sounds are known', async () => {
    useSaberProfileStore.getState().updateProfile(profile().id, { onItsCard: { sounds: ['Vader_KP_R1'] } });
    saber.cardInUse = true;
    saber.allowed.serial = true;
    render(<Page />);
    await screen.findByText('Your saber is connected.');
    expect((screen.getByRole('button', { name: 'Put 3 presets on my saber' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('takes the spoken names along, and helps when they did not arrive', async () => {
    const spokenName = { folder: 'KNameab12', recording: 'one', seconds: 1, says: 'My blade' };
    saber.allowed = { serial: true, usb: true };
    saber.refuses = ['full'];
    render(<Page open={[{ presetName: 'My blade', fontName: 'Rey', config: DEFAULT_CONFIG, spokenName }]} />);
    expect(await screen.findByText(/The spoken names go along/)).toBeTruthy();
    await press('Put My blade on my saber');
    expect((await screen.findByRole('alert')).textContent).toMatch(/not on it yet.*don't fit on its card.*font directory not found/);
    await press('Send the names again');
    await screen.findByText(/Unplug the cable and press the ignite button/);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(saber.files.has('KNameab12/font.wav')).toBe(true);
  });

  it('opens the card on the computer for new sounds, and shows them once it is ejected', async () => {
    saber.allowed.serial = true;
    saber.cable = true;
    render(<Page />);
    await press('Open its card on this computer');
    await screen.findByText('Its card opens on this computer now');
    saber.sounds.push('Malgus');
    saber.cardInUse = false;
    await waitFor(() => expect(screen.getAllByRole('option', { name: 'Malgus' })).toHaveLength(3));
  });

  it('has no such button for software that opens the card by itself', async () => {
    saber.allowed.serial = true;
    render(<Page />);
    await screen.findByText('Your saber is connected.');
    expect(screen.queryByRole('button', { name: 'Open its card on this computer' })).toBeNull();
  });

  it('says what Windows needs before the first time', async () => {
    saber.allowed.serial = true;
    vi.stubGlobal('navigator', { ...saber.navigator, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' });
    render(<Page />);
    expect((await screen.findByRole('link', { name: 'Proffieboard setup page' })).closest('p')!.textContent).toMatch(/needs a driver before the first time/);
  });

  it('picks a sound for the open design, which is on no list', async () => {
    saber.allowed.serial = true;
    render(<Page open={[{ presetName: 'My blade', fontName: 'my_blade', config: DEFAULT_CONFIG }]} />);
    const sound = (await screen.findByLabelText('My blade')) as HTMLSelectElement;
    fireEvent.change(sound, { target: { value: 'Rey' } });
    expect(sound.value).toBe('Rey');
    await press('Put My blade on my saber');
    await waitFor(() => expect(builder).toHaveBeenCalled());
    expect(sentPresets()).toEqual(['Rey']);
  });

  it('goes on with a dark saber', async () => {
    saber.mode = 'update';
    render(<Page />);
    await press('It is in update mode');
    expect(screen.getByText(/It will look for folders named vader, ahsoka_kp, night_sky/)).toBeTruthy();
  });

  it('says what went wrong, and offers to try again', async () => {
    builder.mockImplementationOnce(async () => new Response(JSON.stringify({ problem: 'too-big' }), { status: 422 }));
    saber.allowed.serial = true;
    render(<Page />);
    await screen.findByText('Your saber is connected.');
    await press('Put 3 presets on my saber');
    expect((await screen.findByRole('alert')).textContent).toContain('This list is too big for your saber');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('sends other browsers to one that can', () => {
    vi.stubGlobal('navigator', {});
    render(<Page />);
    expect(screen.getByRole('note').textContent).toContain('open it in Chrome or Edge');
  });
});
