// The reference on /docs. Only the server page imports this file, so the
// packages it reads its lists from never reach the browser.

import {
  BUILT, CUSTOM_CURVE, EFFECT_LOOKS, IGNITION_STEPS, LOOK_EFFECTS, MAX_LAYERS, MAX_PHASES, MAX_REACTIONS, MAX_STEPS, PACES,
  PHASE_TRIGGERS, PLAIN_LOOKS, REACTION_ACTIONS, REACTION_TRIGGERS, SHORTEST_SOUND_MS, takesPace, type LookEffect, type StepKind,
} from '@kyberstation/codegen';
import { generateStyleCode } from '@kyberstation/codegen';
import { BLADE_LENGTH_PRESETS, type BladeConfig } from '@kyberstation/engine';
import { ALL_PRESETS } from '@kyberstation/presets';
import { BLADE_STYLES, INTERACTIVE_STYLES } from '@/components/editor/blade-style/styleCatalog';
import { COMBAT_EFFECTS } from '@/components/editor/combat-effects/effectCatalog';
import { FLASH_GUIDE_URL, ISSUES_URL } from '@/components/guides/guides';
import { CANVAS_THEMES } from '@/lib/canvasThemes';
import { ALL_EXTENDED_THEMES } from '@/lib/extendedThemes';
import { BLADE_CONTROL_SHORTCUTS, EDITOR_SHORTCUTS, EFFECT_SHORTCUTS } from '@/lib/keyboardShortcuts';
import { IGNITION_STYLES, RETRACTION_STYLES, type TransitionStyle } from '@/lib/transitionCatalogs';
import type { ReferenceItem, ReferenceSection } from './searchReference';

const HARDWARE_URL = 'https://github.com/kenkoller/KyberStation/blob/main/docs/HARDWARE_COMPATIBILITY.md';
const ROUTING_URL = 'https://github.com/kenkoller/KyberStation/blob/main/docs/user-guide/README.md';

// ─── Lists that follow the code ───

const STYLE_TEXT: Record<string, string> = {
  stable: 'One steady color, with a little shimmer if you want it. A good place to start.',
  unstable: 'Crackling and uneven, with white-hot spikes, like Kylo Ren’s blade.',
  fire: 'Flames that move along the blade.',
  pulse: 'The whole blade gets brighter and dimmer in a steady rhythm.',
  rotoscope: 'A bright core and a soft shimmer, like the first films.',
  gradient: 'Fades from one color at the hilt to another at the tip.',
  photon: 'Fast points of light with white-hot highlights.',
  plasma: 'Restless arcs with bright edges.',
  crystalShatter: 'Pieces of crystal with visible cracks between them.',
  aurora: 'Slow bands of changing color, like northern lights.',
  cinder: 'A dark blade with glowing hot spots.',
  prism: 'The whole rainbow, moving along the blade. It ignores the blade color.',
  dataStream: 'Bright packets that race from hilt to tip over a dim blade.',
  gravity: 'The color gathers at the end that points down.',
  ember: 'Glowing embers that drift up the blade.',
  automata: 'A pattern that grows from a simple rule, one step at a time.',
  helix: 'Two strands in two colors that wind around each other.',
  candle: 'A warm flame that flickers more near the tip.',
  shatter: 'Pieces that pulse on their own, with bright lines between them.',
  neutron: 'A bright point that bounces along the blade and leaves a trail.',
  torrent: 'Fast streaks of light that run from hilt to tip.',
  moire: 'Two fine patterns that overlap and make slow waves.',
  cascade: 'Bands of light that fall from the tip to the hilt.',
  vortex: 'Two spirals that turn around the blade.',
  nebula: 'Drifting clouds with small flares.',
  tidal: 'Waves with bright crests.',
  mirage: 'A shimmer like the air above a hot road.',
  painted: 'Colors that you place along the blade yourself.',
  imageScroll: 'Shows a picture one column at a time, for photos with a long exposure. The saber shows it as 24 columns of 16 colors at most, and it takes about 20 KB of the firmware.',
  sithFlicker: 'The whole blade drops to almost dark, several times a second.',
  bladeCharge: 'The color gathers at the tip as you swing faster.',
  darksaber: 'Bright at the hilt and the tip, almost black in between. It ignores the blade color.',
  tempoLock: 'Pulses at a tempo you set in beats per minute.',
};

const interactive = new Set(INTERACTIVE_STYLES.map((s) => s.id));
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const calmStyles: ReferenceItem[] = BLADE_STYLES.filter((s) => !interactive.has(s.id)).map((s) => ({
  name: s.label,
  text: STYLE_TEXT[s.id] ?? `${s.desc}.`,
}));
export const STYLE_COUNT = calmStyles.length + INTERACTIVE_STYLES.length;

const EFFECT_TEXT: Record<string, string> = {
  clash: 'Two blades hit.',
  blast: 'The blade stops a blaster bolt.',
  stab: 'You thrust with the tip.',
  lockup: 'Two blades pressed together.',
  drag: 'You pull the tip along the ground.',
  melt: 'The tip burns through a door.',
  lightning: 'The blade blocks lightning.',
  force: 'You press the Force button.',
};

const effects: ReferenceItem[] = COMBAT_EFFECTS.map((e) => ({
  name: e.label,
  keys: e.shortcut ?? undefined,
  text: `${EFFECT_TEXT[e.id] ?? `${e.desc}.`} Plain: ${lower(PLAIN_LOOKS[e.id as LookEffect])}`,
}));
const lookCount = Object.values(EFFECT_LOOKS).reduce((n, looks) => n + looks.length, 0);
const lookParts = LOOK_EFFECTS.map((effect) => ({
  title: `${effect === 'swing' ? 'Swing' : COMBAT_EFFECTS.find((e) => e.id === effect)!.label} looks (${EFFECT_LOOKS[effect].length})`,
  items: EFFECT_LOOKS[effect].map((look) => ({ name: look.label, text: look.about })),
}));

const IGNITION_TEXT: Record<string, string> = {
  standard: 'Grows from hilt to tip at an even speed.',
  scroll: 'The same as Standard.',
  spark: 'Grows from the hilt with a bright spark in front.',
  center: 'Starts in the middle and grows both ways.',
  wipe: 'Like Standard, with a softer front edge.',
  stutter: 'Moves forward in jerks.',
  glitch: 'Random pixels light up ahead of the blade.',
  twist: 'Grows with a wave that follows how you twist the hilt.',
  swing: 'Fills faster when you swing.',
  stab: 'A fast burst from the middle.',
  crackle: 'Random parts flicker on until the blade is full.',
  fracture: 'Light spreads from several cracks at once.',
  'flash-fill': 'A white flash, then the color fills in.',
  'pulse-wave': 'Four waves, each reaching further than the last.',
  'drip-up': 'Rises like liquid, with drops in front.',
  hyperspace: 'A bright point at the hilt, streaks, then a solid blade.',
  summon: 'Scattered points grow until they meet.',
  seismic: 'A thick wave that leaves the blade shaking.',
  'custom-curve': 'Grows from the hilt. You draw how fast.',
  gravity: 'Light with weight. It falls out of a blade that points down, and has to climb one that points up.',
  fulcrum: 'A hot point appears where your twist puts it, then opens both ways.',
  'whip-crack': 'Hold still and it unrolls gently. Swing, and it is there at once, with a white shock running back from the tip.',
  spring: 'Shoots past its length, bounces back and settles.',
  collision: 'Light races in from both ends, meets in the middle and throws a shock wave back out.',
  fuse: 'A spark climbs the dark blade and leaves embers behind. Then the fire takes.',
  'count-in': 'A third, two thirds, the whole blade, each with a blink. Then it comes on.',
  misfire: 'Coughs and dies, coughs louder and dies again, then catches.',
  overpressure: 'A white glow builds at the hilt until it bursts up the blade.',
  slingshot: 'A bright bead is pulled from the tip down to the hilt, then let go.',
  'light-printer': 'Three passes from hilt to tip, each one brighter.',
  zipper: 'Every other piece lights on the way up, and the gaps close on the way back.',
  built: 'Your own steps on a timeline. See below.',
};

const RETRACTION_TEXT: Record<string, string> = {
  standard: 'Shrinks from tip to hilt at an even speed.',
  scroll: 'The same as Standard.',
  fadeout: 'The whole blade gets dimmer.',
  center: 'Shrinks from both ends to the middle.',
  shatter: 'Breaks into pieces that go dark.',
  dissolve: 'Pixels go out in a random order.',
  flickerOut: 'Goes out from the tip, flickering like an old lamp.',
  unravel: 'Unwinds from the tip like a thread.',
  drain: 'Runs out from hilt to tip.',
  implode: 'Falls in from both ends to one point.',
  evaporate: 'Small groups flash white and disappear.',
  spaghettify: 'Stretches toward the hilt, as if a black hole pulls it in.',
  'custom-curve': 'Shrinks to the hilt. You draw how fast.',
  'last-gasp': 'Sinks, gasps back up, then goes.',
  smoulder: 'Burns down to glowing coals that go out from the tip.',
  hourglass: 'Runs out of whichever end is lower. Held level, it runs out of both.',
  'tape-measure': 'Creeps back at first, then snaps in with a flash at the hilt.',
  'tube-tv': 'A white flash, then the blade shrinks to a bright dot that lingers, like an old television.',
  brownout: 'Loses power in trembling steps, with one last surge.',
  unzip: 'Every other piece goes out on the way down, the rest on the way back.',
  'flick-off': 'Swing as you turn it off and the light flies off the tip. Held still, it sinks into the hilt.',
  sever: 'Cut in two where your twist puts it, with burning edges.',
  built: 'Your own steps on a timeline. See below.',
};

const BASE = {
  name: 'Reference',
  baseColor: { r: 0, g: 0, b: 255 },
  clashColor: { r: 255, g: 255, b: 255 },
  lockupColor: { r: 255, g: 255, b: 0 },
  blastColor: { r: 255, g: 255, b: 255 },
  style: 'stable',
  ignition: 'standard',
  retraction: 'standard',
  ignitionMs: 300,
  retractionMs: 500,
  shimmer: 0.1,
  ledCount: 144,
} satisfies BladeConfig;

const STEP_TEXT: Record<StepKind, string> = {
  wipe: 'Lights the blade, or puts it out, from the hilt, the tip, the middle or both ends.',
  fade: 'Lights the whole blade at once, or dims it.',
  slide: 'Moves the end of the blade to a place you choose. Use several to go back and forth.',
  flash: 'The whole blade flashes in a color.',
  fill: 'A color fills the blade, then fades.',
  wave: 'A bright ring runs along the blade.',
  glow: 'A glow that grows at one point.',
  sparks: 'Small sparks all over.',
  flicker: 'The blade trembles.',
  pause: 'Nothing happens. It holds the end back when it comes last.',
};

const PACE_TEXT: Record<(typeof PACES)[number]['id'], string> = {
  linear: 'The same speed all the way. Every design starts with this.',
  'ease-in-quad': 'Slow at first, then faster and faster.',
  'ease-in-quart': 'Hardly moves at first, then rushes.',
  'ease-out-quad': 'Fast at first, then slower.',
  'ease-out-quart': 'Most of it at once, then the last bit slowly.',
  'ease-in-out-cubic': 'Slow to start and slow to arrive, fast in between.',
  bounce: 'Two small hops, then all the way.',
};

/** Several animations share one ProffieOS transition; say which, from the exported code. */
function transitions(kind: 'ignition' | 'retraction', list: readonly TransitionStyle[], text: Record<string, string>) {
  const first = new Map<string, string>();
  return list.map(({ id, label, desc }): ReferenceItem => {
    const code = generateStyleCode({ ...BASE, [kind]: id });
    const same = id === BUILT ? undefined : first.get(code);
    if (!same) first.set(code, label);
    const about = text[id] ?? `${desc}.`;
    const plainFade = kind === 'ignition' && id === 'drip-up' ? ' On the saber it is a plain fade.' : '';
    return {
      name: label,
      text: same && id !== 'scroll' ? `${about} On the saber it is the same as ${same}.` : about + plainFade,
    };
  });
}

const paceable = [
  ...IGNITION_STYLES.map((s) => ({ ...s, ...takesPace(s.id, 'ignition') })),
  ...RETRACTION_STYLES.map((s) => ({ ...s, ...takesPace(s.id, 'retraction') })),
].filter((s) => !s.ownCode && s.id !== CUSTOM_CURVE);
const ownPace = paceable.filter((s) => !s.any).map((s) => s.label);
const cantBounce = paceable.filter((s) => s.any && !s.bounce).map((s) => s.label);

const themeNames = (themes: ReadonlyArray<{ label: string }>) => themes.map((t) => t.label).join(', ');
const lengths = Object.values(BLADE_LENGTH_PRESETS)
  .map((b) => `${b.inches} inches: ${b.ledCount}`)
  .join(', ');

// ─── The reference ───

export const REFERENCE: readonly ReferenceSection[] = [
  {
    id: 'glossary',
    title: 'Words you will see',
    parts: [
      {
        items: [
          { name: 'Baselit', text: 'A blade lit by a few LEDs in the hilt. It can’t show moving patterns, so most of what you see here won’t work on it.' },
          { name: 'Blast', text: 'A blaster bolt that hits the blade.' },
          { name: 'Board', text: 'The small computer in the hilt. Shops also call it a core.' },
          { name: 'CFX', text: 'A saber board by Plecter Labs, with its own files. KyberStation can only give you notes for it.' },
          { name: 'Chassis', text: 'The holder in the hilt with the board, battery and speaker. Here it means which saber you have.' },
          { name: 'Clash', text: 'Two blades that hit each other.' },
          { name: 'config.h', text: 'The settings file that ProffieOS is built from: your presets, how the saber is wired and which buttons do what.' },
          { name: 'DFU mode', text: 'The state in which a board accepts new software over USB.' },
          { name: 'Drag', text: 'The tip pulled along the ground.' },
          { name: 'Firmware', text: 'The software that runs on the saber.' },
          { name: 'Flashing', text: 'Putting new firmware on the saber over USB.' },
          { name: 'Golden Harvest', text: 'Another saber board, also called GHv3 or GHv4. KyberStation can only give you notes for it.' },
          { name: 'Kyber Code', text: 'The code in a share link. It holds the whole design.' },
          { name: 'Lockup', text: 'Two blades pressed against each other.' },
          { name: 'Melt', text: 'The tip pushed into something, like a door.' },
          { name: 'Neopixel', text: 'A blade with LEDs along its whole length. Each one can have its own color.' },
          { name: 'Preset', text: 'One blade on your saber: a look and its sounds. You step through them with a button.' },
          { name: 'Proffieboard', text: 'An open-source saber board by Fredrik Hübinette. It runs ProffieOS.' },
          { name: 'ProffieOS', text: 'The open-source software on a Proffieboard. KyberStation writes for version 7.x.' },
          { name: 'Prop file', text: 'The part of ProffieOS that decides what buttons and gestures do. The usual one here is by Fett263.' },
          { name: 'Runtime presets', text: 'Presets in a file on the SD card. The saber reads them without new firmware.' },
          { name: 'SmoothSwing', text: 'A way to mix swing sounds so they follow how fast you swing.' },
          { name: 'Sound font', text: 'A folder with the sounds for one preset: hum, swings, clashes and more.' },
          { name: 'Xenopixel', text: 'A saber board that reads its settings from the SD card.' },
        ],
      },
    ],
  },
  {
    id: 'getting-started',
    title: 'The two editors',
    parts: [
      {
        text: ['Both editors change the same design. You can move between Simple and Advanced at any time with the switch at the top.'],
      },
      {
        title: 'Simple',
        text: ['New visitors start here. Under the blade are buttons to try it, and five tabs.'],
        items: [
          { name: 'Pick a look', text: 'Ready-made blades to start from.' },
          { name: 'Color', text: 'The colors of the blade and its effects.' },
          { name: 'Ignition', text: 'How it turns on and off, and how fast.' },
          { name: 'How it reacts', text: 'What a swing and a clash do.' },
          { name: 'Put it on my saber', text: 'Asks which saber you have and shows the way that fits.' },
        ],
      },
      {
        id: 'workbench-layout',
        title: 'Advanced',
        text: [
          'On a computer, Quick Controls are to the left of the blade and the numbers to the right of it. The list below opens every other part. On a tablet or phone the same parts are in a smaller layout.',
        ],
        items: [
          { name: 'Setup', text: 'Your sabers, and the blade and battery in them.' },
          { name: 'Design', text: 'Style, color, ignition, effects, layers, phases, and Live code to write a blade yourself.' },
          { name: 'Reactivity', text: 'Your own reactions, routing, a motion simulation, and gestures.' },
          { name: 'Output', text: 'Sound, and everything to put the blade on your saber.' },
        ],
      },
    ],
  },
  {
    id: 'blade-styles',
    title: 'Blade styles',
    parts: [
      { text: [`There are ${STYLE_COUNT} styles. A style decides how the light moves. You choose the colors.`] },
      {
        title: 'Styles that react to you',
        text: [`${INTERACTIVE_STYLES.length} styles answer to how you hold, swing and hit. In the editor, use the buttons under the blade or Motion Simulation to try them.`],
        items: INTERACTIVE_STYLES.map((s) => ({ name: s.label, text: `${s.desc}.` })),
      },
      { title: 'The other styles', items: calmStyles },
    ],
  },
  {
    id: 'effects',
    title: 'Effects',
    parts: [
      {
        text: [
          `An effect is what the blade does when something happens to it. There are ${effects.length}, all of them on your saber too. The key in front plays it in the editor.`,
          'Lockup, Drag, Melt and Lightning stay on. Press the key again to stop them.',
        ],
        items: effects,
      },
      {
        title: 'Looks',
        text: [
          `Each effect has a plain version and a choice of looks, and so do swings: ${lookCount} in all. Pick them in Advanced, under Combat Effects. Try it plays one on the blade, and each has sliders of its own, such as size, length or speed.`,
          'The saber works them out while it runs: how hard the hit was, how long you hold a lockup, how fast you swing. It can’t tell where it was hit, so a hit lands in a new spot each time. Looks need new software on the saber: SD card presets leave them out.',
        ],
      },
      ...lookParts,
    ],
  },
  {
    id: 'ignition',
    title: 'Ignition and retraction',
    parts: [
      {
        text: [
          'Ignition is how the blade turns on, retraction how it turns off. You can mix any two and set how long each takes.',
          'ProffieOS can’t draw all of the older ones, so some are simpler on the saber than here. The lists say which. From Gravity and Last Gasp on, the preview runs the code your saber gets.',
          'The newer ones have not been tried on a saber yet. They need new software on it: SD card presets keep their own ignition.',
        ],
      },
      { title: `Ignitions (${IGNITION_STYLES.length})`, items: transitions('ignition', IGNITION_STYLES, IGNITION_TEXT) },
      { title: `Retractions (${RETRACTION_STYLES.length})`, items: transitions('retraction', RETRACTION_STYLES, RETRACTION_TEXT) },
      {
        id: 'ignition-steps',
        title: 'Build your own',
        text: [
          `Choose Build Your Own on the Ignition & Retraction page. You get a timeline with up to ${MAX_STEPS} steps, one for each direction. Steps can overlap. Drag them, or use the arrow keys, with Shift for the length.`,
          'Start from a ready-made one if you like, or turn your ignition around for the retraction. Your steps stay in the design when you try another ignition.',
        ],
        items: IGNITION_STEPS.map((s) => ({ name: s.label, text: STEP_TEXT[s.id] })),
      },
      {
        id: 'pace',
        title: 'Pace',
        text: [
          'How an ignition or retraction gets going. The time stays the one you set. At any pace but Even, the preview runs the code your saber gets.',
          `Some have a pace of their own, and the page says so: ${ownPace.join(', ')}, and the newer ones from Gravity and Last Gasp on. ${cantBounce.join(', ')} can’t bounce.`,
          'Custom Curve is a wipe whose pace you draw, with two handles. Your saber follows the line within a few percent.',
        ],
        items: PACES.map(({ id, label }) => ({ name: label, text: PACE_TEXT[id] })),
      },
      {
        id: 'match-sound',
        title: 'As long as the sound',
        text: [
          'Ignition, retraction, blasts, and clashes with stabs can each last as long as the sound your saber plays with them. It works with every ignition.',
          `Without a sound, or with one shorter than ${SHORTEST_SOUND_MS} ms, the saber uses the time you set. The preview uses the average length of the sounds in the font you loaded, and the time you set when there is no font.`,
        ],
      },
    ],
  },
  {
    id: 'layers-and-reactions',
    title: 'Layers, reactions and phases',
    parts: [
      { text: ['All three are in Advanced and work on top of any style. They are made to run on the saber too, but have not been tried on one yet. They need new software on it: SD card presets leave them out.'] },
      {
        title: 'Layers',
        text: [`Up to ${MAX_LAYERS} colors or styles stacked on your blade style. Each has a place, soft edges and a strength.`],
        items: [
          { name: 'Drift, run to the tip, run to the hilt', text: 'The layer moves by itself, at the speed you set.' },
          { name: 'Follow the tilt or the roll', text: 'It slides along the blade as you hold the hilt differently.' },
          { name: 'Pushed by a swing or the sound', text: 'It rides toward the tip, then comes back.' },
        ],
      },
      {
        title: `What can set off a reaction (${REACTION_TRIGGERS.length})`,
        text: [`Up to ${MAX_REACTIONS} in one design. Anything that lasts, such as pointing down, can also be a condition for another reaction.`],
        items: REACTION_TRIGGERS.map((t) => ({
          name: capital(t.label),
          text: [t.amount ? `You set: ${t.amount.label.toLowerCase()}.` : 'Nothing to set.', t.gradual ? 'It can also grow: the more, the stronger.' : ''].filter(Boolean).join(' '),
        })),
      },
      {
        title: `What the blade can do (${REACTION_ACTIONS.length})`,
        items: REACTION_ACTIONS.map((a) => ({
          name: capital(a.label),
          text: a.look
            ? a.place ? 'In one place, or in a new spot each time.' : 'The whole blade.'
            : a.place ? 'All along the blade, in one place, or in a new spot each time.' : 'From the hilt up.',
        })),
      },
      {
        title: 'Phases',
        text: [
          `Up to ${MAX_PHASES} complete looks in one preset, each with its own style, colors, effects, layers, reactions and routing. They share the ignition and the retraction. The saber goes to the next one, with a blend you set, when:`,
        ],
        items: PHASE_TRIGGERS.map((t) => ({
          name: capital(t.label),
          text: t.id === 'menu' ? 'The usual choice. The Phases page says which buttons do it with your prop file.'
            : t.id === 'ability' ? 'Turn right for the next phase and left for the one before. Only with the Fett263 prop file.'
            : t.amount ? `You set: ${t.amount.label.toLowerCase()}.` : 'It switches by itself, without a menu.',
        })),
      },
    ],
  },
  {
    id: 'parameters',
    title: 'Parameters',
    parts: [
      { text: ['These sliders are in Advanced, in Quick Controls next to the blade. They work with every style, unless it says otherwise. They are exported with your design, but most have not been tried on a saber yet. They need new software on it: SD card presets leave them out.'] },
      {
        title: 'Noise & Texture',
        text: ['Patches of shade that drift along the blade. Turn up Intensity (or Noise at the top) first.'],
        items: [
          { name: 'Scale', text: 'The size of the patches.' },
          { name: 'Speed', text: 'How fast they drift.' },
          { name: 'Octaves', text: 'More, finer patches. Each one makes the exported style a little bigger.' },
          { name: 'Turbulence', text: 'Patches speed up and slow down at random.' },
        ],
      },
      {
        title: 'Motion Reactivity',
        items: [
          { name: 'Swing Brighten', text: 'Makes the blade brighter when you swing. Swing FX at the top is the same slider.' },
          { name: 'Swing Color', text: 'The blade moves to this color when you swing.' },
          { name: 'Swing Sensitivity', text: 'How gentle a swing those two react to.' },
          { name: 'Smoothing', text: 'How slowly they fade after a swing. At 100 it takes two seconds.' },
          { name: 'Angle Influence', text: 'Bright pointing up, dim pointing down.' },
          { name: 'Twist Response', text: 'Twisting the hilt turns the color.' },
        ],
      },
      {
        title: 'Color Dynamics',
        items: [
          { name: 'Shimmer', text: 'Small changes in brightness. Used by Stable, Unstable, Rotoscope, Gradient, Prism and Painted.' },
          { name: 'Hue Shift Speed', text: 'Goes around the color wheel, up to 30 times a minute. White has no hue, so it stays white.' },
          { name: 'Saturation Pulse', text: 'The color pales and comes back, 15 times a minute.' },
          { name: 'Brightness Wave', text: 'Bands of shade that travel along the blade. Wave at the top is the same slider.' },
          { name: 'Flicker Rate and Depth', text: 'The whole blade dims at random: how often, and how far.' },
        ],
      },
      {
        title: 'Spatial Pattern',
        items: [
          { name: 'Wave Speed', text: 'How fast Brightness Wave bands travel. Also the waves of Moiré.' },
          { name: 'Direction', text: 'Where the bands travel: to the tip, to the hilt, or between the center and the ends.' },
          { name: 'Spread', text: 'How wide a band is.' },
          { name: 'Phase', text: 'Adds a second band behind the first. At 180° they are evenly spaced.' },
          { name: 'Wave Frequency', text: 'How many waves fit on the blade. Used by Moiré and Vortex.' },
        ],
      },
      {
        title: 'Blend & Layer',
        text: ['Mixes a second style into the first. The export holds both, so it takes about twice the space.'],
        items: [
          { name: 'Mix Amount', text: 'How much of the second style shows.' },
          { name: 'Mask', text: 'Where it shows: everywhere, more toward the tip, in random specks, or in a patch that wanders along the blade.' },
        ],
      },
      {
        title: 'Tip & Emitter',
        items: [
          { name: 'Tip Color, Length and Fade', text: 'Another color at the tip. Nothing changes until you pick a color.' },
          { name: 'Emitter Flare and Width', text: 'A white glow where the blade leaves the hilt.' },
        ],
      },
      {
        title: 'A style’s own sliders',
        text: ['Some styles have extra sliders under Blade Style. All of them are exported.'],
        items: [
          { name: 'Fire', text: 'How high the flames reach, how much they spark and how fast they move.' },
          { name: 'Plasma Storm', text: 'How fast the arcs run along the blade.' },
          { name: 'Gradient', text: 'How fast the colors scroll. At 0 they stand still.' },
          { name: 'Pulse', text: 'How fast it pulses, and how dark it gets in between.' },
          { name: 'Unstable', text: 'How much it flares.' },
          { name: 'Blade Charge', text: 'How much brighter the tip gets, and how much of the light gathers there.' },
          { name: 'Aurora, Prism, Sith Flicker and Tempo Lock', text: 'Their speed, and the number of bands or how dark they get.' },
        ],
      },
    ],
  },
  {
    id: 'shortcuts',
    title: 'Keyboard shortcuts',
    parts: [
      { text: ['Keys don’t work while you type in a text field. On Windows and Linux, use Ctrl instead of ⌘.'] },
      {
        title: 'Blade',
        items: BLADE_CONTROL_SHORTCUTS.map((s) => ({ keys: s.key, name: s.label, text: s.key === 'Space' ? 'Turns the blade on or off.' : 'Playback at a quarter, half, normal or double speed.' })),
      },
      {
        title: 'Effects',
        items: EFFECT_SHORTCUTS.map((s) => ({
          keys: s.key,
          name: s.label,
          text: s.sustained ? 'Press again to stop.' : 'Plays once.',
        })),
      },
      {
        title: 'Both editors',
        items: [
          { keys: '⌘Z', name: 'Undo', text: 'Takes back the last change.' },
          { keys: '⌘⇧Z', name: 'Redo', text: 'Brings it back. ⌘Y does the same.' },
        ],
      },
      {
        title: 'Advanced, on a computer',
        items: [
          ...EDITOR_SHORTCUTS.filter((s) => /^⌘[1-4]$/.test(s.key)).map((s) => ({ keys: s.key, name: s.label, text: 'Opens this part.' })),
          { keys: '⌘5', name: 'All States', text: 'Shows the blade in all its states at once: off, turning on, a clash and so on.' },
          { keys: '⌘K', name: 'Command palette', text: 'Finds any command by name.' },
          { keys: '?', name: 'Shortcut list', text: 'F1 opens it too.' },
          { keys: 'O', name: 'Turn the blade', text: 'Upright or flat, in fullscreen.' },
          { keys: 'Esc', name: 'Close', text: 'Leaves fullscreen or closes a window.' },
        ],
      },
    ],
  },
  {
    id: 'preview',
    title: 'The preview',
    parts: [
      {
        title: 'Hardware Preview',
        text: [
          'Hardware Preview runs the same ProffieOS code you export and shows the LEDs it would light. It is on by default. You can turn it off with HW above the blade in Advanced. Then you see KyberStation’s own drawing, which is less exact.',
          'It also runs the newer ignitions and retractions and the ones you build. The older ones are our own drawing.',
        ],
      },
      {
        title: 'To the eye, On camera',
        text: ['Changes how the light glows on your screen: as you see it in a room, or as a camera sees it. The design stays the same.'],
      },
      {
        id: 'global-pause',
        title: 'Pause and speed',
        text: [
          'Pause stops everything that moves. Press it again to go on. Hold Shift when you press it to stop everything except the blade.',
          'The speed button next to it slows the blade down, which helps to study an effect.',
        ],
      },
      {
        id: 'fullscreen-preview',
        title: 'Fullscreen',
        text: ['Shows only the blade. The buttons hide after 3 seconds. Move the mouse or touch the screen to bring them back. On a phone, Use as hilt lets you swing the phone itself.'],
      },
      {
        id: 'visualization-stack',
        title: 'The numbers next to the blade',
        text: ['Advanced can draw what each LED does along the blade.'],
        items: [
          { name: 'LED pixels', text: 'The exact color of each LED.' },
          { name: 'RGB + luma', text: 'Red, green, blue and brightness.' },
          { name: 'Power draw', text: 'Estimated current per LED.' },
          { name: 'Hue and saturation', text: 'Which color, and how strong it is.' },
          { name: 'Effect overlay', text: 'Where an effect is active.' },
          { name: 'Swing response', text: 'How fast the blade swings.' },
          { name: 'Transition', text: 'How far ignition or retraction has come.' },
          { name: 'Audio waveform', text: 'The sound that is playing.' },
        ],
      },
    ],
  },
  {
    id: 'saving',
    title: 'Saving and sharing',
    parts: [
      {
        id: 'user-presets',
        title: 'Save',
        text: [
          'Save keeps a blade in this browser, with a name, tags, notes and a picture. If you opened a saved blade, Save updates it and Save as new makes a copy.',
          'The blade you are working on is kept between visits, even if you don’t save it.',
          'Clearing the site data in your browser deletes your blades. Make a backup of the ones you like.',
        ],
      },
      {
        title: 'Gallery',
        text: [
          `The gallery has ${ALL_PRESETS.length} ready-made blades. It opens on shelves, with your own saved blades and favorites first. See all shows everything, with search and filters.`,
        ],
      },
      {
        title: 'Backup',
        text: ['In the gallery, under Yours, Export all downloads one file with all your blades. Import brings them back, on any computer.'],
      },
      {
        title: 'Share',
        text: ['Share copies a link. The whole design is in the link, so nothing is uploaded and no account is needed.'],
      },
      {
        id: 'undo-redo',
        title: 'Undo',
        text: ['Undo goes back up to 50 steps. The list is empty again after you reload the page.'],
      },
      {
        title: 'Files',
        items: [
          { name: '.kyberstation.json', text: 'One design. Export and import it under Output, config.h.' },
          { name: '.kyberstation-card.json', text: 'The list of presets for one SD card, from Saber Profiles.' },
          { name: 'config.h', text: 'Files made by KyberStation carry the design in a comment. Paste one back under Output, config.h, to go on with it.' },
        ],
      },
    ],
  },
  {
    id: 'hardware',
    title: 'Your saber’s hardware',
    parts: [
      { text: ['In Advanced, under Setup, Hardware. Set this to match your saber.'] },
      {
        items: [
          { name: 'Board', text: 'The board in your hilt. It decides what the preview shows and which files you can export.' },
          { name: 'Shape', text: 'For the preview only. Staff, Crossguard, Triple and Inquisitor are a beta. The blades in config.h come from the saber you picked.' },
          { name: 'Length', text: `Sets the number of LEDs. ${lengths}.` },
          { name: 'LED count', text: 'Type the real number if yours is different. If it is wrong, the tip stays dark or the colors stretch past the end. It is saved with your saber and goes into config.h.' },
          { name: 'Strips', text: 'How many LED strips are in the blade, from 1 to 5. For the preview and the power estimate.' },
          { name: 'Brightness', text: 'For the preview and the power estimate. Your saber runs at full brightness.' },
          { name: 'Battery', text: 'For the running time and the warning.' },
        ],
      },
      { id: 'saber-profiles', title: 'Saber Profiles', text: ['A profile holds one saber: which chassis it has, and the list of presets for its SD card. Make one per saber. You can add presets from the gallery, from your own blades or from the open design, and change their order by dragging or with Alt and the arrow keys. This list is the queue: config.h, the ZIP and the SD card are made from it.'] },
      { title: 'What we have tested', text: ['Firmware made here works on the 89sabers V3.9 and V3.9-BT, one of each. A plain Proffieboard has not been tried yet. The code for it does compile.'], links: [{ label: 'Tested sabers', href: HARDWARE_URL }] },
    ],
  },
  {
    id: 'power-draw',
    title: 'Power and battery',
    parts: [
      {
        items: [
          { name: 'One LED', text: 'Up to 20 mA for each of red, green and blue, so 60 mA for full white.' },
          { name: 'A whole blade', text: '144 LEDs at full white ask for about 8.6 A. One pure color asks for a third of that.' },
          { name: 'The board', text: 'The app warns you above 5 A. That is our own careful limit: the maker of the Proffieboard doesn’t name one.' },
          { name: 'The battery', text: 'Each battery also has its own limit. A basic 18650 gives about 10 A, a good one 15 A or more.' },
          { name: 'In the editor', text: 'Hardware shows the estimate for your blade. The bar at the bottom warns you when it is too much.' },
          { name: 'Battery time', text: 'Output, What it costs, plays a typical minute on your blade and works out the hours from it. It lists what it assumes.' },
          { name: 'maxLedsPerStrip', text: 'This line in config.h reserves memory. It doesn’t limit the power.' },
        ],
      },
      { text: ['These are estimates. Your builder or the shop knows the real limits of your saber.'] },
    ],
  },
  {
    id: 'sounds',
    title: 'Sounds',
    parts: [
      { text: ['In Advanced, under Output, Audio. KyberStation never changes your sound files. What reaches your saber is Swing and hum: settings that ProffieOS reads from the font’s folder. The rest is to listen here.'] },
      {
        id: 'font-library',
        title: 'Sound fonts',
        items: [
          { name: 'One font', text: 'Drop its folder on the Events tab. This works in every browser.' },
          { name: 'Your whole collection', text: 'Choose Set Font Library Folder on the Events tab. You then see every font, and which sounds are missing. This needs Chrome or Edge. In Brave, first turn on brave://flags/#file-system-access-api.' },
          { name: 'Privacy', text: 'The sounds stay on your computer.' },
        ],
      },
      {
        id: 'swing-tuning',
        title: 'Swing and hum',
        text: [
          'Smooth, Snappy and Heavy are ready-made feels for your swings. Below them you set each one yourself: how fast a swing has to be, how sharply the sound grows, how loud it gets, how much the hum steps back, and how softly the two swing sounds blend.',
          'Press Swing once to hear a change. The preview uses the same formulas as ProffieOS.',
          'The changes go into smoothsw.ini and config.ini in the font’s folder, with the ZIP and with Write to Card. No flashing is needed. Lines you already have in those files stay.',
        ],
        items: [
          { name: 'Extra swing sounds', text: 'Fast swings can also play the font’s single swing or slash sounds. Normally off.' },
          { name: 'Hum and effects', text: 'How loud the hum and the other sounds of this font are, and when the hum comes in.' },
          { name: 'Fonts with lswing and hswing', text: 'These keep their swing settings in font_config.txt, so you can’t set them here.' },
        ],
      },
      {
        id: 'audio-mixer',
        title: 'Equalizer and effects',
        text: ['For the preview only. Bass, mid and treble, and effects like reverb and echo, with six ready-made sets. The Sequencer plays events one after another. A saber plays the sound files as they are.'],
      },
      {
        title: 'On your saber',
        text: ['Each preset looks for its sounds in a folder on the SD card. The folder must have the name shown in the export steps. KyberStation doesn’t come with sound fonts.'],
      },
    ],
  },
  {
    id: 'code-export',
    title: 'Files for your saber',
    parts: [
      {
        text: ['Output asks which saber you have, then shows the way that fits and its steps.'],
        links: [{ label: 'Guide: Put it on your saber', href: '/docs/on-your-saber' }],
      },
      {
        items: [
          { name: 'SD card', text: 'Changes the presets on the card. The saber keeps its own firmware. It carries the main colors and timing, not every style. Needs Chrome or Edge on a computer.' },
          { name: 'config.h', text: 'A complete settings file for ProffieOS. It carries the whole design. You build the firmware with it and flash it.' },
          { name: 'A shop’s own config.h', text: 'Paste the file that came with your saber. KyberStation changes the presets and keeps the rest.' },
          { name: 'Xenopixel', text: 'Files for the SD card with the closest looks it has. Not tried on a real one yet.' },
          { name: 'CFX, Golden Harvest and others', text: 'Notes with your colors and timing. You enter them yourself.' },
          { name: 'Color Boost', text: 'Makes colors stronger on the saber, because real LEDs look paler than a screen. Off, Vivid or Max, on the SD card page.' },
          { name: 'Tap sensitivity', text: 'How hard a tap must be before the saber counts it as a clash.' },
          { name: 'Volume', text: 'How loud the whole saber is. It is saved with your saber and goes into config.h.' },
          { name: 'Small screen', text: 'For a hilt with a small screen of 128 by 32 dots: draw or load the pictures ProffieOS shows when the saber starts, lights up or hits something. Not tried on a real screen yet.' },
        ],
      },
      {
        id: 'firmware-space',
        title: 'Firmware space',
        text: [
          'Firmware you build yourself has to fit on the board: 508 KB on a Proffieboard V3, 262 KB on a V2. Output, What it costs, estimates how much your design or your whole preset list takes, and how far off that can be. Layers, reactions and routes show their own share.',
          'The numbers come from real builds of ProffieOS 7.12. Presets on the SD card take no firmware space.',
        ],
      },
      {
        id: 'flashing',
        title: 'Flashing',
        text: [
          'Read your current firmware from the board and keep the file before you flash. It is your way back.',
          'Flash the file that ends in .dfu. The .iap file next to it doesn’t start the saber.',
          'Install from the browser is an experiment. Nobody has confirmed it on a real saber, so use the steps in the Flash Guide.',
        ],
        links: [{ label: 'Flash Guide', href: FLASH_GUIDE_URL }],
      },
    ],
  },
  {
    id: 'live-code',
    title: 'Live code',
    parts: [
      { text: ['Write or paste ProffieOS style code next to the blade, and the blade follows as you type. It is in Advanced, under Design. It needs new software on the saber: SD card presets can’t run your own code.'] },
      {
        items: [
          { name: 'Problems', text: 'Marked at the spot, with what is wrong and often a fix. The blade keeps the last code that worked.' },
          { name: 'Suggestions', text: 'Names appear as you type. Enter or Tab puts one in, with its values. Ctrl and Space opens the list.' },
          { name: 'Colors', text: 'Every color in the code is listed under it. Click one to change it in place.' },
          { name: 'Numbers', text: 'Put the cursor in one, then hold Alt and press the up or down arrow. Add Shift for bigger steps.' },
          { name: 'Your own names', text: 'A name we don’t know can be a template or define of yours. Tell Live code that it is, and it stops marking it.' },
          { name: 'Not in our preview', text: 'A few ProffieOS templates can’t run in the preview. Live code says which. They are still exported as you wrote them.' },
          { name: 'Code or controls', text: 'While your code drives the blade, the normal pages say so and don’t change it. Use the controls brings your earlier design back. Your code is kept until you close the page.' },
          { name: 'Parts', text: 'The same code as a tree, to change one number or color at a time.' },
        ],
      },
    ],
  },
  {
    id: 'routing',
    title: 'Routing',
    parts: [
      {
        text: [
          'Routing lets a signal, like swing speed, twist, sound or a clash, move a slider while the blade is lit. It is in Advanced, under Reactivity.',
          'It is made for a Proffieboard with firmware from KyberStation, and has not been tried on a saber yet. SD card presets leave it out.',
        ],
        links: [
          { label: 'Guide: Go further', href: '/docs/advanced' },
          { label: 'Routing recipes', href: ROUTING_URL },
        ],
      },
    ],
  },
  {
    id: 'settings',
    title: 'Settings',
    parts: [
      { text: ['The gear at the top right of Advanced, on a computer.'] },
      {
        id: 'scene-themes',
        title: 'Appearance',
        items: [
          { name: 'Theme', text: `Colors for the whole editor. Places: ${themeNames(CANVAS_THEMES)}. The rest: ${themeNames(ALL_EXTENDED_THEMES)}.` },
          { name: 'Aurebesh', text: 'Shows labels, or all text, in the alphabet from the films.' },
          { name: 'Row density', text: 'The height of the rows on the Layers and Reactions pages.' },
        ],
      },
      {
        title: 'Behavior',
        items: [
          { name: 'Mouse swing', text: 'Move the mouse over the blade to swing it.' },
          { name: 'Effect auto-release', text: 'Stops a lockup or drag by itself after a time you set. Normally off.' },
        ],
      },
      {
        id: 'accessibility',
        title: 'Easier to see and use',
        items: [
          { name: 'Reduce Bloom', text: 'Makes the glow around the blade much weaker, for people who are sensitive to light.' },
          { name: 'Less motion', text: 'KyberStation follows the setting of your computer or phone, until you change it behind the gear. The blade itself still moves.' },
          { name: 'Contrast, text size and color blindness', text: 'Behind the gear in Advanced: on a computer under Appearance, Easier to see.' },
          { name: 'Keyboard', text: 'Tab moves between controls and Esc closes a window.' },
        ],
      },
      {
        title: 'Graphics',
        text: ['High, medium or low, in the bar at the bottom of Advanced. Lower is faster on an old computer. Your design stays the same.'],
      },
    ],
  },
  {
    id: 'troubleshooting',
    title: 'Troubleshooting',
    parts: [
      { title: 'I hear nothing', text: ['Turn the sound on with the button at the top or next to the blade. Browsers also wait for your first click before they play sound.'] },
      { title: 'The blade doesn’t move', text: ['Check that Pause is off and that the blade is on. If it still stands still, reload the page.'] },
      { title: 'An effect key does nothing', text: ['The blade must be on. Some effects exist only in the preview, and Hardware Preview leaves them out.'], links: [{ label: 'Which effects those are', href: '#effects' }] },
      { title: 'A slider does nothing', text: ['Some only do something together with another one: the noise sliders need Intensity, for example. And while your own or imported code drives the blade, the sliders don’t count. The page says so.'], links: [{ label: 'What each slider does', href: '#parameters' }] },
      { title: 'The colors look different on my saber', text: ['A screen and a blade never match exactly. The tube, the LEDs and the light in the room all change the color. If the colors look pale, try Color Boost on the SD card page.'] },
      { title: 'The blade is too short, or the tip is dark', text: ['The number of LEDs is not the same as in your blade. Change it under Setup, Hardware.'] },
      { title: 'My blades are gone', text: ['They are kept in one browser on one device. A private window, another browser or cleared site data starts empty. If you made a backup, bring it back with Import in the gallery.'] },
      { title: 'I can’t open my SD card', text: ['Only Chrome and Edge on a computer can write to a card. In Brave, first turn on brave://flags/#file-system-access-api. Choose the card itself, not a folder on it.'] },
      { title: 'The firmware doesn’t compile', text: ['Use the whole config.h, and ProffieOS 7.x. If you copied one style into your own file, check that the commas around it are right. If a file straight from KyberStation fails, please report it with the error.'] },
      { title: 'The saber doesn’t start after flashing', text: ['Check that you flashed the .dfu file, not the .iap. If you did, put your backup back. The Flash Guide shows how.'], links: [{ label: 'Flash Guide', href: FLASH_GUIDE_URL }] },
      { title: 'The sound stutters on my saber', text: ['Try another SD card first. A slow card was the cause on one of our test sabers.'] },
      { title: 'The editor is slow', text: ['In Advanced, set the graphics to low in the bar at the bottom. The Simple editor also draws less.'] },
    ],
  },
  {
    id: 'installing',
    title: 'Install it as an app',
    parts: [
      { text: ['You don’t have to install anything. If you like, KyberStation can have its own icon and window. It still needs a connection to open.'] },
      {
        items: [
          { name: 'Chrome or Edge on a computer', text: 'Press the install icon at the right end of the address bar.' },
          { name: 'iPhone and iPad', text: 'In Safari, press Share, then Add to Home Screen.' },
          { name: 'Android', text: 'In Chrome, open the menu and choose Add to Home screen or Install app.' },
        ],
      },
    ],
  },
  {
    id: 'feedback',
    title: 'Feedback',
    parts: [
      {
        text: [
          'KyberStation is a hobby project by one person. If something is wrong or hard to understand, please say so. It helps a lot.',
          'For a problem, write which saber and browser you use and what you did before it happened. Code from other people is not accepted yet.',
        ],
        links: [{ label: 'Open an issue on GitHub', href: ISSUES_URL }],
      },
    ],
  },
];
