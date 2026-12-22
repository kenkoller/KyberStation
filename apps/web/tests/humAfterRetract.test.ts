// Retracting before the ignition sound ends must cancel the pending hum.

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as audio from '@/lib/audioEngineSingleton';

/** Accepts any property read, call or assignment, like a Web Audio node would. */
function fakeNode(): unknown {
  return new Proxy(function () {}, {
    get: (_t, key) => (key === Symbol.toPrimitive ? () => 1 : key === 'then' ? undefined : fakeNode()),
    set: () => true,
    apply: () => fakeNode(),
  });
}

class FakeAudioContext {
  sampleRate = 8000;
  currentTime = 0;
  state = 'running';
  destination = {};
  createBuffer = (_channels: number, length: number) => ({
    duration: 1,
    getChannelData: () => new Float32Array(length),
  });
  resume = async () => {};
  close = async () => {};
  createGain = fakeNode;
  createAnalyser = fakeNode;
  createBufferSource = fakeNode;
  createBiquadFilter = fakeNode;
  createDynamicsCompressor = fakeNode;
  createDelay = fakeNode;
  createWaveShaper = fakeNode;
  createConvolver = fakeNode;
}

beforeEach(() => {
  vi.useFakeTimers();
  audio.__setAudioContextFactoryForTesting(FakeAudioContext as unknown as typeof AudioContext);
});
afterEach(() => {
  audio.__resetAudioEngineForTesting();
  vi.useRealTimers();
});

it('hum starts after ignition, but not once the blade has retracted', () => {
  audio.playIgnition();
  vi.advanceTimersByTime(600);
  expect(audio.__getHumActiveForTesting()).toBe(true);
  audio.playRetraction();

  audio.playIgnition();
  vi.advanceTimersByTime(100);
  audio.playRetraction();
  vi.advanceTimersByTime(1000);
  expect(audio.__getHumActiveForTesting()).toBe(false);
});
