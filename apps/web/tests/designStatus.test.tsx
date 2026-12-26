// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { StatusBar } from '@/components/layout/StatusBar';
import { useBladeStore } from '@/stores/bladeStore';
import { useHistoryStore } from '@/stores/historyStore';
import { useUIStore } from '@/stores/uiStore';
import { useUserPresetStore } from '@/stores/userPresetStore';
import { useWebusbStore } from '@/stores/webusbStore';

beforeEach(() => {
  useBladeStore.setState(useBladeStore.getInitialState(), true);
  useHistoryStore.setState({ past: [] });
  useUserPresetStore.setState({ presets: [] });
  useWebusbStore.getState().reset();
});
afterEach(cleanup);

const bar = () => screen.getByRole('status').textContent!;

describe('the status bar', () => {
  it('names the design and reports nothing else when all is well', () => {
    render(<StatusBar />);
    expect(bar()).toContain('Obi-Wan ANH');
    expect(bar()).not.toMatch(/saved|power|connect|SD card/i);
  });

  it('says a changed design is not saved, until it is', () => {
    render(<StatusBar />);
    act(() => {
      useBladeStore.getState().updateConfig({ name: 'Mine', shimmer: 0.4 });
      useHistoryStore.setState({ past: [{}, {}] as never });
    });
    expect(bar()).toContain('Not saved yet');
    act(() => useUserPresetStore.setState({ presets: [{ config: useBladeStore.getState().config }] as never }));
    expect(bar()).not.toContain('Not saved yet');
  });

  it('warns when the color asks for a lot, in the words of the Hardware page', () => {
    render(<StatusBar />);
    act(() => useBladeStore.getState().updateConfig({ baseColor: { r: 255, g: 255, b: 255 }, ledCount: 144 }));
    expect(bar()).toContain('A lot for the board');
    // A saber runs at full brightness, so a darker preview changes nothing.
    act(() => useUIStore.getState().setBrightness(20));
    expect(bar()).toContain('A lot for the board');
    act(() => useUIStore.getState().setBrightness(100));
  });

  it('shows the connection only while there is one', () => {
    render(<StatusBar />);
    act(() => useWebusbStore.getState().setStatus('connected'));
    expect(bar()).toContain('Connected');
  });
});
