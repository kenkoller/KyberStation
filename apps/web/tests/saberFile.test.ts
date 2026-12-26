// @vitest-environment jsdom
// A saber saved on one computer and opened on another, with its spoken names.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/fontDB', async (original) => ({ ...(await original<object>()), ...(await import('./fixtures/names/recordings')).db }));

import { openSaberFile, saberFile } from '@/lib/saberFile';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { kept, recorded } from './fixtures/names/recordings';

const sabers = () => useSaberProfileStore.getState();
const WAV = `RIFF----WAVE${'\u0001'.repeat(40)}`;

let id: string;
let recording: string;
beforeEach(() => {
  kept.clear();
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  const saber = sabers().createProfile('Gray saber');
  id = saber.id;
  const spokenName = recorded('KNameab12', WAV);
  recording = spokenName.recording;
  sabers().addCardEntry(id, saber.cardConfigs[0]!.id, { presetName: 'One', fontName: 'Rey', config: DEFAULT_CONFIG, source: { type: 'inline' }, spokenName });
});

/** Another computer: no sabers and no recordings. */
function elsewhere() {
  kept.clear();
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
}

describe('a saber as a file', () => {
  it('takes its spoken names along', async () => {
    const file = (await saberFile(id))!;
    elsewhere();
    const saber = (await openSaberFile(file))!;
    expect(saber.cardConfigs[0]!.entries[0]!.spokenName?.recording).toBe(recording);
    expect(new TextDecoder().decode(kept.get(recording)!.data)).toBe(WAV);
  });

  it('brings in nothing that is not a recording', async () => {
    const file = JSON.parse((await saberFile(id))!);
    elsewhere();
    for (const bad of [btoa('MZ a program'), 'not base64!', 7, null]) {
      expect(await openSaberFile(JSON.stringify({ ...file, recordings: { [recording]: bad } }))).not.toBeNull();
    }
    expect(kept.size).toBe(0);
  });

  it('is still a saber when a recording is gone, and says no to anything else', async () => {
    kept.clear();
    const file = (await saberFile(id))!;
    expect(JSON.parse(file)).not.toHaveProperty('recordings');
    expect(await openSaberFile(file)).not.toBeNull();
    expect(await openSaberFile('{}')).toBeNull();
    expect(await openSaberFile('no')).toBeNull();
  });
});
