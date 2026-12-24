// Sabers with more than one plain blade: staffs, crossguards, flat blades, a
// crystal with its own look, and designs that use part of the blade.
// For compile-check (whole config.h files) and preview-check (one style each).
const red = { r: 255, g: 20, b: 0 };
const PARTS = [0.2, 0.5, 0.9];
const IGNITIONS = ['standard', 'center', 'scroll', 'stutter', 'glitch', 'zipper', 'light-printer'];

/** Every look of a crystal, going dark with the saber and staying lit. */
const crystals = (codegen) => codegen.CRYSTAL_LOOKS.flatMap(({ id }) => [
  [`crystal ${id}`, { crystal: { look: id, color: red } }],
  [`crystal ${id} always`, { crystal: { look: id, color: red, always: true } }],
]);

/** `{ name: { extra, use, leds, timeline? } }`: a design, and the blade it is shown on. */
export function saberStyleCases(codegen, styles) {
  const main = (extra) => ({ extra, use: 'main', leds: 128 });
  return Object.fromEntries([
    ...PARTS.map((litPart) => [`part ${litPart}`, main({ litPart })]),
    ...styles.map((style) => [`part of ${style}`, main({ litPart: 0.6, style, gradientEnd: red })]),
    ...IGNITIONS.map((ignition) => [`part with ${ignition}`, { ...main({ litPart: 0.5, ignition, retraction: ignition === 'center' ? 'center' : 'standard', ignitionMs: 600, retractionMs: 600 }), timeline: 'turning' }]),
    ['part with preon', main({ litPart: 0.5, preonEnabled: true, preonColor: red, preonMs: 300 })],
    ['part of own code', main({ litPart: 0.5, importedRawCode: 'StylePtr<Layers<Gradient<Red,Blue>,InOutTrL<TrWipe<300>,TrWipeIn<600>>>>()' })],
    ...crystals(codegen).map(([name, extra]) => [name, { extra, use: 'crystal', leds: 8 }]),
    ['second blade', { extra: { otherBlades: { color: red, delayMs: 400 }, litPart: 0.5 }, use: 'second', leds: 128 }],
    ['side blade after the main one', { extra: { otherBlades: { afterMain: true }, ignitionMs: 600, retractionMs: 600 }, use: 'side', leds: 12, timeline: 'turning' }],
    ['side blade with a color', { extra: { otherBlades: { color: red } }, use: 'side', leds: 12 }],
  ]);
}

/** `{ name: { saber, designs } }`: a saber as `buildChassisConfigFile` takes it, and the designs on it. */
export function saberConfigCases(codegen, styles) {
  const stock = 'stock-proffieboard-v3';
  const both = { plain: {}, 'own look': { otherBlades: { color: red, delayMs: 300 }, crystal: { look: 'heartbeat', color: red } } };
  const guard = (wiring) => ({ saber: { hardwareProfileId: stock, layout: { shape: 'crossguard', otherLeds: 12, wiring } }, designs: { ...both, after: { otherBlades: { afterMain: true } } } });
  return {
    staff: { saber: { hardwareProfileId: stock, bladeLeds: 132, layout: { shape: 'staff', otherLeds: 115 } }, designs: { ...both, half: { litPart: 0.5 } } },
    'staff-one-wire': { saber: { hardwareProfileId: stock, layout: { shape: 'staff', wiring: 'copies' } }, designs: both },
    'guard-own': guard('own'),
    'guard-shared': guard('shared'),
    'guard-chained': guard('chained'),
    'guard-before': guard('before'),
    folded: { saber: { hardwareProfileId: stock, bladeLeds: 120, layout: { shape: 'folded' } }, designs: { ...both, half: { litPart: 0.5 } } },
    crystal: { saber: { hardwareProfileId: stock, crystal: { leds: 6 } }, designs: Object.fromEntries(crystals(codegen)) },
    'crystal-before': { saber: { hardwareProfileId: stock, crystal: { leds: 1, wire: 'before' } }, designs: Object.fromEntries(crystals(codegen)) },
    'crystal-89sabers': { saber: { hardwareProfileId: '89sabers-v3.9-bt' }, designs: Object.fromEntries(crystals(codegen)) },
    'guard-v39bt': { saber: { hardwareProfileId: '89sabers-v3.9-bt', layout: { shape: 'crossguard', otherLeds: 12, wiring: 'chained' } }, designs: both },
    'part-of-blade': {
      saber: { hardwareProfileId: stock },
      designs: Object.fromEntries([...styles.map((style) => [`part of ${style}`, { style, litPart: 0.6 }]), ...IGNITIONS.map((ignition) => [`part with ${ignition}`, { ignition, litPart: 0.4 }])]),
    },
  };
}
