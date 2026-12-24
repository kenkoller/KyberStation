// Designs with live routes, for compile-check and preview-check.
// `sources`, `events` and `sliders` come from codegen, so a new one is covered.
import { COMPOSITION_CASES } from './composition-cases.mjs';
import { STYLE_SLIDER_CASES } from './style-slider-cases.mjs';

const red = { r: 255, g: 20, b: 0 };
/** Everything a slider needs turned on before it shows. */
const NEEDS = {
  noise: { noiseIntensity: 70 },
  wave: { colorBrightnessWave: 80 },
  swing: { motionSwingBrighten: 80 },
  tip: { tipColor: red, tipLength: 20 },
};
const needsFor = (slider) =>
  /^noise/.test(slider) ? NEEDS.noise
  : /^spatial/.test(slider) ? NEEDS.wave
  : /^motionS/.test(slider) ? NEEDS.swing
  : /^tip/.test(slider) ? NEEDS.tip
  : slider === 'colorFlickerDepth' ? { colorFlickerRate: 60 }
  : slider === 'emitterFlareWidth' ? { emitterFlare: 80 }
  : slider === 'blendSecondaryAmount' ? { blendSecondaryStyle: 'helix' }
  : {};

const literal = (value) => ({ kind: 'literal', value });
const variable = (id) => ({ kind: 'var', id });
const binary = (op, lhs, rhs) => ({ kind: 'binary', op, lhs, rhs });
const call = (fn, ...args) => ({ kind: 'call', fn, args });
const sinTime = (k) => call('sin', binary('*', variable('time'), literal(k)));

const FORMULAS = {
  breathing: binary('+', binary('*', sinTime(0.003), literal(0.5)), literal(0.5)),
  heartbeat: call('abs', sinTime(0.002)),
  'battery left': call('clamp', binary('-', literal(1), variable('battery')), literal(0), literal(0.5)),
  'faster of two': call('max', variable('swing'), variable('sound')),
  'swing up': binary('*', variable('swing'), call('max', variable('angle'), literal(0))),
  'tilt either way': call('abs', variable('angle')),
  'lerp by twist': call('lerp', literal(0.2), variable('swing'), variable('twist')),
  'swing doubled': call('clamp', binary('*', variable('swing'), literal(2)), literal(0), literal(1)),
  'swing less sound': binary('/', binary('-', variable('swing'), variable('sound')), literal(1.5)),
};

export function routeCases({ ROUTE_SOURCES, ROUTE_EVENTS, ROUTE_SLIDERS }, recipes) {
  const route = (fields) => ({ id: 'route', source: 'swing', expression: null, target: 'emitterFlare', combinator: 'add', amount: 0.9, ...fields });
  // A style that stands still, so any difference comes from the route.
  const design = (extra, ...routes) => ({
    style: 'gradient',
    ...extra,
    modulation: { version: 1, bindings: routes.map((r, i) => ({ ...route(r), id: `route-${i}` })) },
  });
  const wide = { emitterFlareWidth: 50 };
  return Object.fromEntries([
    ...Object.keys(ROUTE_SOURCES).map((source) => [`source ${source}`, design(wide, { source })]),
    ...Object.keys(ROUTE_EVENTS).map((triggerEvent) => [`event ${triggerEvent}`, design(wide, { source: 'aux-click', triggerEvent })]),
    // One smooth sensor and one event: ProffieOS builds the two kinds differently.
    ...['swing', 'clash'].flatMap((source) =>
      Object.keys(ROUTE_SLIDERS).map((target) => [`${source} to ${target}`, design(needsFor(target), { source, target })])),
    ...Object.entries(FORMULAS).map(([name, expression]) => [`formula ${name}`, design(wide, { source: null, expression })]),
    ...['replace', 'add', 'multiply', 'min', 'max'].map((combinator) =>
      [`combine ${combinator}`, design({ ...wide, emitterFlare: 50 }, { source: 'angle' }, { source: 'swing', combinator })]),
    ['color one source', design({}, { target: 'baseColor.r', amount: 1 }, { target: 'baseColor.b', combinator: 'multiply', amount: 0.2 })],
    ['color three sources', design({}, { target: 'baseColor.r' }, { source: 'angle', target: 'baseColor.g' }, { source: 'clash', target: 'baseColor.b', combinator: 'replace' })],
    ['every slider', design({ ...NEEDS.tip, blendSecondaryStyle: 'helix' }, ...Object.keys(ROUTE_SLIDERS).map((target) => ({ target })))],
    // Routes next to the user's own layers, reactions and a style with sliders of its own.
    ...['layer style', 'layer tilt', 'when clash', 'when swing grows', 'do fill'].map((name) =>
      [`with own ${name}`, design(COMPOSITION_CASES[name], { target: 'baseColor.g' }, { source: 'angle' })]),
    ...['pulse deep', 'gradient scroll', 'charge pooled'].map((name) =>
      [`with slider ${name}`, design(STYLE_SLIDER_CASES[name], { target: 'baseColor.g' }, { source: 'angle' })]),
    ...recipes.map((recipe) => [`recipe ${recipe.name}`, design({}, ...recipe.bindings)]),
  ]);
}
