import { describe, expect, it } from 'vitest';
import { HILT_STYLES, SVG_HILT_STYLE_TO_ASSEMBLY, USUAL_SABER, readPreviewSaber } from '@/lib/blade/previewSaber';
import {
  ACCENTS, FINISHES, INTERFACE_DIAMETER_UNITS, LENGTH_LIMITS, PART_CATALOG, WRAPS, type HiltPart, allAssemblies, allParts, composeHilt, drawHilt,
  getAssembly, getPart, getPartsByType, hiltSize,
} from '@/lib/hilts';

// Designs, saved sabers and share links name hilts and parts by these ids.
const SHIPPED_PARTS = `
  activation-box ahsoka-clone-wars-emitter ahsoka-clone-wars-grip ahsoka-clone-wars-pommel ahsoka-clone-wars-switch anakin-rots-emitter anakin-rots-grip anakin-rots-pommel anakin-rots-switch brass-band
  bronze-band chrome-trim classic-pommel compact-emitter covertec-grip crossguard-quillon curved-emitter
  curved-grip curved-pommel curved-switch dark-pommel dark-switch dooku-canon-emitter dooku-canon-grip
  dooku-canon-pommel dooku-canon-switch dual-emitter-bottom dual-emitter-top flat-top fulcrum-grip
  fulcrum-switch gold-band graflex-emitter graflex-switch inquisitor-mount inquisitor-switch leather-wrap
  leia-rebels-emitter leia-rebels-grip leia-rebels-switch luke-rotj-grip maul-emitter mpp-emitter mpp-grip
  negotiator-switch ornate-emitter ornate-pommel plo-koon-emitter plo-koon-grip plo-koon-pommel plo-koon-switch pointed-pommel raw-pommel rey-tros-emitter rey-tros-grip rey-tros-pommel rey-tros-switch ribbed-grip ringed-emitter sage-pommel sage-switch short-grip silver-band staff-body t-tracks-grip taped-grip
  tapered vented-emitter vented-switch ventress-emitter ventress-grip ventress-pommel ventress-switch
  windu-grip windu-pommel windu-switch
  angled-emitter barred-emitter black-band bronze-band cage-pommel carbon-grip chain-pommel chamber-barred chamber-cage chamber-gems chamber-hex chamber-slot choke
  claw-second-blade crown-emitter curved-wood-grip dial-switch finned-emitter gear-ring hex-emitter hex-grip hex-nut hex-pommel leaning-emitter lights-switch
  meridian-emitter meridian-grip meridian-pommel meridian-switch piped-grip plain-grip plain-pommel plain-switch rope-ring screen-switch slim-flare-emitter
  slim-lights-switch slim-vented-pommel spike-pommel stacked-grip studded-grip tapered-guard toggle-switch twisted-grip wood-grip zigzag-band
`.trim().split(/\s+/);
const SHIPPED_HILTS = `
  graflex mpp negotiator count shoto-sage ren-vent zabrak-staff fulcrum-pair windu luke-rotj qui-gon
  savage inquisitor cal-kestis starkiller palpatine anakin-rots ahsoka-clone-wars dooku-canon ventress-pair rey-tros plo-koon leia-rebels
  minimal classic flash-handle ahsoka-fulcrum kylo maul-staff
  meridian ironwood blackline anvil briar lantern saddler crescent sparrow bastion tandem
`.trim().split(/\s+/);

it('still has every part and hilt that ever shipped', () => {
  expect(SHIPPED_PARTS.filter((id) => !getPart(id))).toEqual([]);
  expect(SHIPPED_HILTS.filter((id) => !getAssembly(id))).toEqual([]);
});

it('has a drawing for every hilt the preview offers', () => {
  for (const { id } of HILT_STYLES) expect(getAssembly(SVG_HILT_STYLE_TO_ASSEMBLY[id]!), id).toBeDefined();
  expect(readPreviewSaber({ hilt: 'windu' }).hilt).toBe('windu');
  expect(readPreviewSaber({ hilt: 'toString' }).hilt).toBe(USUAL_SABER.hilt);
  expect(getAssembly(USUAL_SABER.hilt)).toBeDefined();
  // Still there for everybody who has it.
  expect(readPreviewSaber({ hilt: 'minimal' }).hilt).toBe('minimal');
});

describe('parts', () => {
  it.each(allParts().map((p) => [p.id, p] as const))('%s meets its neighbors at the width it says', (_, p) => {
    const [first, last] = [p.sections[0]!, p.sections.at(-1)!];
    // A groove or a lip may differ a little; a step of a sixth of an inch would show.
    const near = (r: number, d: typeof p.top) => Math.abs(r - INTERFACE_DIAMETER_UNITS[d] / 2) <= 4;
    if (p.type !== 'emitter') expect(near(first.r, p.top)).toBe(true);
    if (p.type !== 'pommel') expect(near(last.r2 ?? last.r, p.bottom)).toBe(true);
    for (const f of p.fittings) expect(f.at > 0 && f.at < p.height).toBe(true);
  });

  it('are listed under headings with a few parts each', () => {
    for (const type of ['emitter', 'switch', 'grip', 'pommel', 'accent-ring', 'chamber'] as const) {
      const families = getPartsByType(type).map((p) => p.family);
      expect(families.every(Boolean), type).toBe(true);
      // Together, so the pictures follow the order of the catalog.
      expect(families.filter((f, i) => f !== families[i - 1]), type).toHaveLength(new Set(families).size);
      for (const f of families) expect(families.filter((x) => x === f).length, `${type}: ${f}`).toBeLessThanOrEqual(9);
    }
  });

  it('have names of their own within a type', () => {
    const names = allParts().map((p) => `${p.type}: ${p.displayName}`);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('hilts', () => {
  it.each(allAssemblies().map((a) => [a.id, a] as const))('%s has all its parts, a real size and a drawing', (_, a) => {
    expect(a.parts.filter((p) => !getPart(p.partId))).toEqual([]);
    expect(getPart(a.parts[0]!.partId)?.type).toBe('emitter');
    expect(getPart(a.parts.at(-1)!.partId)?.type).toBe('pommel');
    expect(composeHilt(a)!.placements.some((p) => p.part.type === 'adapter')).toBe(false);

    const size = hiltSize(a)!;
    expect(size.length).toBeGreaterThanOrEqual(LENGTH_LIMITS.min - 0.15);
    expect(size.length).toBeLessThanOrEqual(LENGTH_LIMITS.max + 0.01);
    expect(size.emitter).toBeGreaterThanOrEqual(1.19);
    expect(size.emitter).toBeLessThanOrEqual(1.6);
    // Wide enough for a 1 inch blade.
    expect(size.emitter).toBeGreaterThan(1);
    expect(size.picture).toBeGreaterThanOrEqual(Math.max(2, size.widest));
    expect(size.guard !== undefined).toBe(a.kind === 'guard');
  });

  it('stay cheap in a gallery full of cards', () => {
    for (const a of allAssemblies()) {
      const layers = drawHilt(a, 100)!.groups.reduce((n, g) => n + g.layers.length, 0);
      expect(layers, a.id).toBeLessThan(120);
      expect(drawHilt(a, 100), 'worked out once').toBe(drawHilt(a, 100));
    }
  });
});

it('draws every cut and every fitting', () => {
  const picture = (part: HiltPart) => {
    PART_CATALOG.test = part;
    // A new object each time, because drawings are kept.
    return JSON.stringify(drawHilt({ parts: [{ partId: 'test' }] }, part.height * 4)!.groups);
  };
  for (const part of allParts()) {
    const whole = picture(part);
    for (const [i, f] of part.fittings.entries()) {
      // A pipe at the back hides behind the hilt.
      if (f.kind === 'pipe' && Math.abs(f.angle) > 91) continue;
      expect(picture({ ...part, fittings: part.fittings.filter((_, k) => k !== i) }), `${part.id}: ${f.kind}`).not.toBe(whole);
    }
    for (const [i, s] of part.sections.entries()) {
      if (s.cut) expect(picture({ ...part, sections: part.sections.map((x, k) => (k === i ? { ...x, cut: undefined } : x)) }), `${part.id}: ${s.cut.kind}`).not.toBe(whole);
    }
  }
  delete PART_CATALOG.test;
});

it('leaves out what only adds noise on a card', () => {
  // On the gallery's cards a hilt is about 45 pixels long, and its edges turned into a row of beads.
  const graflex = allAssemblies().find((a) => a.id === 'graflex')!;
  const layers = (size: number) => drawHilt(graflex, size)!.groups.flatMap((g) => g.layers);
  const hasGlint = (size: number) => layers(size).some((l) => l.fill === '@glint');
  const loops = (size: number) => layers(size).filter((l) => l.line).length;
  expect([hasGlint(45), loops(45)]).toEqual([false, 0]);
  expect([hasGlint(160), loops(160)]).toEqual([true, 2]);
});

it('offers finishes and colors with names', () => {
  for (const list of [FINISHES, ACCENTS, WRAPS]) {
    expect(new Set(list.map((x) => x.label)).size).toBe(list.length);
    for (const { color } of list) expect(color).toMatch(/^#[0-9a-f]{6}$/);
  }
});
