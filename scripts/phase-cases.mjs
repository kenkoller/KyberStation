// Designs with several phases, for compile-check and preview-check.
const red = { r: 255, g: 20, b: 0 };
const green = { r: 0, g: 255, b: 40 };
const layer = { id: 'l', kind: 'color', color: green, strength: 90, from: 60, to: 100, softness: 15 };
const reaction = { id: 'r', when: 'clash', do: 'color', color: green, place: 'all', at: 50, size: 50, strength: 90, holdMs: 300, fadeMs: 800 };

/** `looks` are what differs from the base design. */
function phased(codegen, base, looks, phaseSwitch) {
  const phases = looks.map((look, i) => ({ id: `p${i}`, look: codegen.lookOf({ ...base, ...look }) }));
  return { ...looks[0], phases, phase: 0, phaseSwitch };
}

export function phaseCases(codegen, base) {
  const three = [{}, { baseColor: red }, { baseColor: green, style: 'pulse' }];
  const make = (looks, phaseSwitch) => phased(codegen, base, looks, phaseSwitch);
  return {
    ...Object.fromEntries(codegen.PHASE_TRIGGERS.map(({ id }) => [`by ${id}`, make(three, { by: id })])),
    'at once': make(three, { by: 'menu', fadeMs: 0 }),
    'slow blend': make(three, { by: 'menu', fadeMs: 2000 }),
    'own clash colors': make([{}, { baseColor: red, clashColor: green }], { by: 'menu' }),
    'layers and reactions': make([{ layers: [layer] }, { baseColor: red, reactions: [reaction] }], { by: 'ability' }),
    'own effect looks': make([
      { effectLooks: { clash: 'fracture', lockup: 'heat', swing: 'centrifuge' } },
      { baseColor: red, effectLooks: { clash: 'bell', blast: 'ripples', force: 'pull' } },
    ], { by: 'menu' }),
    'as long as the sound': { ...make([{}, { baseColor: red, clashColor: green, effectLooks: { blast: 'ripples' } }], { by: 'menu' }),
      matchSound: { ignition: true, retraction: true, blast: true, clash: true } },
    'wild when hit hard': make([{}, { style: 'unstable', shimmer: 0.4 }], { by: 'hardClash' }),
    'dim on demand': make([{}, { layers: [{ ...layer, color: { r: 0, g: 0, b: 0 }, strength: 75, from: 0, to: 100, softness: 20 }] }], { by: 'menu' }),
    'different styles': make([{ style: 'fire' }, { style: 'aurora' }, { style: 'zen' }, { style: 'comet' }], { by: 'menu' }),
    'second phase open': { ...make(three, { by: 'menu' }), baseColor: red, phase: 1 },
  };
}
