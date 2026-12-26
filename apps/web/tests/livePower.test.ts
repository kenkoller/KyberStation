import { afterEach, describe, expect, it } from 'vitest';
import { BladeEngine, saberTopology } from '@kyberstation/engine';
import { computeLayerReadout } from '@/components/editor/VisualizationStack';
import { liveAmps, saberLedCount, setPowerSource } from '@/lib/livePower';
import { useBladeStore } from '@/stores/bladeStore';
import { useSaberProfileStore, type SaberProfile } from '@/stores/saberProfileStore';
import { useUIStore } from '@/stores/uiStore';

/** Every LED of the saber full white. */
function whiteSaber(shape: 'single' | 'staff', mainLeds: number) {
  const topology = saberTopology(shape, { mainLeds });
  useSaberProfileStore.setState({ profiles: [{ id: 'mine', layout: { shape } } as SaberProfile], activeProfileId: 'mine' });
  useBladeStore.setState({ topology });
  useBladeStore.getState().updateConfig({ ledCount: mainLeds });
  const engine = new BladeEngine();
  engine.setTopology(topology);
  engine.leds.buffer.fill(255);
  setPowerSource(() => engine);
}

describe('what the saber draws right now', () => {
  afterEach(() => {
    setPowerSource(null);
    useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
    useUIStore.setState({ brightness: 100 });
    useBladeStore.setState({ topology: saberTopology('single', { mainLeds: 144 }) });
    useBladeStore.getState().updateConfig({ stripType: 'single', ledCount: 144 });
  });

  it('counts every strip and every blade, at full brightness as on the saber', () => {
    whiteSaber('single', 100);
    useBladeStore.getState().updateConfig({ stripType: 'single' });
    expect(liveAmps()).toBeCloseTo(6);
    useBladeStore.getState().updateConfig({ stripType: 'dual-neo' });
    expect(liveAmps()).toBeCloseTo(12);
    expect(saberLedCount()).toBe(200);

    whiteSaber('staff', 100);
    expect(liveAmps()).toBeCloseTo(24);
    // That slider is only for the preview.
    useUIStore.setState({ brightness: 50 });
    expect(liveAmps()).toBeCloseTo(24);
  });

  it('is the number in the graphs too', () => {
    expect(computeLayerReadout('power-draw', new Uint8Array(3), 1)).toBeNull();
    whiteSaber('single', 100);
    expect(computeLayerReadout('power-draw', new Uint8Array(300), 100)).toBe('6.00 A');
  });
});
