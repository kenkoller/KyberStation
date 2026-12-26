// The reference on /docs. Only the server page imports this file, so the
// packages it reads its lists from never reach the browser.

import {
  BUILT, CUSTOM_CURVE, EFFECT_LOOKS, IGNITION_STEPS, LOOK_EFFECTS, MAX_LAYERS, MAX_PHASES, MAX_REACTIONS, MAX_STEPS, PACES,
  PHASE_TRIGGERS, PLAIN_LOOKS, REACTION_ACTIONS, REACTION_TRIGGERS, SHORTEST_SOUND_MS, takesPace, type LookEffect, type StepKind,
} from '@kyberstation/codegen';
import { BLADE_LENGTH_PRESETS } from '@kyberstation/engine';
import { BLADE_STYLES, INTERACTIVE_STYLES } from '@/components/editor/blade-style/styleCatalog';
import { COMBAT_EFFECTS } from '@/components/editor/combat-effects/effectCatalog';
import { FLASH_GUIDE_URL, ISSUES_URL, guideHref } from '@/components/guides/guides';
import { CANVAS_THEMES } from '@/lib/canvasThemes';
import { ALL_EXTENDED_THEMES } from '@/lib/extendedThemes';
import { BLADE_CONTROL_SHORTCUTS, EDITOR_SHORTCUTS, EFFECT_SHORTCUTS } from '@/lib/keyboardShortcuts';
import { PARAM_GROUPS, QUICK_ACCESS } from '@/lib/quickSliders';
import { SLIDER_HELP } from '@/lib/sliderHelp';
import { IGNITION_STYLES, RETRACTION_STYLES, type TransitionStyle } from '@/lib/transitionCatalogs';
import type { ReferenceItem, ReferenceSection } from './searchReference';

const HARDWARE_URL = 'https://github.com/kenkoller/KyberStation/blob/main/docs/HARDWARE_COMPATIBILITY.md';
const ROUTING_URL = 'https://github.com/kenkoller/KyberStation/blob/main/docs/user-guide/README.md';

// ─── Lists that follow the code ───

const STYLE_TEXT: Record<string, string> = {
  stable: 'One steady color, with a little shimmer if you want it. A good place to start.',
  prism: 'The whole rainbow, moving along the blade. It ignores the blade color.',
  inTheAir: 'Paints with light: it writes a word or a picture in the air, for photos with a long exposure in a dark place. The blade shows the column of dots that belongs to where it is in the swing, and stays dark while you hold it still. It waits for a press of the blast button, and then paints with the next swing, or it paints on every swing. A word takes about 1 KB of the saber’s memory, a picture with colors about 3 KB, and the first one 1.5 KB more. It can also be a layer over another style.',
  sithFlicker: 'The whole blade drops to almost dark, several times a second.',
  darksaber: 'Almost black, with restless white light at the hilt and the tip. A faint light runs through it, and it crackles when you swing or hit. It ignores the blade color.',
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
  'sparks-first': 'Three sparks race to the tip and wait there. The blade comes after them.',
  seeds: 'Five points light up, one here, one there, and grow until they meet.',
  'spin-up': 'A streak runs off the tip, comes back in at the hilt, and gets longer until it fills the blade.',
  blinds: 'Eight pieces open at the same moment, like window blinds.',
  'stack-up': 'Blocks of light fly up from the hilt and pile up from the tip down.',
  'ping-pong': 'A spark bounces from end to end, faster each time, until the whole blade flashes on.',
  'stone-drop': 'Three rings spread from the middle, as if a stone fell into water. Then the blade itself.',
  'neon-tube': 'Both ends glow orange, the blade blinks twice, and then it stays on.',
  thunderclap: 'Two flashes of lightning in the dark. Then a white bang, and the blade rolls in.',
  'red-hot': 'Heats up like steel, from dark red to orange to white, and then takes your color.',
  'tune-in': 'Static, with a torn picture coming through twice. Then it holds.',
  'first-beats': 'A soft double beat in the middle of the blade, a pause, and a strong beat that lights all of it.',
  loading: 'Fills like a loading bar, stops twice, and waits a little too long just before the end.',
  built: 'Your own steps on a timeline. See below.',
};

const RETRACTION_TEXT: Record<string, string> = {
  'last-gasp': 'Sinks, gasps back up, then goes.',
  smoulder: 'Burns down to glowing coals that go out from the tip.',
  hourglass: 'Runs out of whichever end is lower. Held level, it runs out of both.',
  'tape-measure': 'Creeps back at first, then snaps in with a flash at the hilt.',
  'tube-tv': 'A white flash, then the blade shrinks to a bright dot that lingers, like an old television.',
  brownout: 'Loses power in trembling steps, with one last surge.',
  unzip: 'Every other piece goes out on the way down, the rest on the way back.',
  'flick-off': 'Swing as you turn it off and the light flies off the tip. Held still, it sinks into the hilt.',
  sever: 'Cut in two where your twist puts it, with burning edges.',
  'last-embers': 'Dies down to six embers, which go out one by one.',
  'blown-out': 'Flickers like a candle and goes out. A red wick and some smoke stay for a moment.',
  'signal-lost': 'The picture tears twice, turns to static, and fades.',
  afterglow: 'Goes off at once, except for a dim glow that takes its time.',
  unstack: 'The blade comes apart in blocks that drop into the hilt, one after the other.',
  'spin-down': 'A dark gap runs around the blade, grows, and slows down until nothing is left.',
  'lights-out': 'Eight parts of the blade are switched off, one here, one there.',
  flatline: 'Two beats, the second one weaker. Then a bright dot runs out along the dark blade.',
  slosh: 'What is left of the light runs to the hilt, to the tip and back, and gets shorter all the way.',
  'burn-down': 'A flame eats the blade from the tip and leaves it glowing red for a moment.',
  dust: 'Falls apart light by light, all over the blade, until none is left.',
  supernova: 'Flares up white and is gone. What is left flies out from the middle in two rings.',
  squeeze: 'Gets shorter and whiter until only a white stub is left at the hilt. Then that pops off the tip.',
  built: 'Your own steps on a timeline. See below.',
};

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

function transitions(list: readonly TransitionStyle[], text: Record<string, string>) {
  return list.map(({ id, label, desc, onSaber }): ReferenceItem => ({
    name: label,
    text: (text[id] ?? `${desc}.`) + (onSaber ? ` On the saber it is ${onSaber}.` : ''),
  }));
}

const paceable = [
  ...IGNITION_STYLES.map((s) => ({ ...s, ...takesPace(s.id, 'ignition') })),
  ...RETRACTION_STYLES.map((s) => ({ ...s, ...takesPace(s.id, 'retraction') })),
].filter((s) => !s.ownCode && s.id !== CUSTOM_CURVE);
const ownPace = paceable.filter((s) => !s.any).map((s) => s.label);
const cantBounce = paceable.filter((s) => s.any && !s.bounce).map((s) => s.label);
/** "Gravity to Zipper": the ones that exist only as code and take a pace, or don't. */
const inCode = (list: readonly TransitionStyle[], kind: 'ignition' | 'retraction', paced: boolean) => {
  const names = list.filter((s) => s.ownCode && s.id !== BUILT && takesPace(s.id, kind).any === paced).map((s) => s.label);
  return `${names[0]} to ${names.at(-1)}`;
};

/** The sliders, group by group, with the texts behind their "?". */
const sliderParts = [{ label: 'The ones you reach first', description: undefined, params: QUICK_ACCESS }, ...PARAM_GROUPS].map((group) => ({
  title: group.label,
  text: group.description ? [group.description] : undefined,
  items: group.params.map((p) => ({ name: p.label, text: SLIDER_HELP[p.key] })),
}));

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
          { name: 'Layer', text: 'A color or a second style on top of your blade style.' },
          { name: 'Live slider', text: 'A slider the saber moves by itself while the blade is on, such as more shimmer when you swing.' },
          { name: 'Lockup', text: 'Two blades pressed against each other.' },
          { name: 'Melt', text: 'The tip pushed into something, like a door.' },
          { name: 'Neopixel', text: 'A blade with LEDs along its whole length. Each one can have its own color.' },
          { name: 'Phase', text: 'One of several looks in the same preset. The saber switches between them while the blade is on.' },
          { name: 'Preset', text: 'One blade on your saber: a look and its sounds. You step through them with a button.' },
          { name: 'Proffieboard', text: 'An open-source saber board by Fredrik Hübinette. It runs ProffieOS.' },
          { name: 'ProffieOS', text: 'The open-source software on a Proffieboard. KyberStation writes for version 7.x.' },
          { name: 'Prop file', text: 'The part of ProffieOS that decides what buttons and gestures do. The usual one here is by Fett263. You choose it under Buttons & Gestures.' },
          { name: 'Reaction', text: 'A rule you make: when this happens, the blade does that.' },
          { name: 'Retraction', text: 'How the blade goes out. Ignition is how it lights up.' },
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
        id: 'hints',
        title: 'What does this button do?',
        text: ['Rest the mouse on it, move to it with Tab, or press and hold it on a phone. Settings with a longer explanation have a ? next to them. In Advanced, Guide at the top of each page opens the part about that page.'],
      },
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
          'On a computer, the list on the left opens every part. The row under the blade says what your blade is made of now, and each part of it opens to change it. Bigger, above the blade, gives the blade more room. On a tablet or phone, the button at the top left opens the list.',
        ],
        items: [
          { name: 'Design', text: 'Style, color, ignition, effects, layers, phases, and Live code to write a blade yourself.' },
          { name: 'Reactivity', text: 'Your own reactions, live sliders, and trying it by hand.' },
          { name: 'Your saber', text: 'Your sabers, the blade and battery in them, the buttons, the sound, and the steps to put your designs on them.' },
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
        text: [`${INTERACTIVE_STYLES.length} styles answer to how you hold, swing and hit. In the editor, use the buttons under the blade or the page Try it by hand to try them.`],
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
          'Of the newer ones, only Collision has been tried on a saber. They need new software on it: SD card presets keep their own ignition.',
        ],
      },
      { title: `Ignitions (${IGNITION_STYLES.length})`, items: transitions(IGNITION_STYLES, IGNITION_TEXT) },
      { title: `Retractions (${RETRACTION_STYLES.length})`, items: transitions(RETRACTION_STYLES, RETRACTION_TEXT) },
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
          `Some have a pace of their own, and the page says so: ${ownPace.join(', ')}, the ignitions from ${inCode(IGNITION_STYLES, 'ignition', false)} and the retractions from ${inCode(RETRACTION_STYLES, 'retraction', false)}.`,
          `${cantBounce.join(', ')} can’t bounce. Neither can the ignitions from ${inCode(IGNITION_STYLES, 'ignition', true)} and the retractions from ${inCode(RETRACTION_STYLES, 'retraction', true)}.`,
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
      { text: ['All three are in Advanced and work on top of any style. They run on the saber too: our own plays Hit Points, with its phases, and Collider, with its layers and reactions. Most triggers and actions have not been tried on a real one yet. They need new software on it: SD card presets leave them out.'] },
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
          `Up to ${MAX_PHASES} complete looks in one preset, each with its own style, colors, effects, layers, reactions and live sliders. They share the ignition and the retraction. The saber goes to the next one, with a blend you set, when:`,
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
    title: 'Fine tuning',
    parts: [
      { text: ['They are in Advanced, on the Fine tuning page. The six you reach first are also in the row under the blade, and on a phone under Quick. They work with every style, in the preview and on the saber, unless it says otherwise. SD card presets leave them out, because they need new software on the saber. Most have not been tried on a real one yet.', 'A slider with a gray name changes nothing right now. The ? next to it says what it needs. The small wave beside it lets your saber move the slider with a formula.'] },
      ...sliderParts,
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
          { keys: 'H', name: 'Help', text: 'Shows what everything is for: point at it, or press it once. Press it twice to use it. Escape leaves Help.' },
        ],
      },
      {
        title: 'Advanced, on a computer',
        items: [
          ...EDITOR_SHORTCUTS.filter((s) => /^⌘[1-4]$/.test(s.key)).map((s) => ({ keys: s.key, name: s.label, text: 'Opens this part.' })),
          { keys: '⌘5', name: 'All States', text: 'Shows the blade in all its states at once: off, turning on, a clash and so on.' },
          { keys: '⌘K', name: 'Find anything', text: 'Finds any page, effect or theme by name.' },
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
        title: 'What you see is what you export',
        text: [
          'The preview runs the same ProffieOS code you export and shows the LEDs it would light. You can turn this off in Settings, under Preview. Then you see KyberStation’s own, simpler drawing, which leaves out some of the flicker and can differ from the saber.',
          'It also runs the newer ignitions and retractions and the ones you build. The older ones are our own drawing, and some look richer here than on the saber. The Ignition & Retraction page says which.',
        ],
      },
      {
        title: 'On camera, To the eye',
        text: ['Changes how the light glows on your screen: with the white core of photos and films, or with the richer color you see in a room. The design stays the same. In Advanced it is under View, above the blade.'],
      },
      {
        title: 'The empty tube',
        text: ['Shows the plastic tube while the blade is off. Tick Plastic tube when the blade is off, under View in both editors. Which tube you have, clear or milky, is on the Hardware page. It changes how far the light of one LED spreads on your screen, never your files.'],
      },
      {
        title: 'Colors',
        text: ['An LED gives light by number, and a screen doesn’t: half the number is half the light on a blade, but looks much brighter than half. The preview converts, so mixed colors are paler on screen than their numbers suggest, as they are on the saber. A color you pick on screen is turned into the numbers that give it.'],
      },
      {
        id: 'global-pause',
        title: 'Pause and speed',
        text: [
          'Pause holds the blade still, sound included. It is next to the button Turn off in both editors, and in the menu on a phone. You can go on changing the blade meanwhile. Press it again to go on; Turn on and the effects do that too. In Advanced, hold Shift when you press it to stop everything except the blade.',
          'The speed button next to it slows the blade down, which helps to study an effect.',
        ],
      },
      {
        title: 'Play all',
        text: [
          'Plays everything your design does, one after another: it comes on, swings, tilts and turns, takes every hit and lockup it reacts to, and goes out. The words over the blade say what you are seeing. What the design doesn’t react to is left out.',
        ],
      },
      {
        title: 'Swing it by hand',
        text: ['Drag the blade to swing it. The faster you drag, the harder the swing. In 3D the saber turns in your hand: drag the saber to swing it, drag beside it to look around, click the blade to hit it there, and hold it for a lockup.'],
      },
      {
        id: 'fullscreen-preview',
        title: 'Fullscreen',
        text: ['Shows only the blade. The buttons hide after 3 seconds. Move the mouse or touch the screen to bring them back. On a phone, Use as hilt lets you swing the phone itself.'],
      },
      {
        id: 'visualization-stack',
        title: 'The graphs next to the blade',
        text: ['Advanced can draw what each LED does along the blade. Turn them on under View, above the blade.'],
        items: [
          { name: 'LEDs', text: 'The exact color of each LED.' },
          { name: 'Red, green, blue', text: 'How bright each of the three is, and all of them together.' },
          { name: 'Power draw', text: 'Estimated current per LED.' },
          { name: 'Hue and saturation', text: 'Which color, and how strong it is.' },
          { name: 'Effect overlay', text: 'Where an effect is active.' },
          { name: 'Swing response', text: 'How fast the blade swings.' },
          { name: 'Ignition', text: 'How far the blade has lit up or gone out.' },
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
          'Ready-made blades to open and change. Your own saved blades and favorites come first, then a few featured ones, and below them the whole library. Search and filters are at the top. Click a blade to try its effects before you open it. List shows many at once, with the details of one beside them.',
        ],
      },
      {
        title: 'Backup',
        text: ['Open My blades in the menu. Export all downloads one file with all your blades. Import brings them back, on any computer.'],
      },
      {
        title: 'Share',
        text: [
          'Share gives you a link, a QR code or a file. Each holds the whole design, so nothing is uploaded and no account is needed. A blade someone sends you takes your saber\'s number of LEDs and buttons, and Undo brings back the one you had open.',
          'Picture or GIF makes something to post: your saber with the blade’s name and settings, wide, square or tall. A phone that scans the code on a picture opens the blade. A GIF is too small for a code, and a design with very much in it has too long a link for one, so send the link along with those.',
        ],
      },
      {
        id: 'undo-redo',
        title: 'Undo',
        text: [
          'Undo goes back up to 100 steps. History, next to it, lists them by name: click one to go straight there, back or forward.',
          'Reset, at the end of that list, goes back to how you opened the blade, or starts again from a plain one. Undo brings your changes back. The list is empty again after you reload the page.',
        ],
      },
      {
        title: 'Surprise Me',
        text: ['Makes a blade by chance: style, colors, ignition, retraction and effects. It is in both editors and in the gallery. In Advanced, the arrow beside it lets you pick a theme, keep the parts you like, or see six at once. It leaves out what a saber would draw in a simpler way.'],
      },
      {
        title: 'The list for your saber',
        text: ['The blades that go on your saber, in the order you switch through them. It is the same list everywhere: Saber list at the bottom of Advanced and in the gallery, My saber in Simple, and Saber Profiles. The + on a blade adds it, and pressing the tick takes it off. In the list, drag a blade or use its arrows to move it, and × removes it. Undo brings back what you took off.'],
      },
      {
        title: 'Files',
        items: [
          { name: '.kyberstation.json', text: 'One design. Share, then Save as file or Open a file.' },
          { name: '.kyberstation-card.json', text: 'The list of presets for one SD card. Save list and Load list, in My sabers.' },
          { name: 'config.h', text: 'Files made by KyberStation carry the design in a comment. Paste one back with Paste code, under Put it on my saber, config.h, to go on with it.' },
        ],
      },
    ],
  },
  {
    id: 'hardware',
    title: 'Your saber’s hardware',
    parts: [
      { text: ['In Advanced, under Your saber, Hardware. Set this to match your saber. Your blade, its shape, the crystal chamber and the battery are kept in the saved saber. At the top of the page you read whether the open design fits it, and if not, why.'] },
      {
        items: [
          { name: 'Board', text: 'The board in your hilt. It decides what the preview shows and which files you can export.' },
          { name: 'Shape', text: 'One blade, a staff, a crossguard, or a flat blade with one strip up one edge and down the other. Each extra blade gets its own part in config.h and its own style in every preset. Set which data wire and power pads it is on, or ask the maker of your saber. We have compiled the code for all of these, but not tried any of them on a saber.' },
          { name: 'The other blades', text: 'The second blade or the side blades follow the main blade. Each can also have a look of its own: style, colors, ignition, retraction and effects. The bar on top of the design pages picks the blade you edit. A blade can light up later, or after the main blade. Blades on one data wire show the same, and phases belong to the main blade. SD card presets and Xenopixel files describe one blade, so only code for our software carries this.' },
          { name: 'Which blade', text: 'Pick the blade you bought. The length, LEDs, width and tip follow. If the shop doesn’t say how many LEDs it has, you type the number.' },
          { name: 'Flat blades', text: 'Pick the outline of the blade and the cover on its sides: over the middle, with a wide edge, with lightning, over the back, with cut-outs, or near the hilt. It comes in four colors. Light shows only where the blade is open. It is a picture, saved with your saber. The LEDs and your files stay the same.' },
          { name: 'Length', text: `Sets the number of LEDs. For a blade that is not in the list we start from ${lengths}.` },
          { name: 'LED count', text: 'Type the real number if yours is different. If it is wrong, the tip stays dark or the colors stretch past the end. It is saved with your saber and goes into config.h.' },
          { name: 'Strips', text: 'How many LED strips are in the blade, from 1 to 5. For the preview and the power estimate.' },
          { name: 'How much of the blade lights up', text: 'A shorter blade in a full-length tube. The whole design is squeezed into the part you pick, ignition and effects too, and the rest stays dark. It is part of the design and works in code for our software.' },
          { name: 'Crystal chamber', text: 'For a crystal that lights up. It can copy the blade or have its own look: steady, slow breathing, heartbeat or flicker. It can also stay lit while the blade is off, which uses the battery. It goes dark after 10 minutes, and comes back when you turn the blade on.' },
          { name: 'Battery', text: 'Pick yours or type its capacity and the most amps it gives without a break. Every estimate in the app uses it.' },
          { name: 'Brightness', text: 'Only for the preview. Your saber runs at full brightness.' },
        ],
      },
      { id: 'hilts', title: 'Hilt', text: ['In Advanced, under Your saber, Hilt. Pick a hilt for the preview or build your own: swap its parts, which are sorted by what they look like, add rings and a crystal chamber, and choose the metal, the colors and the size. Press 3D to turn it and see it from every side. Your own hilts are saved in this browser. A saber keeps the hilt you gave it, also when you save the saber as a file.', 'The hilt is only a picture, so it isn’t in config.h or on the SD card.'] },
      { id: 'saber-profiles', title: 'My sabers', text: ['Each entry holds one saber: its board, its sound font and its list of presets. Make one per saber with New Saber. Add the open design puts what you see on the blade in the list, and Add a ready-made set adds several blades at once. Add to saber, at the bottom of the editor, does the same as Add the open design. Change the order by dragging, or with Alt and the arrow keys.', 'config.h, the ZIP and the SD card are made from this list.'] },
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
          { name: 'The battery', text: 'Each battery also has its own limit: the amps it gives without a break. Set yours under Hardware. Until then we count on an 18650 with 3000 mAh and 15 A.' },
          { name: 'In the editor', text: 'Hardware shows the estimate for your saber, with every strip, every blade and the crystal. The bar at the bottom warns you when it is too much.' },
          { name: 'Battery time', text: 'Put it on my saber, What it costs, plays a typical minute on your blade and works out the hours from it. It lists what it assumes.' },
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
      { text: ['In Advanced, under Your saber, Audio. Two things here can go to your saber, through its SD card: a sound you picked for an effect, and the settings under Swing and hum. The tabs with (preview) in their name are to listen here. The font on your computer stays as it is.'] },
      {
        id: 'font-library',
        title: 'Sound fonts',
        items: [
          { name: 'One font', text: 'Drop its folder on the Sounds tab, or click there to choose it. This works in every browser on a computer.' },
          { name: 'Your whole collection', text: 'Press Choose my font folder on the Sounds tab. You then see every font, and which sounds are missing. This needs Chrome or Edge. In Brave, first turn on brave://flags/#file-system-access-api.' },
          { name: 'Privacy', text: 'The sounds stay on your computer.' },
        ],
      },
      {
        id: 'own-sounds',
        title: 'Another sound for an effect',
        text: [
          'On the Sounds tab, press Use another sound under an effect. Pick a sound of the same font, or a file on your computer. You hear it at once, and so does the preview.',
          'ProffieOS goes by file names. Write to Card therefore puts your sound over every file the font has for that effect, and keeps a copy of those files on the card first. A font that has none gets a new file. The font’s folder must already be on the card. No flashing is needed.',
          'To go back, press Use the font’s own, and copy the old files on the card out of the kyberstation_backup folder.',
        ],
        items: [
          { name: 'Which files', text: 'Anything your browser can play. A file your board can’t play as it is, such as an MP3, is turned into one it can.' },
          { name: 'Smooth swings', text: 'They come in pairs that belong together, so you can’t replace them here.' },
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
        text: ['For the preview only. Effects has bass, mid and treble, and effects like reverb and echo. Effect sets has six ready-made mixes. The Sequencer plays events one after another. A saber plays the sound files as they are.'],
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
        text: ['Put it on my saber asks which saber you have, then shows the way that fits and its steps.'],
        links: [{ label: 'Guide: Put it on your saber', href: '/docs/on-your-saber' }],
      },
      {
        items: [
          { name: 'Over USB', text: 'For a Proffieboard V3. The browser builds the software, copies the old one and puts yours on the saber. It carries the whole design. Needs Chrome or Edge on a computer. It worked on our 89sabers V3.9-BT. No other saber has been tried.' },
          { name: 'SD card', text: 'Changes the presets on the card. The saber keeps its own firmware. It carries the main colors and timing, not every style. Needs Chrome or Edge on a computer.' },
          { name: 'config.h', text: 'A complete settings file for ProffieOS. It carries the whole design. For who builds the software themselves.' },
          { name: 'A shop’s own config.h', text: 'Paste the file that came with your saber. KyberStation changes the presets and keeps the rest.' },
          { name: 'Xenopixel', text: 'Files for the SD card with the closest looks it has. Not tried on a real one yet.' },
          { name: 'CFX, Golden Harvest and others', text: 'Notes with your colors and timing. You enter them yourself.' },
          { name: 'Color Boost', text: 'Makes colors deeper on the saber than in the preview. Off, Vivid or Max, on the SD card page.' },
          { name: 'Tap sensitivity', text: 'How hard a tap must be before the saber counts it as a clash.' },
          { name: 'Volume', text: 'How loud the whole saber is. It is saved with your saber and goes into config.h.' },
          { name: 'Small screen', text: 'For a hilt with a small screen of 128 by 32 dots: draw or load the pictures ProffieOS shows when the saber starts, lights up or hits something. Not tried on a real screen yet.' },
        ],
      },
      {
        id: 'firmware-space',
        title: 'Firmware space',
        text: [
          'New software has to fit on the board: 508 KB on a Proffieboard V3, 262 KB on a V2. Put it on my saber, What it costs, estimates how much your design or your whole preset list takes, and how far off that can be. Layers, reactions and live sliders show their own share.',
          'The numbers come from real builds of ProffieOS 7.12. Presets on the SD card take no firmware space.',
        ],
      },
      {
        id: 'flashing',
        title: 'Flashing',
        text: [
          'Read your current firmware from the board and keep the file before you flash. It is your way back.',
          'Flash the file that ends in .dfu. The .iap file next to it doesn’t start the saber.',
          'The board takes in new firmware in update mode (DFU mode). Arduino switches a working saber by itself. For a saber that doesn’t start, press the two small buttons on the board.',
          'Put it on my saber does all of this for you. It worked on one saber, an 89sabers V3.9-BT, in December 2026. Installing a file you built yourself, from the browser, worked on one 89sabers V3.9 in April 2026. The commands in the Flash Guide have worked on both.',
        ],
        links: [
          { label: 'Update mode (DFU), step by step', href: guideHref('update-mode') },
          { label: 'Flash Guide', href: FLASH_GUIDE_URL },
        ],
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
    title: 'Live sliders',
    parts: [
      {
        text: [
          'With a live slider, a signal like swing speed, twist, sound or a clash moves a slider while the blade is lit. They are in Advanced, under Reactivity.',
          'It is made for a Proffieboard with firmware from KyberStation. On our own saber it works in one blade, Gravitas. Most signals and sliders have not been tried on a real one yet. SD card presets leave it out.',
        ],
        links: [
          { label: 'Guide: Let the saber move a slider', href: '/docs/how-to#routing' },
          { label: 'More about live sliders', href: ROUTING_URL },
        ],
      },
    ],
  },
  {
    id: 'settings',
    title: 'Settings',
    parts: [
      { text: ['The gear at the top right of Advanced, then Settings. On a phone or tablet it is in the menu with the three dots.'] },
      {
        id: 'scene-themes',
        title: 'Look',
        items: [
          { name: 'Theme', text: `Colors for the whole editor. Places: ${themeNames(CANVAS_THEMES)}. The rest: ${themeNames(ALL_EXTENDED_THEMES)}.` },
          { name: 'Aurebesh', text: 'Shows labels, or all text, in the alphabet from the films.' },
        ],
      },
      {
        title: 'Preview',
        items: [
          { name: 'Show the blade exactly as the saber will', text: 'On: the blade runs the code your saber gets. Off: a simpler drawing of our own, for a slow computer.' },
          { name: 'Long effects end by themselves', text: 'Stops a lockup or drag after a time you set. Normally off.' },
        ],
      },
      {
        title: 'Pages',
        items: [
          { name: 'Height of the rows', text: 'On the Layers and Reactions pages. Roomy is easier to hit with a finger.' },
          { name: 'Sizes on the screen', text: 'Puts every part of the editor you made larger or smaller back to its normal size.' },
        ],
      },
      {
        id: 'accessibility',
        title: 'Easier to see and use',
        items: [
          { name: 'Less glow', text: 'Makes the glow around the blade much weaker, for people who are sensitive to light.' },
          { name: 'Less motion', text: 'KyberStation follows the setting of your computer or phone, until you change it in the same place. The blade itself still moves.' },
          { name: 'Contrast, text size and color blindness', text: 'The gear in Advanced, or the three dots on a phone or tablet, then Settings, Easier to see.' },
          { name: 'Keyboard', text: 'Tab moves between controls and Esc closes a window.' },
        ],
      },
      {
        title: 'Graphics',
        text: ['Under View, above the blade in Advanced. Your design stays the same.'],
        items: [
          { name: 'High', text: 'As sharp as your screen, with the full glow, 60 pictures a second.' },
          { name: 'Medium', text: 'A little less sharp, with a coarser glow, 30 pictures a second.' },
          { name: 'Low', text: 'Fewer dots, the simplest glow (none in 3D), 20 pictures a second. For an old computer or a low battery.' },
        ],
      },
    ],
  },
  {
    id: 'troubleshooting',
    title: 'Troubleshooting',
    parts: [
      { title: 'I hear nothing', text: ['KyberStation comes without sounds. Press Sound off at the top or next to the blade, and choose the folder of a sound font from your computer. Browsers also wait for your first click before they play sound.', 'If only one effect is silent, the font has no file for it. Audio shows every sound of the font and what plays it.'] },
      { title: 'The blade doesn’t move', text: ['Check that Pause is off and that the blade is on. If it still stands still, reload the page.'] },
      { title: 'An effect key does nothing', text: ['The blade must be on, and Pause off. Keys also do nothing while you type in a text field.'], links: [{ label: 'All keys', href: '#shortcuts' }] },
      { title: 'A slider does nothing', text: ['Look at its name. If it is gray, the slider needs something else first, and the ? next to it says what. If your own code drives the blade, press Use the controls, under the blade.'], links: [{ label: 'What each slider does', href: '#parameters' }] },
      { title: 'The ignition looks simpler on my saber', text: ['ProffieOS can’t draw all of the older ones. Pick one of the newer ones, or build your own.'], links: [{ label: 'Which ones are simpler', href: '#ignition' }] },
      { title: 'The colors look different on my saber', text: ['The preview shows LED numbers as an LED gives them, so a blade should come close. The tube, the LEDs and the light in the room still change the color. For deeper colors, pick a deeper one, or try Color Boost on the SD card page.'] },
      { title: 'The blade is too short, or the tip is dark', text: ['The number of LEDs is not the same as in your blade. Change it under Your saber, Hardware.'] },
      { title: 'My blades are gone', text: ['They are kept in one browser on one device. A private window, another browser or cleared site data starts empty. If you made a backup, open My blades in the menu and press Import.'] },
      { title: 'I can’t open my SD card', text: ['Only Chrome and Edge on a computer can write to a card. In Brave, first turn on brave://flags/#file-system-access-api. Choose the card itself, not a folder on it.'] },
      { title: 'The firmware doesn’t compile', text: ['Use the whole config.h, and ProffieOS 7.x. If you copied one style into your own file, check that the commas around it are right. If a file straight from KyberStation fails, please report it with the error.'] },
      { title: 'The saber doesn’t start after flashing', text: ['Check that you flashed the .dfu file, not the .iap. If you did, put your backup back. The Flash Guide shows how.'], links: [{ label: 'Update mode (DFU), step by step', href: guideHref('update-mode') }, { label: 'Flash Guide', href: FLASH_GUIDE_URL }] },
      { title: 'The sound stutters on my saber', text: ['Try another SD card first. A slow card was the cause on one of our test sabers.'] },
      { title: 'The editor is slow', text: ['In Advanced, open View above the blade and set the graphics to low. The Simple editor also draws less.'] },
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
