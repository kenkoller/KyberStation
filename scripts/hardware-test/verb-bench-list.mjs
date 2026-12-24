// The presets verb-bench.sh walks through: name <TAB> style string <TAB> what
// the app tells the user. One design per runtime verb the mapper uses.

const { mapBladeConfigToRuntimeStyle: map, buildStandardStyleString } =
  await import(new URL('../../packages/codegen/dist/index.js', import.meta.url));
// Effect colors that can't be mistaken for each other or for the blade.
const base = {
  baseColor: { r: 0, g: 140, b: 255 }, clashColor: { r: 255, g: 0, b: 255 },
  blastColor: { r: 0, g: 255, b: 0 }, lockupColor: { r: 255, g: 200, b: 80 },
  ignition: 'standard', retraction: 'standard', ignitionMs: 1000, retractionMs: 2000, shimmer: 0, ledCount: 144,
};
const rows = [['standard (plain blue)', buildStandardStyleString({
  color: base.baseColor, clashColor: base.clashColor, extensionMs: 1000, retractionMs: 2000,
}), 'Not used by the app. Plain blade; magenta clash.']];
const styles = [
  ['stable', {}], ['gradient', { gradientEnd: { r: 255, g: 0, b: 0 } }], ['unstable', {}], ['fire', {}],
  ['ember', {}], ['pulse', {}], ['aurora', {}], ['prism', {}], ['sithFlicker', {}], ['tempoLock', {}],
];
for (const [style, extra] of styles) {
  const m = map({ ...base, style, ...extra });
  rows.push([`${m.verb} (${style}, ${m.fidelity})`, m.styleString, m.note]);
}
console.log(rows.map((r) => r.join('\t')).join('\n'));
