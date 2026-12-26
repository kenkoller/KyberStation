// ─── What each style, ignition and retraction is like ───
//
// Shown when you point at one (components/shared/TitleHints.tsx). A control
// names what it stands for: `data-about="style:fury"`. The short line comes from
// the catalogs; here is a little more, and what the app knows about each.

import { INTERACTIVE_STYLES, STYLE_PARAMS, getBladeStyle, type MotionInput } from '@/components/editor/blade-style/styleCatalog';
import { SECOND_COLORS } from './secondColor';
import { IGNITION_STYLES, RETRACTION_STYLES } from './transitionCatalogs';

export type AboutKind = 'style' | 'ignition' | 'retraction';

export interface About {
  name: string;
  text: string;
  /** What to know before you pick it. */
  note?: string;
}

export const aboutKey = (kind: AboutKind, id: string): string => `${kind}:${id}`;

export const STYLE_MORE: Readonly<Record<string, string>> = {
  stable: 'The classic. Clashes and blasts stand out on it, so it is a good start for a blade of your own.',
  unstable: 'Turn it down for a nervous blade, up for a cracked crystal.',
  fire: 'The flames mix warm yellow into your color, so reds and oranges look the most like fire.',
  pulse: 'Slow feels calm, fast feels like an alarm. You also set how dark it gets in between.',
  rotoscope: 'Held still it is your plain color. In a swing it glows lighter and darker.',
  gradient: 'You place the colors yourself, and they can scroll along the blade.',
  photon: 'Always moving, but never broken. Deep colors show the points best.',
  plasma: 'Livelier than Fire, and in colors of your own.',
  crystalShatter: 'For a blade that should look cut from a crystal.',
  aurora: 'Calm to look at. The bands are mixed from your blade color.',
  cinder: 'A swing fills it with your blade color.',
  prism: 'It brings its own colors, so your blade color doesn’t show.',
  dataStream: 'The packets have a color of their own.',
  gravity: 'Tilt the hilt and it flows to the other end.',
  ember: 'It brings its own dark reds and oranges, so your blade color doesn’t show.',
  automata: 'It never repeats exactly.',
  helix: 'One strand is your blade color, the other a lighter shade of it.',
  candle: 'It brings its own warm colors, so your blade color doesn’t show. Made for a dark room.',
  shatter: 'Softer than Crystal Shatter: the pieces go lighter, not white.',
  neutron: 'The rest of the blade stays almost dark. A swing makes it faster.',
  torrent: 'A swing makes the streaks faster and brighter.',
  moire: 'Slow and hypnotic when you hold it still.',
  cascade: 'It runs the other way from most styles, which makes the blade seem to pour.',
  vortex: 'There are dark gaps between the strands, so you can see them turn.',
  nebula: 'It has purples and browns of its own, tinted by your blade color.',
  tidal: 'The sea has its own blues, tinted by your blade color. A swing makes it rougher.',
  mirage: 'The quietest one after Stable: your color, never quite still.',
  painted: 'For bands, a colored tip, or a flag. The colors stand still.',
  inTheAir: 'It paints with light, for photos only. It stays dark until you press blast, and then the next swing paints. To the eye that is a flicker. You need a dark place and a camera with a long exposure.',
  sithFlicker: 'You set how fast it flickers and how dark it gets.',
  bladeCharge: 'Held still it is one plain color.',
  tempoLock: 'Set it to the music you perform to.',
  darksaber: 'Held still, a faint light runs through the black. It brings its own black and white, so your blade color doesn’t show.',
  rollingStar: 'Hold it level and the star stays where it is.',
  fury: 'Stop, and it cools down again.',
  kyberDial: 'Every angle has its own color, and the tip follows a moment later.',
  soundMeter: 'The white dot marks the loudest moment.',
  storm: 'Held still, it only flickers now and then.',
  resonance: 'Six clashes bring it back to the first color.',
  heartbeat: 'From 55 beats a minute at rest to 170 in a hard swing.',
  duality: 'Held level, the two colors blend.',
  hourglass: 'It takes about six seconds. Turn the hilt over again and it runs back.',
  highStriker: 'A light tap stays near the hilt. The hardest hits flash white and red.',
  kineticBattery: 'Five good swings fill it.',
  battleScars: 'Clashes burn orange, blasts green.',
  meltdown: 'It takes about four seconds. Let go and it cools down.',
  zen: 'Made for slow, calm movement.',
  frequency: 'One way the bands are thin and fast, the other way wide and slow.',
  comet: 'Between two streaks it is a dark sky with faint stars.',
  livingDarksaber: 'The ends stay white. The faster you move, the more it crackles in your blade color.',
  dragonsBreath: 'Hold it still and the fire dies down.',
  ghost: 'Held still, only a few sparks show.',
  lightPainter: 'It looks like a few dots on the screen. Swing it in the dark, or take a photo with a long exposure.',
  twoSpells: 'Right is ice, left is fire. Each lasts about three seconds.',
  fuelGauge: 'Green is full, red is empty. The rest of the time it is your plain color.',
  combo: 'Three seconds without a clash and it starts over.',
  echo: 'A long clash sound gives a long shimmer.',
};

export const IGNITION_MORE: Readonly<Record<string, string>> = {
  standard: 'The way a blade lights up in the films. It suits every style.',
  scroll: 'It is here for designs from other tools that use this name.',
  spark: 'Like Standard, with more energy.',
  center: 'It looks best on a long blade, and quick.',
  stutter: 'For an old hilt, or one that has been repaired too often.',
  glitch: 'It suits Unstable and Data Stream.',
  swing: 'Swing as you switch it on. Held still, it takes its time.',
  crackle: 'For a cracked crystal.',
  'flash-fill': 'Bright and sudden, so it is good for a surprise.',
  'pulse-wave': 'It feels heavy, as if the blade has to be pushed out.',
  hyperspace: 'Like the jump of a ship.',
  'custom-curve': 'Start slow and end fast, or the other way round.',
  gravity: 'Point the hilt down before you light it, then try it pointing up.',
  fulcrum: 'A hot point appears there and opens both ways.',
  'whip-crack': 'A white shock runs back from the tip.',
  spring: 'Each bounce is smaller than the last.',
  collision: 'One comes from the hilt, one from the tip.',
  fuse: 'It smoulders for a moment before the fire takes.',
  'count-in': 'A third, two thirds, the whole blade, then a flash. Good on stage.',
  misfire: 'For a saber with a temper.',
  overpressure: 'The wait is the fun of it.',
  slingshot: 'A bead of light runs back to the hilt and shoots out.',
  'light-printer': 'Up, down, and up again.',
  zipper: 'Half of the blade on the way up, the rest on the way back.',
  'sparks-first': 'It sets off once all three are on their way.',
  seeds: 'They sit all along the blade, so it lights up everywhere at once.',
  'spin-up': 'It leaves at the tip and comes back in at the hilt.',
  blinds: 'The quickest of the unusual ones.',
  'stack-up': 'It fills from the tip down.',
  'ping-pong': 'It ends in a flash.',
  'stone-drop': 'The rings start in the middle, like a stone in water.',
  'neon-tube': 'Like the light in an old garage.',
  thunderclap: 'Lightning first, then the thunder.',
  'red-hot': 'Like steel in a forge.',
  'tune-in': 'A torn picture comes through twice before it holds.',
  'first-beats': 'It suits Heartbeat and slow, deep fonts.',
  loading: 'It waits a little too long just before the end.',
  built: 'Put wipes, flashes and waits in a row on the Ignition & Retraction page.',
};

export const RETRACTION_MORE: Readonly<Record<string, string>> = {
  standard: 'The way a blade goes out in the films. It suits every style.',
  scroll: 'It is here for designs from other tools that use this name.',
  fadeout: 'Quiet and soft. It suits slow styles.',
  center: 'The last light is in the middle of the blade.',
  flickerOut: 'For an old hilt, or a low battery.',
  drain: 'It runs the other way: the hilt goes dark first.',
  'custom-curve': 'Start slow and end fast, or the other way round.',
  'last-gasp': 'For a blade that does not want to go.',
  smoulder: 'They go out from the tip. It suits Fire and Ember.',
  hourglass: 'Held level, it runs out at both ends.',
  'tape-measure': 'It hits the hilt with a small flash.',
  'tube-tv': 'The dot takes its time.',
  brownout: 'There is one last surge before it is gone.',
  unzip: 'Half of the blade on the way down, the rest on the way back.',
  'flick-off': 'Held still, it sinks into the hilt.',
  sever: 'It burns open from there.',
  'last-embers': 'They are spread along the whole blade.',
  'blown-out': 'Like a candle, with a red wick at the end.',
  'signal-lost': 'It tears twice before it is gone.',
  afterglow: 'Like a lamp that is still warm.',
  unstack: 'The other half of Stack Up.',
  'spin-down': 'The other half of Spin Up.',
  'lights-out': 'Like someone walking through a house at night.',
  flatline: 'The other half of First Beats.',
  slosh: 'Like water in a bottle.',
  'burn-down': 'It leaves the blade glowing red for a moment.',
  dust: 'Every light picks its own moment.',
  supernova: 'What is left flies out from the middle.',
  squeeze: 'It is pressed together at the hilt, and pops off the tip.',
  built: 'Put wipes, flashes and waits in a row on the Ignition & Retraction page.',
};

const TO_SEE: Readonly<Record<MotionInput, string | undefined>> = {
  angle: 'Tilt the hilt to see it',
  twist: 'Twist the hilt to see it',
  swing: 'Swing it to see it',
  clash: 'Clash to see it',
  lockup: 'Hold a lockup to see it',
  spells: undefined,
  battery: undefined,
  none: undefined,
};

const list = (words: string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
const sentences = (...parts: Array<string | undefined>) => parts.filter(Boolean).map((p) => (/[.!?]$/.test(p!) ? p : `${p}.`)).join(' ');

function style(id: string): About | null {
  const entry = getBladeStyle(id);
  if (!entry) return null;
  const input = INTERACTIVE_STYLES.find((s) => s.id === id)?.input;
  const sliders = (STYLE_PARAMS[id] ?? []).map((p) => p.label.toLowerCase());
  const second = SECOND_COLORS[id]?.when;
  return {
    name: entry.label,
    text: sentences(entry.desc, STYLE_MORE[id]),
    note: sentences(
      input && TO_SEE[input],
      second && `Second color: ${second[0].toLowerCase()}${second.slice(1)}`,
      sliders.length > 0 ? `Its own ${sliders.length === 1 ? 'slider' : 'sliders'}: ${list(sliders)}` : undefined,
    ) || undefined,
  };
}

function transition(kind: 'ignition' | 'retraction', id: string): About | null {
  const entry = (kind === 'ignition' ? IGNITION_STYLES : RETRACTION_STYLES).find((s) => s.id === id);
  if (!entry) return null;
  return {
    name: entry.label,
    text: sentences(entry.desc, (kind === 'ignition' ? IGNITION_MORE : RETRACTION_MORE)[id]),
    note: sentences(
      entry.goodMs ? `Give it ${entry.goodMs} ms or more to see it well` : undefined,
      entry.onSaber && `On the saber it is simpler: ${entry.onSaber}`,
    ) || undefined,
  };
}

/** What a control with `data-about` stands for, or null when nothing is known. */
export function about(key: string | null | undefined): About | null {
  const [kind, id] = (key ?? '').split(/:(.*)/s);
  if (!id) return null;
  if (kind === 'style') return style(id);
  return kind === 'ignition' || kind === 'retraction' ? transition(kind, id) : null;
}
