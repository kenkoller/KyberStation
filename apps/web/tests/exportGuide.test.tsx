// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/toastManager', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/components/editor/CardWriter', () => ({
  CardWriter: ({ startOn }: { startOn?: string }) => <div data-testid="card-writer">{startOn ?? 'own choice'}</div>,
}));

import { all } from '@kyberstation/hardware-profiles';
import { ExportFlow } from '@/components/editor/output/ExportFlow';
import { ALL_SABERS, describeWay, recommendedWay, SABERS, stepsFor } from '@/lib/saberPaths';
import { useBladeStore } from '@/stores/bladeStore';
import { useChassisPickerStore } from '@/stores/chassisPickerStore';
import { usePresetListStore } from '@/stores/presetListStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const profiles = () => useSaberProfileStore.getState();

let file: Blob | undefined;
const downloaded = () =>
  new Promise<string>((done) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.readAsText(file!);
  });

beforeEach(() => {
  localStorage.clear();
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  usePresetListStore.getState().clearList();
  file = undefined;
  URL.createObjectURL = vi.fn((b: Blob) => ((file = b), 'blob:x')) as never;
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  Object.defineProperty(window, 'showDirectoryPicker', { value: vi.fn(), configurable: true });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useChassisPickerStore.getState().close();
  delete (window as { showDirectoryPicker?: unknown }).showDirectoryPicker;
});

describe('ExportGuide', () => {
  it('asks first, and shows no steps until it knows the saber', () => {
    render(<ExportFlow />);
    const question = screen.getByRole('group', { name: 'What do you have?' });
    expect(within(question).getAllByRole('button').map((b) => b.textContent)).toEqual(ALL_SABERS.map((s) => s.name));
    expect(screen.queryByText('Recommended')).toBeNull();
  });

  it('V3.9-BT: the SD card, and the saber is only remembered when acting on it', () => {
    render(<ExportFlow />);
    press('89sabers V3.9-BT');
    expect(screen.getByRole('region', { name: 'Copy your blade to the SD card' })).toBeTruthy();
    expect(screen.getAllByText('Recommended')).toHaveLength(1);
    expect(profiles().profiles).toHaveLength(0);

    press('Open the SD card page');
    expect(profiles().getActiveProfile()?.hardwareProfileId).toBe('89sabers-v3.9-bt');
    expect(screen.getByTestId('card-writer').textContent).toBe('proffie_runtime');

    press('← Back to the steps');
    expect(screen.getByRole('button', { name: '89sabers V3.9-BT' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('V3.9: download config.h, back up, build, install the .dfu, in that order', async () => {
    render(<ExportFlow />);
    press('89sabers V3.9');
    const steps = screen.getAllByRole('listitem').map((li) => li.textContent ?? '');
    const at = (text: RegExp) => steps.findIndex((s) => text.test(s));
    expect(at(/^Download config\.h/)).toBe(0);
    expect(at(/^Back up/)).toBeLessThan(at(/^Build/));
    expect(at(/^Build/)).toBeLessThan(at(/ends in \.dfu/));

    press('Download config.h');
    expect(await downloaded()).toContain('Preset presets[]');
  });

  it('puts every preset on the list into config.h', async () => {
    const { config } = useBladeStore.getState();
    for (const presetName of ['One', 'Two']) {
      usePresetListStore.getState().addEntry({ presetName, fontName: presetName, config });
    }
    render(<ExportFlow />);
    press('89sabers V3.9');
    expect(screen.getByText(/Holds the 2 presets on your list: One, Two\./)).toBeTruthy();
    press('Download config.h');
    const text = await downloaded();
    expect(text).toContain('"One"');
    expect(text).toContain('"Two"');
  });

  it('offers the other way without calling it recommended', () => {
    render(<ExportFlow />);
    press('89sabers V3.9-BT');
    press(/^Build new software for your saber/);
    expect(screen.queryByText('Recommended')).toBeNull();
    expect(screen.getByRole('button', { name: 'Download config.h' })).toBeTruthy();
    press(/^Back to the recommended way/);
    expect(screen.getByText('Recommended')).toBeTruthy();
  });

  it('another shop: opens the saber list to paste its config.h', () => {
    const leave = vi.fn();
    render(<ExportFlow onLeave={leave} />);
    press('A Proffie saber from another shop');
    press('Open the saber list');
    expect(leave).toHaveBeenCalled();
    expect(useChassisPickerStore.getState().isOpen).toBe(true);
  });

  it("says so when the browser can't write to cards", () => {
    delete (window as { showDirectoryPicker?: unknown }).showDirectoryPicker;
    render(<ExportFlow />);
    press('89sabers V3.9-BT');
    expect(screen.getByRole('note').textContent).toMatch(/can't write to SD cards/);
    expect(screen.queryByRole('button', { name: 'Open the SD card page' })).toBeNull();
  });
});

describe('saberPaths', () => {
  const { config } = useBladeStore.getState();

  it('recommends what the hardware profile does', () => {
    expect(recommendedWay('89sabers-v3.9-bt', null)).toBe('sd-card');
    expect(recommendedWay('89sabers-v3.9', null)).toBe('software');
    expect(recommendedWay('stock-proffieboard-v3', null)).toBe('software');
    expect(recommendedWay('shop-proffieboard', null)).toBe('paste-config');
    expect(recommendedWay('xenopixel', null)).toBe('xenopixel');
    expect(recommendedWay('other-board', null)).toBe('notes');
  });

  it('uses a pasted config.h once there is one', () => {
    const saber = profiles().assignChassis('custom-paste', 'My shop');
    expect(recommendedWay('shop-proffieboard', profiles().getActiveProfile())).toBe('paste-config');
    profiles().updateProfile(saber.id, { customPasteConfig: '#ifdef CONFIG_TOP' });
    expect(recommendedWay('shop-proffieboard', profiles().getActiveProfile())).toBe('software');
  });

  it('claims new software is tested only on the two sabers it was tested on', () => {
    const tested = [...SABERS, ...ALL_SABERS]
      .filter((s) => describeWay('software', s.id, null, config).tested?.yes)
      .map((s) => s.id);
    expect(new Set(tested)).toEqual(new Set(['89sabers-v3.9-bt', '89sabers-v3.9']));
    expect(all().filter((p) => p.customFirmware === 'works').map((p) => p.id).sort()).toEqual([
      '89sabers-v3.9',
      '89sabers-v3.9-bt',
    ]);
  });

  it('claims SD card presets are tested only on the V3.9-BT', () => {
    const tested = ALL_SABERS.filter((s) => describeWay('sd-card', s.id, null, config).tested?.yes);
    expect(tested.map((s) => s.id)).toEqual(['89sabers-v3.9-bt']);
  });

  it('warns about the .iap file in the step that installs', () => {
    expect(stepsFor('software', ['vader']).join(' ')).toMatch(/ends in \.dfu.*\.iap.*won't start/);
  });
});
