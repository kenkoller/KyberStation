// Ignitions and retractions that run as code, for compile-check and
// preview-check: the signature ones, your own steps, and `matchSound`.
const red = { r: 255, g: 40, b: 0 };
const green = { r: 0, g: 255, b: 90 };
const step = (kind, start, length, extra = {}) => ({ id: `${kind}-${start}-${extra.from ?? ''}`, kind, start, length, ...extra });

/** The same steps on the way in and out. */
const own = (...steps) => ({ ignition: 'built', retraction: 'built', ignitionSteps: steps, retractionSteps: steps });

export function ignitionCases({ SIGNATURE_IGNITIONS, SIGNATURE_RETRACTIONS, IGNITION_STEPS }) {
  // A style that stands still, so any difference comes from the ignition.
  const still = { style: 'gradient' };
  const matched = { ignition: true, retraction: true, blast: true, clash: true };
  const pairs = SIGNATURE_IGNITIONS.map(({ id }, i) =>
    [id, SIGNATURE_RETRACTIONS[i % SIGNATURE_RETRACTIONS.length].id]);
  const colored = Object.fromEntries(IGNITION_STEPS.map(({ id }) => [id, { color: green }]));
  return Object.fromEntries([
    ...pairs.map(([ignition, retraction]) => [`${ignition} ${retraction}`, { ignition, retraction }]),
    ...pairs.map(([ignition, retraction]) => [`matched ${ignition} ${retraction}`, { ignition, retraction, matchSound: matched }]),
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
  ].map(([name, extra]) => [name, { ...still, ...extra }]));
}
