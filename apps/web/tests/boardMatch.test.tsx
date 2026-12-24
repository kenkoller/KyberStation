// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/uiSounds', () => ({ playUISound: () => {} }));

import { ALL_PROFILES } from '@kyberstation/hardware-profiles';
import { ExportGuide } from '@/components/editor/output/ExportGuide';
import { ChassisPicker } from '@/components/layout/ChassisPicker';
import { BOARDS, SaberWizard } from '@/components/onboarding/SaberWizard';
import { SaberPanel } from '@/components/simple/SaberPanel';
import { readStoredBoardId } from '@/hooks/useBoardProfile';
import { boardClash, chassisBoard, configBoard } from '@/lib/boardMatch';
import { getBoardProfile } from '@/lib/boardProfiles';
import { buildChassisConfigFile, configPreset, saberChoices } from '@/lib/chassisConfig';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';
import { useChassisPickerStore } from '@/stores/chassisPickerStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

const V3 = '89sabers-v3.9';
const saber = () => useSaberProfileStore.getState().getActiveProfile()!;
const setUp = (boardType: string, chassis?: string) => {
  const profile = useSaberProfileStore.getState().createProfile('Mine', '', boardType);
  useSaberProfileStore.getState().switchProfile(profile.id);
  if (chassis) useSaberProfileStore.getState().updateProfile(profile.id, { hardwareProfileId: chassis });
};
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  useChassisPickerStore.setState({ isOpen: false, reason: 'manual' });
});
afterEach(cleanup);

describe('board and chassis', () => {
  it('knows the board of every chassis from its config.h', () => {
    for (const { id } of ALL_PROFILES) {
      const file = buildChassisConfigFile({ hardwareProfileId: id }, [configPreset(DEFAULT_CONFIG, { fontName: 'a', presetName: 'b' })])!;
      expect(configBoard(file), id).toBe(chassisBoard(id));
    }
  });

  it('objects to a contradiction, and only to one', () => {
    expect(boardClash('Proffie V2', V3)?.version).toBe('V3');
    expect(boardClash('Proffie V3', 'sabertrio-standard')?.version).toBe('V2');
    expect(boardClash('Xenopixel V3', V3)?.version).toBe('V3');
    for (const fine of [['Proffie V3', V3], ['Proffie V2', 'sabertrio-standard'], ['Proffie Clone', V3], ['Proffie V2', 'custom-paste'], ['Proffie V2', undefined]] as const) {
      expect(boardClash(fine[0], fine[1]), fine.join()).toBeNull();
    }
  });

  it('writes a warning on top of a config.h that is made anyway, and nothing otherwise', () => {
    const presets = [configPreset(DEFAULT_CONFIG, { fontName: 'a', presetName: 'b' })];
    setUp('Proffie V3', V3);
    const fine = buildChassisConfigFile(saberChoices(saber()), presets)!;
    expect(fine).not.toMatch(/CHECK YOUR BOARD/);
    useSaberProfileStore.getState().updateProfile(saber().id, { boardType: 'Proffie V2' });
    const warned = buildChassisConfigFile(saberChoices(saber()), presets)!;
    expect(warned).toMatch(/^\/\/ CHECK YOUR BOARD FIRST\. .*Proffie V2.*Proffieboard V3/);
    expect(warned.endsWith(fine)).toBe(true);
  });
});

describe('where it is chosen and where the file is taken', () => {
  it('the saber list says so, and saving settles it', () => {
    setUp('Proffie V2');
    useChassisPickerStore.setState({ isOpen: true });
    render(<ChassisPicker />);
    expect(screen.queryByRole('alert')).toBeNull();
    press(/89SABERS · V3\.9(?!-BT)/);
    expect(screen.getByRole('alert').textContent).toMatch(/down as a Proffie V2.*has a Proffieboard V3/);
    press('It has a V3. Save');
    expect(saber()).toMatchObject({ boardType: 'Proffie V3', hardwareProfileId: V3 });
  });

  it('the wizard sets the board of the saber and the one the pages show', () => {
    for (const b of BOARDS) if (b.profileId) expect(getBoardProfile(b.profileId), b.label).toBeTruthy();
    render(<SaberWizard open onClose={() => {}} />);
    press(/^Proffie V2/);
    press(/Continue/);
    press(/^Jedi/);
    press(/Obi-Wan Blue/);
    press(/^Glitchy/);
    press('Create saber');
    expect(saber().boardType).toBe('Proffie V2');
    expect(readStoredBoardId()).toBe('proffie-v2.2');
  });

  it('a new saber gets the board of its chassis', () => {
    expect(useSaberProfileStore.getState().assignChassis('sabertrio-standard', 'Trio').boardType).toBe('Proffie V2');
  });

  it('Advanced gives no config.h until it is settled', () => {
    setUp('Proffie V2');
    render(<ExportGuide picked={V3} onPick={() => {}} onOpen={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Download config.h' })).toBeNull();
    press('It has a V3');
    expect(screen.getByRole('button', { name: 'Download config.h' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('nor does Simple', () => {
    setUp('Proffie V2', V3);
    render(<SaberPanel />);
    const download = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Download the file' });
    expect(download().disabled).toBe(true);
    press('It has a V3');
    expect(download().disabled).toBe(false);
  });
});
