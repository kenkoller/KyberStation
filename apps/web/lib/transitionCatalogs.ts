// ─── Shared transition catalogs (v0.14.0 PR 5a) ──────────────────────────────
//
// Single source of truth for the ignition + retraction styles. Prior
// to this module the catalogs were duplicated inline across three sites:
//
//   components/editor/IgnitionRetractionPanel.tsx    (deep-tuning panel)
//   components/editor/quick/QuickIgnitionPicker.tsx  (Inspector sidebar)
//   components/editor/quick/QuickRetractionPicker.tsx (Inspector sidebar)
//
// The duplication was flagged during PR 3 as a drift risk — if either list
// gained or renamed an entry without the others, the two surfaces would
// disagree about which transitions exist. Extracting here collapses that
// risk; both surfaces now import the same tables.
//
// If you add / rename a transition style, update it here and every consumer
// picks it up automatically (plus MGP thumbnail lookups via
// `lib/ignitionThumbnails.ts` + `lib/retractionThumbnails.ts` — add the
// entry there too so the picker UI has a thumbnail to show).

import { BUILT } from '@kyberstation/codegen';

export interface TransitionStyle {
  /** Machine id — matches the engine's ignition / retraction registry. */
  id: string;
  /** Human-facing display label shown next to the thumbnail. */
  label: string;
  /** One-line description surfaced as the MGP tooltip + thumbnail caption. */
  desc: string;
  /**
   * Optional public path to an animated GIF preview for this variant
   * (Saber GIF Sprint 2). When present, the picker UI swaps the static
   * SVG thumbnail for the GIF on hover. When `undefined`, the picker
   * falls back to the SVG-only behaviour. Backward-compatible: every
   * consumer that previously read `id` / `label` / `desc` continues to
   * work unchanged.
   *
   * Generator: `pnpm --filter @kyberstation/engine gif:pickers`. Output:
   * `apps/web/public/picker-gifs/{ignition,retraction}/<id>.gif`.
   */
  pickerGifPath?: string;
  /** Exists only as ProffieOS code: the preview and the saber run the same thing. */
  ownCode?: true;
  /** What the saber does when ProffieOS can't draw it the way the preview does. */
  onSaber?: string;
  /** It needs about this long to be seen for what it is. */
  goodMs?: number;
}

/**
 * Build the public-asset path for a generated picker GIF. Returns the
 * canonical `/picker-gifs/<kind>/<id>.gif` URL even before the file
 * exists on disk — the file presence is verified in tests + at runtime
 * by `MiniGalleryPicker` (it falls back to the SVG when the asset
 * 404s).
 */
function gifPath(kind: 'ignition' | 'retraction', id: string): string {
  return `/picker-gifs/${kind}/${id}.gif`;
}

export const IGNITION_STYLES: ReadonlyArray<TransitionStyle> = [
  { id: 'standard', label: 'Standard', desc: 'Grows from hilt to tip at an even speed', pickerGifPath: gifPath('ignition', 'standard') },
  { id: 'scroll', label: 'Scroll', desc: 'The same as Standard', pickerGifPath: gifPath('ignition', 'scroll') },
  { id: 'spark', label: 'Spark', desc: 'Grows from the hilt with a bright spark in front', pickerGifPath: gifPath('ignition', 'spark') },
  { id: 'center', label: 'Center Out', desc: 'Starts in the middle and grows both ways', pickerGifPath: gifPath('ignition', 'center') },
  { id: 'wipe', label: 'Wipe', desc: 'Like Standard, with a softer front edge', pickerGifPath: gifPath('ignition', 'wipe'), onSaber: 'a plain wipe, like Standard' },
  { id: 'stutter', label: 'Stutter', desc: 'Moves forward in jerks', pickerGifPath: gifPath('ignition', 'stutter') },
  { id: 'glitch', label: 'Glitch', desc: 'Random pixels light up ahead of the blade', pickerGifPath: gifPath('ignition', 'glitch') },
  { id: 'twist', label: 'Twist', desc: 'Grows with a wave that follows how you twist the hilt', pickerGifPath: gifPath('ignition', 'twist'), onSaber: 'a plain wipe, like Standard' },
  { id: 'swing', label: 'Swing', desc: 'Fills faster when you swing', pickerGifPath: gifPath('ignition', 'swing') },
  { id: 'stab', label: 'Stab', desc: 'A fast burst from the middle', pickerGifPath: gifPath('ignition', 'stab'), onSaber: 'the same as Center Out' },
  { id: 'crackle', label: 'Crackle', desc: 'Random parts flicker on until the blade is full', pickerGifPath: gifPath('ignition', 'crackle') },
  { id: 'fracture', label: 'Fracture', desc: 'Light spreads from several cracks at once', pickerGifPath: gifPath('ignition', 'fracture'), onSaber: 'a plain wipe, like Standard' },
  { id: 'flash-fill', label: 'Flash Fill', desc: 'A white flash, then the color fills in', pickerGifPath: gifPath('ignition', 'flash-fill') },
  { id: 'pulse-wave', label: 'Pulse Wave', desc: 'Four waves, each reaching further than the last', pickerGifPath: gifPath('ignition', 'pulse-wave') },
  { id: 'drip-up', label: 'Drip Up', desc: 'Rises like liquid, with drops in front', pickerGifPath: gifPath('ignition', 'drip-up'), onSaber: 'a plain fade' },
  { id: 'hyperspace', label: 'Hyperspace', desc: 'A bright point at the hilt, streaks, then a solid blade', pickerGifPath: gifPath('ignition', 'hyperspace') },
  { id: 'summon', label: 'Summon', desc: 'Scattered points grow until they meet', pickerGifPath: gifPath('ignition', 'summon'), onSaber: 'a plain wipe, like Standard' },
  { id: 'seismic', label: 'Seismic', desc: 'A thick wave that leaves the blade shaking', pickerGifPath: gifPath('ignition', 'seismic'), onSaber: 'a plain wipe, like Standard' },
  { id: 'custom-curve', label: 'Custom Curve', desc: 'Grows from the hilt. You draw how fast', pickerGifPath: gifPath('ignition', 'custom-curve') },
  { id: 'gravity',       label: 'Gravity',       desc: 'Falls out when it points down, climbs when it points up', ownCode: true, goodMs: 800 },
  { id: 'fulcrum',       label: 'Fulcrum',       desc: 'Your twist picks where it starts',             ownCode: true, goodMs: 800 },
  { id: 'whip-crack',    label: 'Whip Crack',    desc: 'Slow when still, all at once in a swing',      ownCode: true, goodMs: 700 },
  { id: 'spring',        label: 'Spring',        desc: 'Shoots too far, bounces back, settles',        ownCode: true, goodMs: 1000 },
  { id: 'collision',     label: 'Collision',     desc: 'Two fronts crash in the middle',               ownCode: true, goodMs: 800 },
  { id: 'fuse',          label: 'Fuse',          desc: 'A spark climbs and leaves embers, then fire',  ownCode: true, goodMs: 1500 },
  { id: 'count-in',      label: 'Count In',      desc: 'One, two, three, on',                          ownCode: true, goodMs: 1400 },
  { id: 'misfire',       label: 'Misfire',       desc: 'Coughs and dies twice, then catches',          ownCode: true, goodMs: 1500 },
  { id: 'overpressure',  label: 'Overpressure',  desc: 'Heat builds at the hilt until it bursts',      ownCode: true, goodMs: 1200 },
  { id: 'slingshot',     label: 'Slingshot',     desc: 'Pulled back from the tip, then let go',        ownCode: true, goodMs: 1000 },
  { id: 'light-printer', label: 'Light Printer', desc: 'Three passes, each one brighter',              ownCode: true, goodMs: 1500 },
  { id: 'zipper',        label: 'Zipper',        desc: 'Every other piece, then the gaps close',       ownCode: true, goodMs: 900 },
  { id: 'sparks-first',  label: 'Sparks First',  desc: 'Three sparks race ahead, the blade follows',  ownCode: true, goodMs: 700 },
  { id: 'seeds',         label: 'Seeds',         desc: 'Five points grow until they meet',            ownCode: true, goodMs: 700 },
  { id: 'spin-up',       label: 'Spin Up',       desc: 'Runs around the blade, longer every time',    ownCode: true, goodMs: 1000 },
  { id: 'blinds',        label: 'Blinds',        desc: 'Eight slats open together',                   ownCode: true, goodMs: 500 },
  { id: 'stack-up',      label: 'Stack Up',      desc: 'Blocks fly to the tip and pile up',           ownCode: true, goodMs: 1000 },
  { id: 'ping-pong',     label: 'Ping Pong',     desc: 'A spark bounces faster and faster, then on',  ownCode: true, goodMs: 1200 },
  { id: 'stone-drop',    label: 'Stone Drop',    desc: 'Three rings spread, then the blade',          ownCode: true, goodMs: 900 },
  { id: 'neon-tube',     label: 'Neon Tube',     desc: 'The ends warm up, it blinks, it stays on',    ownCode: true, goodMs: 1400 },
  { id: 'thunderclap',   label: 'Thunderclap',   desc: 'Two flashes in the dark, then it rolls in',   ownCode: true, goodMs: 1400 },
  { id: 'red-hot',       label: 'Red Hot',       desc: 'Heats up from red to white, then your color', ownCode: true, goodMs: 1000 },
  { id: 'tune-in',       label: 'Tune In',       desc: 'Static that clears into a blade',             ownCode: true, goodMs: 1200 },
  { id: 'first-beats',   label: 'First Beats',   desc: 'A soft double beat, a strong one, and it is on', ownCode: true, goodMs: 1400 },
  { id: 'loading',       label: 'Loading',       desc: 'Fills in jumps and waits before the end',     ownCode: true, goodMs: 1500 },
  { id: BUILT,           label: 'Build Your Own', desc: 'Your steps on a timeline',                    ownCode: true },
];

export const RETRACTION_STYLES: ReadonlyArray<TransitionStyle> = [
  { id: 'standard', label: 'Standard', desc: 'Shrinks from tip to hilt at an even speed', pickerGifPath: gifPath('retraction', 'standard') },
  { id: 'scroll', label: 'Scroll', desc: 'The same as Standard', pickerGifPath: gifPath('retraction', 'scroll') },
  { id: 'fadeout', label: 'Fade Out', desc: 'The whole blade gets dimmer', pickerGifPath: gifPath('retraction', 'fadeout') },
  { id: 'center', label: 'Center In', desc: 'Shrinks from both ends to the middle', pickerGifPath: gifPath('retraction', 'center') },
  { id: 'shatter', label: 'Shatter', desc: 'Breaks into pieces that go dark', pickerGifPath: gifPath('retraction', 'shatter'), onSaber: 'a plain fade, like Fade Out' },
  { id: 'dissolve', label: 'Dissolve', desc: 'Pixels go out in a random order', pickerGifPath: gifPath('retraction', 'dissolve'), onSaber: 'a plain fade, like Fade Out' },
  { id: 'flickerOut', label: 'Flicker Out', desc: 'Goes out from the tip, flickering like an old lamp', pickerGifPath: gifPath('retraction', 'flickerOut') },
  { id: 'unravel', label: 'Unravel', desc: 'Unwinds from the tip like a thread', pickerGifPath: gifPath('retraction', 'unravel'), onSaber: 'a plain fade, like Fade Out' },
  { id: 'drain', label: 'Drain', desc: 'Runs out from hilt to tip', pickerGifPath: gifPath('retraction', 'drain') },
  { id: 'implode', label: 'Implode', desc: 'Falls in from both ends to one point', pickerGifPath: gifPath('retraction', 'implode'), onSaber: 'the same as Center In' },
  { id: 'evaporate', label: 'Evaporate', desc: 'Small groups flash white and disappear', pickerGifPath: gifPath('retraction', 'evaporate'), onSaber: 'a plain fade, like Fade Out' },
  { id: 'spaghettify', label: 'Spaghettify', desc: 'Stretches toward the hilt, as if a black hole pulls it in', pickerGifPath: gifPath('retraction', 'spaghettify'), onSaber: 'a plain fade that snaps off at the end' },
  { id: 'custom-curve', label: 'Custom Curve', desc: 'Shrinks to the hilt. You draw how fast', pickerGifPath: gifPath('retraction', 'custom-curve') },
  { id: 'last-gasp',     label: 'Last Gasp',     desc: 'Sinks, gasps back up, then goes',              ownCode: true, goodMs: 1200 },
  { id: 'smoulder',      label: 'Smoulder',      desc: 'Burns down to coals that go out one by one',   ownCode: true, goodMs: 1800 },
  { id: 'hourglass',     label: 'Hourglass',     desc: 'Runs out of whichever end is lower',           ownCode: true, goodMs: 1000 },
  { id: 'tape-measure',  label: 'Tape Measure',  desc: 'Creeps, then snaps into the hilt',             ownCode: true, goodMs: 900 },
  { id: 'tube-tv',       label: 'Tube TV',       desc: 'White flash, a line, a last bright dot',       ownCode: true, goodMs: 900 },
  { id: 'brownout',      label: 'Brownout',      desc: 'Loses power in trembling steps',               ownCode: true, goodMs: 1300 },
  { id: 'unzip',         label: 'Unzip',         desc: 'Every other piece goes, then the rest',        ownCode: true, goodMs: 900 },
  { id: 'flick-off',     label: 'Flick Off',     desc: 'Swing to throw the light off the tip',         ownCode: true, goodMs: 600 },
  { id: 'sever',         label: 'Sever',         desc: 'Your twist picks where it is cut',             ownCode: true, goodMs: 900 },
  { id: 'last-embers',   label: 'Last Embers',   desc: 'Six embers go out one by one',                ownCode: true, goodMs: 1500 },
  { id: 'blown-out',     label: 'Blown Out',     desc: 'Flickers, goes dark, leaves smoke',           ownCode: true, goodMs: 1400 },
  { id: 'signal-lost',   label: 'Signal Lost',   desc: 'The picture tears and turns to static',       ownCode: true, goodMs: 1200 },
  { id: 'afterglow',     label: 'Afterglow',     desc: 'Off at once, with a dim glow that stays',     ownCode: true, goodMs: 1200 },
  { id: 'unstack',       label: 'Unstack',       desc: 'Blocks drop into the hilt one by one',        ownCode: true, goodMs: 1000 },
  { id: 'spin-down',     label: 'Spin Down',     desc: 'A gap runs around, grows and slows down',     ownCode: true, goodMs: 1000 },
  { id: 'lights-out',    label: 'Lights Out',    desc: 'Eight parts switch off, one here, one there', ownCode: true, goodMs: 900 },
  { id: 'flatline',      label: 'Flatline',      desc: 'Two weak beats, then a dot runs out',         ownCode: true, goodMs: 1300 },
  { id: 'slosh',         label: 'Slosh',         desc: 'Runs from end to end, shorter each time',     ownCode: true, goodMs: 1000 },
  { id: 'burn-down',     label: 'Burn Down',     desc: 'A flame eats it from the tip',                ownCode: true, goodMs: 900 },
  { id: 'dust',          label: 'Dust',          desc: 'Falls apart light by light',                  ownCode: true, goodMs: 800 },
  { id: 'supernova',     label: 'Supernova',     desc: 'Flares white, then the rest flies out',       ownCode: true, goodMs: 1300 },
  { id: 'squeeze',       label: 'Squeeze',       desc: 'Pressed into a white stub until it pops',     ownCode: true, goodMs: 900 },
  { id: BUILT,           label: 'Build Your Own', desc: 'Your steps on a timeline',                    ownCode: true },
];

/** All ignition + retraction picker GIF paths in one flat array — handy
 *  for bundler manifest checks + the test that asserts these all live in
 *  `/picker-gifs/`. */
export function allPickerGifPaths(): string[] {
  const out: string[] = [];
  for (const s of IGNITION_STYLES) if (s.pickerGifPath) out.push(s.pickerGifPath);
  for (const s of RETRACTION_STYLES) if (s.pickerGifPath) out.push(s.pickerGifPath);
  return out;
}
