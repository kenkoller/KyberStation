// Designs that mix everything at random: phases, layers, reactions, looks,
// routes, own ignitions, sound matching. For compile-check and preview-check.
// The same seed always gives the same designs. Phases never switch by chance:
// the saber and the preview would then show different looks.
const PLACES = ['spot', 'new', 'all'];

function random(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const between = (low, high) => Math.round(low + next() * (high - low));
  const one = (list) => list[Math.floor(next() * list.length)];
  const chance = (p) => next() < p;
  const some = (most, make) => Array.from({ length: between(1, most) }, (_, i) => make(i));
  return { between, one, chance, some };
}

export function mixedDesign(codegen, styles, base, seed) {
  const { between, one, chance, some } = random(seed);
  const {
    BUILT, EFFECT_LOOKS, IGNITION_STEPS, PHASE_TRIGGERS, REACTION_ACTIONS, REACTION_TRIGGERS,
    PACES, ROUTE_EVENTS, ROUTE_SLIDERS, ROUTE_SOURCES, SIGNATURE_IGNITIONS, SIGNATURE_RETRACTIONS, TRANSITION_MAPPINGS, lookOf,
  } = codegen;
  const color = () => ({ r: between(0, 255), g: between(0, 255), b: between(0, 255) });

  const look = () => {
    const design = {
      style: one(styles), baseColor: color(), clashColor: color(), blastColor: color(), lockupColor: color(),
      shimmer: one([0, 0.1, 0.5]),
    };
    if (chance(0.5)) {
      design.layers = some(3, (i) => ({
        id: `l${i}`, kind: one(['color', 'style']), style: one(styles), color: color(), strength: between(20, 100),
        from: between(0, 50), to: between(50, 100), softness: between(0, 60), speed: between(-50, 50),
        moves: one([undefined, 'drift', 'up', 'down', 'tilt', 'twist', 'swing', 'sound']),
      }));
    }
    if (chance(0.5)) {
      design.reactions = some(3, (i) => ({
        id: `r${i}`, when: one(REACTION_TRIGGERS).id, while: one([undefined, 'up', 'down']), do: one(REACTION_ACTIONS).id,
        color: color(), style: one(styles), place: one(PLACES), at: between(0, 100), size: between(5, 100), strength: between(20, 100),
        amount: between(1, 100), gradual: chance(0.3), holdMs: between(0, 1500), fadeMs: between(0, 2000),
      }));
    }
    if (chance(0.6)) {
      design.effectLooks = {};
      design.effectLookSettings = {};
      for (const [effect, looks] of Object.entries(EFFECT_LOOKS)) {
        if (!chance(0.4)) continue;
        const chosen = one(looks);
        design.effectLooks[effect] = chosen.id;
        design.effectLookSettings[effect] = Object.fromEntries(chosen.sliders.map((s) => [s.id, one([s.min, s.max, s.default])]));
      }
      design.forceColor = color();
      design.swingLookColor = color();
    }
    if (chance(0.4)) Object.assign(design, { noiseIntensity: between(0, 100), colorBrightnessWave: between(0, 100), motionSwingBrighten: between(0, 100), emitterFlare: between(0, 100) });
    if (chance(0.4)) {
      design.modulation = {
        version: 1,
        bindings: some(3, (i) => {
          const event = chance(0.3);
          return {
            id: `m${i}`, source: event ? 'aux-click' : one(Object.keys(ROUTE_SOURCES)), ...(event && { triggerEvent: one(Object.keys(ROUTE_EVENTS)) }),
            expression: null, target: one([...Object.keys(ROUTE_SLIDERS), 'baseColor.r', 'baseColor.g']),
            combinator: one(['replace', 'add', 'multiply', 'min', 'max']), amount: between(10, 100) / 100,
          };
        }),
      };
    }
    return design;
  };

  const older = (kind) => TRANSITION_MAPPINGS.filter((m) => m.kind === kind || m.kind === 'both').map((m) => m.id);
  const steps = () => some(6, (i) => {
    const start = between(0, 80);
    return {
      id: `s${i}`, kind: one(IGNITION_STEPS).id, start, length: between(5, 100 - start), from: one(['hilt', 'tip', 'center', 'ends']),
      pace: one(['even', 'faster', 'slower']), to: between(0, 100), ...(chance(0.5) && { color: color() }),
    };
  });
  const pace = () => (chance(0.3)
    ? { type: 'cubic-bezier', controlPoints: [between(0, 100), between(0, 100), between(0, 100), between(0, 100)].map((x) => x / 100) }
    : { type: 'preset', name: one(PACES).id });
  const turning = {
    ignitionEasing: pace(), retractionEasing: pace(),
    ignition: one([BUILT, one(SIGNATURE_IGNITIONS).id, one(older('ignition'))]),
    retraction: one([BUILT, one(SIGNATURE_RETRACTIONS).id, one(older('retraction'))]),
    ignitionMs: between(100, 2000), retractionMs: between(100, 3000), ignitionSteps: steps(), retractionSteps: steps(),
    ...(chance(0.3) && { dualModeIgnition: true, ignitionUp: BUILT, ignitionDown: one(SIGNATURE_IGNITIONS).id, retractionDown: BUILT }),
    ...(chance(0.4) && { matchSound: { ignition: chance(0.7), retraction: chance(0.7), blast: chance(0.7), clash: chance(0.7) } }),
    ...(chance(0.3) && { preonEnabled: true, preonColor: color(), preonMs: between(100, 1000) }),
  };

  const first = look();
  if (!chance(0.5)) return { ...first, ...turning };
  const looks = [first, ...some(3, look)];
  return {
    ...first, ...turning, phase: 0, phaseSwitch: { by: one(PHASE_TRIGGERS.filter((x) => x.id !== 'random')).id, fadeMs: one([0, 300, 2000]) },
    phases: looks.map((x, i) => ({ id: `p${i}`, look: lookOf({ ...base, ...x }) })),
  };
}

export const mixedCases = (codegen, styles, base, count = 40, from = 1) =>
  Object.fromEntries(Array.from({ length: count }, (_, i) => [`mixed ${from + i}`, {
    ...mixedDesign(codegen, styles, base, from + i),
    // Every fourth one on part of the blade.
    ...((from + i) % 4 === 0 && { litPart: 0.6 }),
  }]));
