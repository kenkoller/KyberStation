// Ignitions and retractions that run as code, for compile-check and
// preview-check: the signature ones, your own steps, other paces, and `matchSound`.
const red = { r: 255, g: 40, b: 0 };
const green = { r: 0, g: 255, b: 90 };
const step = (kind, start, length, extra = {}) => ({ id: `${kind}-${start}-${extra.from ?? ''}`, kind, start, length, ...extra });

/** The same steps on the way in and out. */
const own = (...steps) => ({ ignition: 'built', retraction: 'built', ignitionSteps: steps, retractionSteps: steps });

const pace = (name) => ({ ignitionEasing: { type: 'preset', name }, retractionEasing: { type: 'preset', name } });
/** The same curve on the way in and out. */
const drawn = (...curve) => ({ ignition: 'custom-curve', retraction: 'custom-curve', ignitionCurve: curve, retractionCurve: curve });
/** One pair for each way the light can go. */
const WAYS = [['standard', 'standard'], ['center', 'center'], ['drip-up', 'fadeout'], ['spark', 'drain'], ['swing', 'spaghettify'], ['glitch', 'implode']];
/** From even at both ends to one that needs steps. */
const CURVES = [[0.25, 0.1, 0.25, 1], [0.1, 0.9, 0.2, 1], [0, 0.6, 1, 0.4], [1, 0, 0, 1]];

export function ignitionCases({ SIGNATURE_IGNITIONS, SIGNATURE_RETRACTIONS, IGNITION_STEPS }) {
  // A style that stands still, so any difference comes from the ignition.
  const still = { style: 'gradient' };
  const matched = { ignition: true, retraction: true, blast: true, clash: true };
  const count = Math.max(SIGNATURE_IGNITIONS.length, SIGNATURE_RETRACTIONS.length);
  const pairs = Array.from({ length: count }, (_, i) =>
    [SIGNATURE_IGNITIONS, SIGNATURE_RETRACTIONS].map((all) => all[i % all.length].id));
  /** The ones that take a pace, each at a named one, in turn. */
  const [comes, goes] = [SIGNATURE_IGNITIONS, SIGNATURE_RETRACTIONS].map((all) => all.filter((s) => s.paced).map((s) => s.id));
  const paces = ['ease-in-quad', 'ease-out-quart', 'ease-in-out-cubic'];
  const pacedPairs = Array.from({ length: Math.max(comes.length, goes.length) }, (_, i) =>
    [comes[i % comes.length], goes[i % goes.length], paces[i % paces.length]]);
  const colored = Object.fromEntries(IGNITION_STEPS.map(({ id }) => [id, { color: green }]));
  return Object.fromEntries([
    ...pairs.map(([ignition, retraction]) => [`${ignition} ${retraction}`, { ignition, retraction }]),
    ...pairs.map(([ignition, retraction]) => [`matched ${ignition} ${retraction}`, { ignition, retraction, matchSound: matched }]),
    ...pacedPairs.map(([ignition, retraction, name]) => [`pace ${name} ${ignition} ${retraction}`, { ignition, retraction, ...pace(name) }]),
    ['matched pace in parts', { ignition: 'seeds', retraction: 'supernova', ...pace('ease-in-out-cubic'), matchSound: matched }],
    ...IGNITION_STEPS.map(({ id }) => [`step ${id}`, own(step(id, 20, 60, colored[id]))]),
    ...['tip', 'center', 'ends'].flatMap((from) =>
      ['wipe', 'fill', 'wave', 'glow'].map((kind) => [`step ${kind} from ${from}`, own(step(kind, 10, 70, { from, color: green }))])),
    ...['faster', 'slower'].map((pace) => [`step wipe ${pace}`, own(step('wipe', 0, 100, { pace }))]),
    ['slides', own(step('slide', 0, 20, { to: 80 }), step('slide', 30, 20, { to: 30 }), step('slide', 60, 40, { to: 100 }))],
    ['slide under wipe', own(step('slide', 0, 30, { to: 40 }), step('wipe', 40, 60, { from: 'tip' }))],
    ['everything', own(...IGNITION_STEPS.map(({ id }, i) => step(id, i * 8, 28, { color: red, to: 60 })))],
    ['matched steps', { ...own(step('glow', 0, 40, { color: red }), step('wipe', 40, 40), step('flash', 70, 30), step('slide', 10, 30, { to: 50 })), matchSound: matched }],
    ['up and down', { ...own(step('wipe', 0, 80), step('flash', 50, 50, { color: green })), dualModeIgnition: true, ignitionUp: 'built', ignitionDown: 'collision', retractionUp: 'tube-tv', retractionDown: 'built' }],
    ...['standard', 'center', 'spark', 'stutter', 'glitch', 'crackle', 'swing', 'hyperspace', 'flash-fill'].map((ignition, i) =>
      [`matched ${ignition}`, { ignition, retraction: ['standard', 'center', 'fadeout', 'flickerOut', 'drain'][i % 5], matchSound: matched }]),
    ...['ease-in-quad', 'ease-out-quart', 'ease-in-out-cubic', 'bounce'].flatMap((name) =>
      WAYS.map(([ignition, retraction]) => [`pace ${name} ${ignition} ${retraction}`, { ignition, retraction, ...pace(name) }])),
    ...CURVES.map((curve) => [`curve ${curve.join(' ')}`, drawn(...curve)]),
    ['matched pace', { ...pace('ease-in-out-cubic'), matchSound: matched }],
    ['matched bounce', { ...pace('bounce'), ignition: 'center', matchSound: matched }],
    ['matched curve', { ...drawn(...CURVES[3]), matchSound: matched }],
    ['paces up and down', { ...pace('bounce'), dualModeIgnition: true, ignitionUp: 'standard', ignitionDown: 'spark', retractionUp: 'fadeout', retractionDown: 'center' }],
  ].map(([name, extra]) => [name, { ...still, ...extra }]));
}
