// The dial on the Hardware page: calm for an ordinary blade, red only when the
// battery can't give what the blade asks for all the time.
import { describe, expect, it } from 'vitest';
import { powerVerdict } from '@/components/editor/hardware/powerVerdict';
import { resolveBattery } from '@/lib/batteryTypes';
import { computePowerDraw } from '@/lib/powerDraw';
import { allLeds, lightsOf, topologyOf } from '@/lib/saberSetup';
import type { SaberLayout } from '@kyberstation/hardware-profiles';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';

const BLUE = DEFAULT_CONFIG.baseColor;
const WHITE = { r: 255, g: 255, b: 255 };

function verdict(baseColor = BLUE, { strips = 1, layout, battery }: { strips?: number; layout?: SaberLayout; battery?: number } = {}) {
  const { ledCount } = DEFAULT_CONFIG;
  const lights = lightsOf({ blade: { strips }, layout }, {});
  const stats = computePowerDraw({ ledCount, stripType: 'single', baseColor, brightnessPct: 100, allLeds: allLeds(topologyOf(layout, ledCount), lights) });
  return powerVerdict(stats, resolveBattery(battery === undefined ? undefined : { id: 'custom', maxDischargeA: battery }));
}

describe('the power of a saber', () => {
  it('is fine for the blade every visitor starts with', () => {
    expect(verdict()).toMatchObject({ level: 'fine', headline: 'Enough power' });
  });

  it('is close above what we count with for the board, and never red for that alone', () => {
    expect(verdict(WHITE)).toMatchObject({ level: 'close', about: 'board' });
    expect(verdict(WHITE, { battery: 100 })).toMatchObject({ level: 'close', about: 'board' });
  });

  it('is close when only a flash asks for more than the battery gives', () => {
    expect(verdict(BLUE, { battery: 8 })).toMatchObject({ level: 'close', about: 'battery', headline: 'Keep white flashes short' });
    expect(verdict({ r: 255, g: 0, b: 0 }, { strips: 2, layout: { shape: 'crossguard', otherLeds: 26 } })).toMatchObject({ level: 'close', about: 'battery' });
  });

  it('is too much when the battery can’t give the color itself, and says what would', () => {
    const says = expect.stringContaining('Choose a battery for 20 A or more, or a darker color.');
    expect(verdict(WHITE, { strips: 2 })).toMatchObject({ level: 'over', about: 'battery', says });
    expect(verdict(BLUE, { strips: 2, layout: { shape: 'staff' } }).level).toBe('over');
    expect(verdict(BLUE, { battery: 4 }).level).toBe('over');
  });
});
