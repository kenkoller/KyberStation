import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { flashBase, flashCostOfStyles, flashLimit, flashMargin, flashParts } from '../src/index.js';

const BLUE = 'StylePtr<Layers<Blue,SimpleClashL<White>,InOutTrL<TrWipe<300>,TrWipeIn<600>>>>()';
const FIRE = 'StylePtr<Layers<StaticFire<Red,Yellow>,SimpleClashL<White>,InOutTrL<TrWipe<300>,TrWipeIn<600>>>>()';

interface Build {
  use: 'base' | 'fit' | 'check';
  id: string;
  bytes: number | null;
}
const builds: Build[] = JSON.parse(readFileSync(new URL('../../../scripts/flash-cost/sizes.json', import.meta.url), 'utf8'));

const measured = (id: string) => builds.find((b) => b.id === id)!.bytes;

describe('firmware space', () => {
  it('counts what styles share once', () => {
    expect(flashParts([BLUE, FIRE]).uses.get('SimpleClashL')).toBe(1);
    expect(flashParts([BLUE.replace('White', 'Red'), FIRE]).uses.get('SimpleClashL')).toBe(2);
    const together = flashCostOfStyles([BLUE, FIRE]);
    expect(together).toBeGreaterThan(flashCostOfStyles([BLUE]));
    expect(together).toBeLessThan(flashCostOfStyles([BLUE]) + flashCostOfStyles([FIRE]));
  });

  it('counts the same style once, however it is laid out', () => {
    expect(flashCostOfStyles([BLUE, BLUE.replace(/,/g, ',\n  '), `// mine\n${BLUE}`])).toBe(flashCostOfStyles([BLUE]));
  });

  it('takes nothing for no styles, and survives code it can’t read', () => {
    expect(flashCostOfStyles([])).toBe(0);
    for (const code of ['', '<<<', 'Mix<', 'MyOwn<Red>']) expect(flashCostOfStyles([code])).toBeGreaterThanOrEqual(0);
  });

  it('knows the boards', () => {
    expect(flashLimit(false)).toBe(507_904);
    expect(flashLimit(true)).toBe(262_144);
  });

  it('starts from the size that was measured for a chassis, prop file and board', () => {
    expect(flashBase({ propId: 'fett263' })).toBe(measured('prop fett263'));
    expect(flashBase({ propId: 'sa22c', defines: [] })).toBe(measured('prop sa22c'));
    expect(flashBase({ propId: 'fett263', boardV2: true })).toBe(measured('board v2'));
    expect(flashBase({ profileId: '89sabers-v3.9-bt', propId: 'fett263' })).toBe(measured('chassis 89sabers-v3.9-bt'));
    expect(flashBase({ profileId: 'a-new-one' })).toBe(measured('prop fett263'));
  });

  it('adds the switches of the prop file', () => {
    const plain = flashBase({ propId: 'fett263', defines: [] });
    expect(plain).toBe(measured('plain fett263'));
    expect(flashBase({ propId: 'fett263', defines: ['FETT263_EDIT_MODE_MENU'] })).toBe(measured('define FETT263_EDIT_MODE_MENU'));
    expect(flashBase({ propId: 'fett263', defines: ['FETT263_EDIT_MODE_MENU', 'FETT263_EDIT_MODE_MENU', 'NOT_ONE_WE_KNOW 3'] }))
      .toBe(measured('define FETT263_EDIT_MODE_MENU'));
  });

  it('gives a wider margin for more styles', () => {
    expect(flashMargin(0)).toBeGreaterThan(0);
    expect(flashMargin(200_000)).toBeGreaterThan(flashMargin(4_000));
    expect(flashMargin(200_000, true)).toBeGreaterThan(flashMargin(200_000));
  });
});
