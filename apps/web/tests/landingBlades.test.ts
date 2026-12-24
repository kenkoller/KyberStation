// The home page shows real presets. These checks keep its cards honest: the
// blade is in the library, its line is short, and one of ours shows its move.

import { describe, expect, it } from 'vitest';
import { ALL_PRESETS } from '@kyberstation/presets';
import { HERO_BOTTOM, HERO_TOP, KNOWN_ROW, OWN_ROW } from '@/components/landing/landingBlades';
import { trickFor } from '@/lib/blade/trick';

const ALL = [...OWN_ROW, ...KNOWN_ROW];

describe('home page blades', () => {
  it('are all different, and named as in the gallery', () => {
    expect(new Set(ALL.map((b) => b.id)).size).toBe(ALL.length);
    expect(new Set(ALL.map((b) => b.name)).size).toBe(ALL.length);
    for (const b of ALL) expect(ALL_PRESETS.find((p) => p.id === b.id)?.name, b.id).toContain(b.name);
  });

  it('have a line that fits on the card', () => {
    for (const b of ALL) expect(b.about.length, b.name).toBeLessThanOrEqual(48);
  });

  it('our own do something when you play with them, but for the one that says it drifts', () => {
    const idle = OWN_ROW.filter((b) => !trickFor(b.config)).map((b) => b.id);
    expect(idle).toEqual(['coded-northern-lights']);
  });

  it('the sabers around the title come from the rows', () => {
    for (const b of [...HERO_TOP, ...HERO_BOTTOM]) expect(ALL).toContain(b);
    expect(HERO_BOTTOM.length).toBeGreaterThan(5);
  });
});
