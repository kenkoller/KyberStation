// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FONT_SETTINGS, parseFileList, SWING_PRESETS, type FontSettingId } from '@kyberstation/sound';
import { SwingTuning } from '@/components/editor/audio/SwingTuning';
import { fontFolderFiles } from '@/lib/fontFolderFiles';
import { useAudioFontStore } from '@/stores/audioFontStore';
import { useFontExtrasStore } from '@/stores/fontExtrasStore';

const open = (...names: string[]) =>
  useAudioFontStore.getState().setFont('Graflex', parseFileList(names.map((name) => new File([], name))), new Map(), []);
const tuned = () => useFontExtrasStore.getState().fonts.graflex?.tuned ?? {};
const saved = async () =>
  (await fontFolderFiles(Object.values(useFontExtrasStore.getState().fonts))).map((f) => new TextDecoder().decode(f.content)).join('');

beforeEach(() => useFontExtrasStore.setState({ fonts: {} }));
afterEach(() => {
  cleanup();
  useAudioFontStore.getState().clearFont();
});

describe('Swing and hum', () => {
  it('asks for a font first', () => {
    render(<SwingTuning />);
    expect(screen.getByText(/Open a sound font first/)).toBeTruthy();
  });

  it('every slider ends up in the font’s files', async () => {
    open('hum1.wav', 'swingl1.wav', 'swingh1.wav', 'swng1.wav');
    render(<SwingTuning />);
    const missing: string[] = [];
    // First the one that switches the others on.
    fireEvent.change(document.getElementById('font-accentSpeed')!, { target: { value: '400' } });
    for (const id of Object.keys(FONT_SETTINGS) as FontSettingId[]) {
      const slider = document.getElementById(`font-${id}`) as HTMLInputElement | null;
      if (!slider) {
        missing.push(id);
        continue;
      }
      expect(slider.disabled, id).toBe(false);
      const { key, min, max, defaultValue } = FONT_SETTINGS[id];
      const value = (max as number) === defaultValue ? min : max;
      fireEvent.change(slider, { target: { value: String(value) } });
      expect(await saved()).toContain(`${key}=${value}\n`);
    }
    expect(missing).toEqual(['plainSpeed']);
  });

  it('a feel sets its values, and going back removes them', () => {
    open('hum1.wav', 'swingl1.wav', 'swingh1.wav');
    render(<SwingTuning />);
    fireEvent.click(screen.getByRole('button', { name: 'Snappy' }));
    expect(tuned()).toEqual(Object.fromEntries(Object.entries(SWING_PRESETS[1].values).filter(([id, v]) => v !== FONT_SETTINGS[id as FontSettingId].defaultValue)));
    expect(screen.getByRole('button', { name: 'Snappy' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'As the font came' }));
    expect(tuned()).toEqual({});
  });

  it('shows what applies to a font with single swings, and to one with Plecter names', () => {
    open('hum1.wav', 'swing1.wav');
    const { unmount } = render(<SwingTuning />);
    expect(document.getElementById('font-plainSpeed')).toBeTruthy();
    expect(document.getElementById('font-sensitivity')).toBeNull();
    unmount();
    open('hum1.wav', 'lswing1.wav', 'hswing1.wav');
    render(<SwingTuning />);
    expect(screen.getByText(/font_config\.txt/)).toBeTruthy();
    expect(document.getElementById('font-sensitivity')).toBeNull();
  });
});
