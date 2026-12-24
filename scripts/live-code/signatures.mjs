// Reads which arguments every ProffieOS style template takes from ProffieOS's
// own headers, for Live code's messages, autocomplete and help.
//
//   node scripts/live-code/signatures.mjs [ProffieOS repo] [tag]
//
// Reads the tag through git, so local changes in that folder don't matter.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const repo = process.argv[2] ?? join(homedir(), 'ProffieOS');
const ref = process.argv[3] ?? 'v7.12';
const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });
const files = git('ls-tree', '--name-only', '-r', ref, 'styles', 'functions', 'transitions')
  .split('\n').filter((f) => f.endsWith('.h') && !/pov|style_parser|blade_style/.test(f));

/** Split at top-level commas. */
function split(text) {
  const out = [];
  let depth = 0;
  let last = 0;
  for (let i = 0; i < text.length; i++) {
    if ('<('.includes(text[i])) depth++;
    else if ('>)'.includes(text[i])) depth--;
    else if (text[i] === ',' && depth === 0) { out.push(text.slice(last, i)); last = i + 1; }
  }
  out.push(text.slice(last));
  return out.map((s) => s.trim()).filter(Boolean);
}
function closing(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '<') depth++;
    else if (text[i] === '>' && --depth === 0) return i;
  }
  return -1;
}

const KIND_WORDS = [[/^(COLOR|LAYER)/i, 'color'], [/^TRANSITION/i, 'transition'], [/^(INTEGER|FUNCTION)/i, 'function']];
const kindOf = (words) => KIND_WORDS.find(([re]) => re.test(words.trim()))?.[1];
/** For parameters the comments don't describe. */
const byName = (name, returns) =>
  /(^|_)TR\d?$|TRANSITION|^(Out|In|Begin|End)Tr$/.test(name) ? 'transition'
  : /COLOR|^OFF$|^ON$/.test(name) ? 'color'
  : /MILLIS|SIZE|TOP|BOTTOM|LOCATION|POS|SPEED|FADE|WAVE|^F$|PERCENT|PULSE|EXTENSION|INT_|WIDTH|_FUNCTION$|FREQ|HZ$|MIX|GRADE|PROMILLE|CONDITION|HUE/i.test(name) ? 'function'
  : returns === 'color' && /^(T|BASE|STYLE)$/.test(name) ? 'color'
  : name === 'REST' || returns === 'color' ? 'any'
  : 'function';

const found = new Map();
for (const file of files) {
  const source = git('show', `${ref}:${file}`);
  const returns = file.startsWith('functions/') ? 'function' : file.startsWith('transitions/') ? 'transition' : 'color';
  const lines = source.split('\n');

  // Comment blocks: "Usage: X<A, B>", then "A, B: COLOR".
  const notes = new Map();
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*\/\//.test(lines[i])) continue;
    const block = [];
    while (i < lines.length && /^\s*\/\//.test(lines[i])) block.push(lines[i++].replace(/^\s*\/\/+ ?/, '').trimEnd());
    blocks.push(block);
  }
  for (const block of blocks) {
    const kinds = {};
    let names = [];
    let started = false;
    const save = () => { for (const name of names) if (!notes.has(name)) notes.set(name, { ...kinds }); };
    for (const line of block) {
      const usage = /^(?:Usage:|or:?|and:?)?\s*(\w+)<.*>?$/i.exec(line.trim());
      if (usage && /^(?:Usage|or|and)\b/i.test(line.trim()) || (usage && !started)) {
        if (/^Usage/i.test(line.trim()) && started) { save(); names = []; for (const k in kinds) delete kinds[k]; }
        names.push(usage[1]);
        started = true;
        continue;
      }
      const typed = /^([A-Z][A-Z0-9_]*(?:\s*,\s*[A-Z.][A-Z0-9_.]*)*)\s*[:=]\s*(.+)$/.exec(line.trim());
      if (typed) { for (const p of typed[1].split(/\s*,\s*/)) kinds[p] = kindOf(typed[2]); continue; }
    }
    save();
  }

  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  for (let at = code.indexOf('template'); at !== -1; at = code.indexOf('template', at + 8)) {
    const open = code.indexOf('<', at);
    if (code.slice(at + 8, open).trim()) continue;
    const close = closing(code, open);
    if (close === -1) continue;
    const declared = /^\s*(?:class|struct|using|StyleAllocator)\s+(\w+)\s*([:{;=<(]|$)/.exec(code.slice(close + 1, close + 200));
    // `class X<…>` fills in a special case of a template declared elsewhere.
    if (!declared || declared[2] === '<') continue;
    // Members of another class are indented under its braces.
    const before = code.slice(0, at);
    if ((before.match(/\{/g)?.length ?? 0) !== (before.match(/\}/g)?.length ?? 0)) continue;
    const name = declared[1];
    const note = notes.get(name);
    const params = split(code.slice(open + 1, close).replace(/\s+/g, ' ')).map((p) => {
      const [, type, dots, id, standard] = /^(class|typename|int|bool|BladeEffectType|(?:SaberBase::)?LockupType|\w+)\s*(\.\.\.)?\s*(\w*)\s*(?:=\s*(.*))?$/.exec(p) ?? [];
      const kind = type === 'int' || type === 'bool' ? 'number' : /EffectType$/.test(type) ? 'effect' : /LockupType/.test(type) ? 'lockup'
        : note?.[id] ?? note?.[id?.replace(/S$/, '')] ?? byName(id ?? '', returns);
      return { name: id || 'X', kind, rest: Boolean(dots), standard };
    });
    const old = found.get(name);
    if (old) { old.shapes.push(params); continue; }
    found.set(name, { returns, shapes: [params] });
  }
  // Names without arguments: `using X = Y<…>;`, `class X {`.
  const flat = code.replace(/template\s*<[^;{]*[;{]/g, '');
  for (const [, name] of flat.matchAll(/^\s*using\s+(\w+)\s*=/gm)) {
    if (!found.has(name)) found.set(name, { returns, shapes: [[]] });
  }
  for (const [, name] of flat.matchAll(/^class\s+(\w+)[^;]*\{/gm)) {
    if (!found.has(name) && (notes.has(name) || /^(Rainbow|TrInstant)$|F$/.test(name))) found.set(name, { returns, shapes: [[]] });
  }
}

const INTERNAL = /(Base|Helper|Finder|Selector|SVF|Wrapper|Adapter|Class|Impl|Traits|Tag|Template)(X|L|F|\d)?$|^(Style|SingleValue|Optional|Color|ChargingStyle|StyleCharging|TrConcat[23])$|^ShowColor/;
const KEEP = /^(InOutHelper[XLF]?|InOutHelperTD|LayerFunctions)$/;
/** Where the headers say too little. */
const FIX = {
  AltF: '', LayerFunctions: '...FUNCTIONS:function', StyleFire: (p) => p.replace('OFF:color', 'OFF:any'),
  Mix: 'F:function, A:color, B:color, ...MORE:color', FireConfig: (p) => p, Sum: 'A:function, ...MORE:function',
  Layers: 'BASE:color, ...LAYERS:color', SyncAltToVarianceL: '', TrConcat: 'FIRST:transition, ...REST:any',
  TrJoin: 'FIRST:transition, ...REST:transition', TrJoinR: 'FIRST:transition, ...REST:transition',
  TrSelect: 'F:function, FIRST:transition, ...REST:transition', TrRandom: 'FIRST:transition, ...REST:transition',
  TrSequence: 'FIRST:transition, ...REST:transition', Gradient: 'A:color, ...MORE:color',
  Stripes: 'WIDTH:number, SPEED:number, FIRST:color, ...REST:color', StripesX: 'WIDTH:function, SPEED:function, FIRST:color, ...REST:color',
  ColorChange: 'TRANSITION:transition, FIRST:color, ...REST:color', ColorSelect: 'SELECTION:function, TRANSITION:transition, FIRST:color, ...REST:color',
};
/** Styles whose headers call the whole thing a function. */
const RETURNS = {
  IgnitionTime: 'function', RetractionTime: 'function', FireConfig: 'fire', SyncAltToVarianceL: 'color',
  // In transitions/, but they stand where a transition's time goes.
  ...Object.fromEntries(['BendTimePow', 'BendTimePowInv', 'ReverseTime'].flatMap((n) => [[n, 'function'], [`${n}X`, 'function']])),
};

const rows = [];
for (const [name, { returns, shapes }] of [...found].sort(([a], [b]) => (a < b ? -1 : 1))) {
  if (INTERNAL.test(name) && !KEEP.test(name)) continue;
  // The declaration with defaults is the one that counts.
  const shape = shapes.find((s) => s.some((p) => p.standard !== undefined)) ?? shapes[0];
  let params = shape.map((p) => `${p.rest ? '...' : ''}${p.name}:${p.kind}${p.standard !== undefined ? '=' : ''}`).join(', ');
  if (name in FIX) params = typeof FIX[name] === 'string' ? FIX[name] : FIX[name](params);
  rows.push([name, RETURNS[name] ?? (/PtrX?$/.test(name) ? 'style' : returns), params]);
}
const colors = [...git('show', `${ref}:styles/colors.h`).matchAll(/typedef Rgb(16)?<\s*(\d+),\s*(\d+),\s*(\d+)\s*>\s*(\w+)/g)]
  .map(([, wide, r, g, b, name]) => [name, ...[r, g, b].map((v) => (wide ? Math.round(v / 257) : Number(v)))]);

const base = git('show', `${ref}:common/saber_base.h`);
const effects = [...base.matchAll(/^\s*DEFINE_EFFECT\((\w+)\)/gm)].map((m) => `EFFECT_${m[1]}`);
const lockups = [...(/enum LockupType \{([\s\S]*?)\}/.exec(base)?.[1] ?? '').matchAll(/^\s*(LOCKUP_\w+)/gm)].map((m) => m[1]);
const slots = [...git('show', `${ref}:styles/edit_mode.h`).matchAll(/^\s*(\w+_ARG) = \d+/gm)].map((m) => m[1]);
const words = (list) => list.join(' ').replace(/(.{80,110}?) /g, '$1 \' +\n  \'');

const out = `// Generated by scripts/live-code/signatures.mjs from ProffieOS ${ref}. Do not edit.
//
// Every style template a design may use: what it gives, then its arguments as
// name:kind. "=" marks one that can be left out, "..." any number of them.
// \`number\` needs a plain whole number; \`function\` needs a function such as Int<5>.

export const PROFFIE_SIGNATURES: Readonly<Record<string, readonly [gives: string, takes: string]>> = {
${rows.map(([name, returns, params]) => `  ${name}: ['${returns}', '${params}'],`).join('\n')}
};

/** ProffieOS's named colors, as it defines them. */
export const PROFFIE_COLORS: Readonly<Record<string, readonly [r: number, g: number, b: number]>> = {
${colors.map(([name, ...rgb]) => `  ${name}: [${rgb.join(', ')}],`).join('\n')}
};

export const PROFFIE_EFFECTS: readonly string[] = ('${words(effects)}').split(' ');

/** In code these need \`SaberBase::\` in front. */
export const PROFFIE_LOCKUPS: readonly string[] = ('${words(lockups)}').split(' ');

/** The numbered places of Edit Mode, for RgbArg and IntArg. */
export const PROFFIE_ARGUMENTS: readonly string[] = ('${words(slots)}').split(' ');
`;
if (process.argv.includes('--print')) console.log(out);
else writeFileSync(join(import.meta.dirname, '../../packages/codegen/src/liveCode/signatures.ts'), out);
console.error(`${rows.length} templates, ${colors.length} colors`);
