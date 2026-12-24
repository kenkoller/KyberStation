'use client';

// The one audio engine of the app. KyberStation has no sounds of its own:
// everything heard here is a file of the sound font the user opened, picked the
// way ProffieOS picks it (`soundsFor`). Without a font nothing plays.
//
// There is a single AudioContext, because browsers allow only a few per site.
// It is made on the first click or key that needs it; browsers refuse sound
// before that.

import {
  FontPlayer,
  SmoothSwingEngine,
  AudioFilterChain,
  parseFileList,
  extractFontName,
  decodeFont,
  fileOf,
  placeSound,
  readFontConfigFiles,
  soundsFor,
  type FontManifest,
  type FontSound,
  placesFor,
  type SoundPart,
} from '@kyberstation/sound';

import { fontExtrasOf, settingsOf, useFontExtrasStore } from '@/stores/fontExtrasStore';
import { useAudioFontStore } from '@/stores/audioFontStore';
import { useAudioMixerStore } from '@/stores/audioMixerStore';
import { useAudioMuteStore } from '@/stores/audioMuteStore';
import { useAudioPlaybackStore } from '@/stores/audioPlaybackStore';
import { useAudioAnalyserStore } from '@/stores/audioAnalyserStore';
import { useUIStore } from '@/stores/uiStore';
import {
  saveFontToDB, loadFontFromDB, getLastUsedFontName, savePickedSound, loadPickedSound, deletePickedSound,
} from '@/lib/fontDB';
import { forTheBoard, withPicks } from '@/lib/soundPicks';
import {
  DEFAULT_ANALYSER_FFT_SIZE,
  DEFAULT_ANALYSER_SMOOTHING,
} from '@/hooks/useAudioAnalyser';

// ─── Singleton state ───────────────────────────────────────────────────────

interface AudioEngineNodes {
  ctx: AudioContext;
  player: FontPlayer;
  smoothSwing: SmoothSwingEngine;
  filterChain: AudioFilterChain;
  masterGain: GainNode;
  analyser: AnalyserNode;
}

let engineNodes: AudioEngineNodes | null = null;
let initFailed = false;

// AudioContext creation counter — exposed only as a test getter.
// Bumps once per successful `ensureAudioEngineInit()` call that
// actually constructs an AudioContext. Singleton-ness regression
// sentinel reads this to confirm multiple consumers share one ctx.
let audioContextCreationCount = 0;

/** The blade is lit, so it hums as soon as there is a font with a hum. */
let humActive = false;
/** Pending "start the hum after the ignition sound" timer. */
let humStartTimer: ReturnType<typeof setTimeout> | null = null;

function cancelHumStart(): void {
  if (humStartTimer !== null) clearTimeout(humStartTimer);
  humStartTimer = null;
}

/** Every sound of the open font that ProffieOS could play for `part`. */
function buffersFor(part: SoundPart): AudioBuffer[] {
  return soundsFor(useAudioFontStore.getState().sounds, part)?.sounds.map((s) => s.buffer) ?? [];
}

/** One of them. The saber picks at random too. */
function pick(part: SoundPart): AudioBuffer | null {
  const buffers = buffersFor(part);
  return buffers[Math.floor(Math.random() * buffers.length)] ?? null;
}

function hasFont(): boolean {
  return useAudioFontStore.getState().sounds.length > 0;
}

/** Give the engine the open font's settings. */
function applyFontSettings(nodes: AudioEngineNodes): void {
  const settings = settingsOf(useAudioFontStore.getState().fontName);
  humVolume = settings.humVolume / 16;
  nodes.player.setHumVolume(humVolume);
  nodes.player.setEffectVolume(settings.effectVolume / 16);
  nodes.smoothSwing.settings = settings;
}

/** Give the engine the open font's sounds for swings, and hum on with it. */
function takeFont(nodes: AudioEngineNodes): void {
  applyFontSettings(nodes);
  nodes.smoothSwing.loadAccents(buffersFor('swing'));
  nodes.smoothSwing.loadPairs(buffersFor('swingl'), buffersFor('swingh'));
  nodes.player.stopListening();
  nodes.player.release(null);
  const hum = humActive ? pick('hum') : null;
  if (hum) nodes.player.playHum(hum);
  else nodes.player.stopHum();
  if (humActive) nodes.smoothSwing.start();
}

/** The open font's hum loudness, before a swing pushes it down. */
let humVolume = 1;

// Subscriptions installed once at first init. The cleanup fns get
// invoked from `__resetAudioEngineForTesting` (tests only); in
// production the singleton lives for the lifetime of the page.
const installedSubscriptions: Array<() => void> = [];

// Test seam — replaces `new AudioContext()` so node-env tests can
// exercise the singleton without a Web Audio runtime. Production
// passes through to the real constructor.
type AudioContextCtor = new () => AudioContext;
let audioContextFactory: AudioContextCtor | null = null;

function getAudioContextCtor(): AudioContextCtor {
  if (audioContextFactory) return audioContextFactory;
  // Browser path — `AudioContext` is a global. Some legacy browsers
  // expose `webkitAudioContext` instead; use whichever exists.
  if (typeof window !== 'undefined') {
    const w = window as unknown as {
      AudioContext?: AudioContextCtor;
      webkitAudioContext?: AudioContextCtor;
    };
    return (w.AudioContext ?? w.webkitAudioContext) as AudioContextCtor;
  }
  // SSR / node path — caller will catch the construction throw and
  // mark `initFailed = true`, which is the correct behavior since
  // there's no Web Audio without a browser.
  return (globalThis as { AudioContext?: AudioContextCtor }).AudioContext ?? (function NoAudioContext(): never {
    throw new Error('AudioContext not available in this environment');
  } as unknown as AudioContextCtor);
}

// ─── Public API ────────────────────────────────────────────────────────────

/**
 * Initialise the audio engine singleton on first user gesture. Idempotent
 * — subsequent calls return the cached singleton without recreating it.
 *
 * Returns `true` if the singleton is initialised (either by this call or
 * a previous one), `false` if construction failed (unsupported environment,
 * autoplay-policy violation before user gesture, etc.).
 *
 * AudioContext is created lazily because Chrome's autoplay policy throws
 * `NotSupportedError` if `new AudioContext()` runs before any user
 * gesture. Every consumer's play/load/toggle path calls `ensureAudioEngineInit()`
 * inside a click/keydown handler.
 */
export function ensureAudioEngineInit(): boolean {
  if (engineNodes) return true;
  if (initFailed) return false;

  try {
    const Ctor = getAudioContextCtor();
    const ctx = new Ctor();
    audioContextCreationCount++;

    const player = new FontPlayer(ctx);

    // Master gain for mute control. Initial value reads from the store
    // directly so a freshly-created singleton picks up the latest store
    // state at construction time (the store may have changed after the
    // last reset and before this init).
    const masterGain = ctx.createGain();
    masterGain.gain.value = useAudioMuteStore.getState().muted ? 0 : 1;

    // Analyser tap for the AnalysisRail audio-waveform layer. The graph:
    //
    //   player → filterChain → masterGain → analyser → ctx.destination
    //                                                  ↑
    //                                          (transparent — passes
    //                                           audio unchanged)
    //
    // AnalyserNode IS the canonical Web Audio "tap" — it has unity gain
    // on its output and exposes time/frequency-domain readers. Putting
    // it AFTER masterGain means muting silences both audio output AND
    // the waveform reading; putting it BEFORE would render a live
    // waveform while the user thinks they've muted.
    const analyser = ctx.createAnalyser();
    analyser.fftSize = DEFAULT_ANALYSER_FFT_SIZE;
    analyser.smoothingTimeConstant = DEFAULT_ANALYSER_SMOOTHING;
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);

    // Publish to the global analyser store so the AnalysisRail's
    // audio-waveform layer can read time-domain frames without
    // prop-drilling. With a singleton there's only one node to publish.
    useAudioAnalyserStore.getState().setAnalyser(analyser);

    // Insert filter chain: player -> filterChain -> masterGain
    const initialConfig = useAudioMixerStore.getState().buildFilterChainConfig();
    const filterChain = new AudioFilterChain(ctx, initialConfig);
    player.getOutput().connect(filterChain.getInput());
    filterChain.getOutput().connect(masterGain);

    // SmoothSwing engine outputs through the same master gain.
    const smoothSwing = new SmoothSwingEngine(ctx, masterGain);
    smoothSwing.onHumVolume = (volume) => player.setHumVolume(humVolume * volume);

    // Resume context if suspended (Chrome autoplay policy). Subsequent
    // pause-on-isPaused will call suspend() again as needed.
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    engineNodes = {
      ctx,
      player,
      smoothSwing,
      filterChain,
      masterGain,
      analyser,
    };

    takeFont(engineNodes);
    installedSubscriptions.push(
      useFontExtrasStore.subscribe(() => {
        if (engineNodes) applyFontSettings(engineNodes);
      }),
    );

    // ── Install module-scope subscriptions (once per singleton) ──
    //
    // These were per-instance `useEffect`s pre-singleton. Moving them
    // module-scope means they fire exactly once per singleton lifetime,
    // not once per consumer hook-mount.

    // Mute → master gain. Pushed via subscribe so we don't need a render.
    installedSubscriptions.push(
      useAudioMuteStore.subscribe((state) => {
        const nodes = engineNodes;
        if (!nodes) return;
        nodes.masterGain.gain.value = state.muted ? 0 : 1;
      }),
    );

    // Pause → AudioContext suspend/resume. Distinct from mute: pause
    // freezes the entire audio graph (transient simulation freeze),
    // mute zeroes the master gain (persistent user preference). Each
    // is the right tool for its job.
    installedSubscriptions.push(
      useUIStore.subscribe((state, prev) => {
        if (state.isPaused === prev.isPaused) return;
        const nodes = engineNodes;
        if (!nodes) return;
        if (state.isPaused) {
          nodes.ctx.suspend();
        } else {
          nodes.ctx.resume();
        }
      }),
    );

    // Mixer (EQ / effects) → filterChain config. Sub on every change
    // since `setConfig` internally diffs and only rewires when needed.
    installedSubscriptions.push(
      useAudioMixerStore.subscribe(() => {
        const nodes = engineNodes;
        if (!nodes) return;
        const config = useAudioMixerStore.getState().buildFilterChainConfig();
        nodes.filterChain.setConfig(config);
      }),
    );

    // SwingSpeed bus → SmoothSwingEngine. Imperative subscribe so the
    // listener fires on every store flip without re-rendering React.
    // SmoothSwingEngine.update() is a no-op until pairs are loaded
    // and `start()` has been called, so subscribing here is safe.
    installedSubscriptions.push(
      useAudioPlaybackStore.subscribe(() => {
        const nodes = engineNodes;
        if (!nodes) return;
        nodes.smoothSwing.update(useAudioPlaybackStore.getState().swingSpeed);
      }),
    );

    // Another font: hum and swing with its sounds from now on.
    installedSubscriptions.push(
      useAudioFontStore.subscribe((state, prev) => {
        if (state.sounds !== prev.sounds && engineNodes) takeFont(engineNodes);
      }),
    );

    return true;
  } catch {
    initFailed = true;
    return false;
  }
}

/**
 * Get the singleton's AudioContext, or null if not yet initialised. Most
 * consumers should NOT use this directly — `ensureAudioEngineInit()` +
 * the action helpers cover production needs. Exposed for the rare
 * consumer that needs raw graph access (FontPlayer's decode helper, etc.).
 */
export function getAudioContext(): AudioContext | null {
  return engineNodes?.ctx ?? null;
}

/** True if `ensureAudioEngineInit()` has been called and succeeded. */
export function isAudioEngineInitialised(): boolean {
  return engineNodes !== null;
}

// ─── Action helpers ────────────────────────────────────────────────────────

/** The sound for turning on, and the hum. Without the preon sound: the saber
 *  waits for that one before it lights the blade, and the preview doesn't. */
export function playIgnition(): void {
  cancelHumStart();
  if (!hasFont() || !ensureAudioEngineInit()) {
    humActive = true;
    return;
  }
  const { player, smoothSwing } = engineNodes!;
  const out = pick('out');
  if (out) player.play(out);

  // ProffieOS brings the hum in shortly before the ignition sound ends.
  const length = (out?.duration ?? 0) * 1000;
  humStartTimer = setTimeout(() => {
    humStartTimer = null;
    humActive = true;
    const hum = pick('hum');
    if (hum) player.playHum(hum);
  }, Math.max(0, length - settingsOf(useAudioFontStore.getState().fontName).humStart));

  // Silent until the blade moves fast enough.
  smoothSwing.start();
}

export function playRetraction(): void {
  cancelHumStart();
  humActive = false;
  if (!engineNodes) return;
  const { player, smoothSwing } = engineNodes;
  player.release(null);
  player.stopHum();
  smoothSwing.stop();
  player.play(...[pick('in'), pick('pstoff')].filter((b) => b !== null));
}

/** The effects that last: what plays first, meanwhile and at the end. */
const HELD: Record<string, readonly [SoundPart, SoundPart, SoundPart]> = {
  lockup: ['bgnlock', 'lockup', 'endlock'],
  drag: ['bgndrag', 'drag', 'enddrag'],
  melt: ['bgnmelt', 'melt', 'endmelt'],
  lightning: ['bgnlb', 'lb', 'endlb'],
};
const ONCE: Record<string, SoundPart> = { clash: 'clash', blast: 'blast', stab: 'stab', force: 'force' };

/** The font's sound for an effect. One it has no sound for is silent, as on the saber. */
export function playEffect(effect: string): void {
  if (!hasFont() || !ensureAudioEngineInit()) return;
  const { player } = engineNodes!;
  const held = HELD[effect];
  if (held) player.hold(pick(held[0]), pick(held[1]));
  const once = ONCE[effect] && pick(ONCE[effect]);
  if (once) player.play(once);
}

/** Ends a held effect. */
export function releaseEffect(effect: string): void {
  const held = HELD[effect];
  if (held) engineNodes?.player.release(pick(held[2]));
}

/** One file of the font, in place of the one before. Hums go on until `stopListening`. */
export function listenTo({ file, buffer }: FontSound, onEnd: () => void): void {
  if (!ensureAudioEngineInit()) return;
  useAudioMuteStore.getState().setMuted(false);
  const { name } = placeSound(file.path);
  engineNodes!.player.listen(buffer, name === 'hum' || name === 'humm', onEnd);
}

export function stopListening(): void {
  engineNodes?.player.stopListening();
}

/**
 * Update smooth-swing crossfade based on current swing speed.
 *
 * Writes to the shared `audioPlaybackStore` rather than touching the
 * SmoothSwingEngine directly. The singleton subscribes to the store
 * and pushes the value into its SmoothSwingEngine. This indirection
 * is preserved from the pre-singleton era — multiple call sites
 * (AppShell.useAudioSync, MotionSimPanel, etc.) write through it.
 *
 * @param speed normalised swing speed (0-1)
 */
export function updateSwing(speed: number): void {
  useAudioPlaybackStore.getState().setSwingSpeed(speed);
}

/** The font with the sounds the user picked for it. */
async function asPicked(font: string, own: readonly FontSound[]): Promise<readonly FontSound[]> {
  const picks = Object.entries(fontExtrasOf(font)?.sounds ?? {}) as Array<[SoundPart, { places: string[] }]>;
  if (picks.length === 0) return own;
  const picked = [];
  for (const [part, { places }] of picks) {
    const data = await loadPickedSound(font, part).catch(() => null);
    const buffer = data && (await engineNodes!.ctx.decodeAudioData(data.slice(0)).catch(() => null));
    if (buffer) picked.push({ places, buffer });
    // The browser has cleared the file, so the font's own sound is what the saber gets.
    else useFontExtrasStore.getState().setSound(font, part, null);
  }
  return withPicks(own, picked);
}

async function playAsPicked(font: string): Promise<void> {
  const { fontName, manifest, ownSounds, warnings, setFont } = useAudioFontStore.getState();
  if (fontName !== font || !manifest) return;
  const sounds = await asPicked(font, ownSounds);
  if (useAudioFontStore.getState().fontName === font) setFont(font, manifest, sounds, warnings, ownSounds);
}

/** The file of one of the font's own sounds, as it was opened. */
async function fileOfOwn(font: string, { file }: FontSound): Promise<ArrayBuffer | undefined> {
  const stored = await loadFontFromDB(font);
  const alike = stored?.manifest.files.filter((f) => f.category === file.category) ?? [];
  return stored?.audioData.get(file.category)?.[alike.findIndex((f) => f.path === file.path)];
}

/** Plays another sound for `part`: one of the font's own, or a file. False when it can't be read. */
export async function pickSound(part: SoundPart, sound: FontSound | File): Promise<boolean> {
  const { fontName: font, ownSounds } = useAudioFontStore.getState();
  if (!font || !ensureAudioEngineInit()) return false;
  try {
    const raw = sound instanceof File ? await sound.arrayBuffer() : await fileOfOwn(font, sound);
    if (!raw) return false;
    await savePickedSound(font, part, await forTheBoard(raw));
    const name = sound instanceof File ? sound.name : sound.file.name;
    const places = placesFor(ownSounds.map((s) => s.file), part);
    useFontExtrasStore.getState().setSound(font, part, { label: name.replace(/\.[a-z0-9]+$/i, ''), places });
    await playAsPicked(font);
    return true;
  } catch {
    return false;
  }
}

/** Back to the font's own sound. */
export async function unpickSound(part: SoundPart): Promise<void> {
  const font = useAudioFontStore.getState().fontName;
  if (!font) return;
  useFontExtrasStore.getState().setSound(font, part, null);
  await playAsPicked(font);
  await deletePickedSound(font, part).catch(() => undefined);
}

/** Opens a font from its files, and keeps it in this browser for the next visit. */
export async function loadFont(files: FileList | File[]): Promise<FontManifest | null> {
  if (!ensureAudioEngineInit()) return null;
  const { setIsLoading, setLoadProgress, setFont } = useAudioFontStore.getState();
  setIsLoading(true);
  setLoadProgress(0);

  try {
    const manifest = parseFileList(files);
    const name = extractFontName(files);

    // Read before the font is announced, so its first swing is right.
    useFontExtrasStore.getState().setOwnFiles(name, await readFontConfigFiles(files));

    const { sounds, warnings } = await decodeFont(files, manifest, engineNodes!.ctx, (loaded, total) =>
      setLoadProgress(loaded / total),
    );
    setFont(name, manifest, await asPicked(name, sounds), [...manifest.warnings, ...warnings], sounds);

    const all = Array.from(files);
    const raw = new Map<string, ArrayBuffer[]>();
    for (const sound of manifest.files) {
      const file = fileOf(all, sound);
      if (file) raw.set(sound.category, [...(raw.get(sound.category) ?? []), await file.arrayBuffer()]);
    }
    saveFontToDB(name, manifest, raw).catch(() => {
      // It then has to be opened again next time.
    });
    return manifest;
  } catch {
    setIsLoading(false);
    return null;
  }
}

/**
 * Wraps `audioMuteStore.toggleMute()` with `ensureAudioEngineInit()` so
 * the AudioContext is created in the user-gesture frame even if no
 * audio has played yet. Without this, a user who toggles "Sound ON"
 * without first triggering a sound would have to click again to hear
 * anything (Chrome autoplay).
 */
export function toggleMute(): void {
  ensureAudioEngineInit();
  useAudioMuteStore.getState().toggleMute();
}

/**
 * Restore the last-used font from IndexedDB on app load. Idempotent:
 * if a font is already loaded, this is a no-op. Called once from the
 * `useAudioEngine` hook on its first mount per app lifetime.
 */
let restoreInProgress: Promise<void> | null = null;

export function restoreLastFont(): Promise<void> {
  if (restoreInProgress) return restoreInProgress;

  restoreInProgress = (async () => {
    try {
      const lastName = await getLastUsedFontName();
      if (!lastName) return;
      // Don't restore if a font is already loaded
      if (useAudioFontStore.getState().fontName) return;

      const stored = await loadFontFromDB(lastName);
      if (!stored) return;

      if (!ensureAudioEngineInit()) return;
      const { ctx } = engineNodes!;

      // Each category holds its files in the order of the manifest.
      const next = new Map<string, number>();
      const sounds: FontSound[] = [];
      for (const file of stored.manifest.files) {
        const i = next.get(file.category) ?? 0;
        next.set(file.category, i + 1);
        const data = stored.audioData.get(file.category)?.[i];
        // `decodeAudioData` empties what it is given.
        const buffer = data && (await ctx.decodeAudioData(data.slice(0)).catch(() => null));
        if (buffer) sounds.push({ file, buffer });
      }
      sounds.sort((a, b) => a.file.path.localeCompare(b.file.path, 'en', { numeric: true }));
      const played = await asPicked(lastName, sounds);
      // Someone may have opened another font meanwhile.
      if (useAudioFontStore.getState().fontName) return;
      useAudioFontStore.getState().setFont(lastName, stored.manifest, played, [], sounds);
    } catch {
      // Best-effort — IDB read failures shouldn't break the app.
    }
  })();

  return restoreInProgress;
}

// ─── Test seams ────────────────────────────────────────────────────────────

/**
 * Inject a stub `AudioContext` constructor for tests. Production passes
 * `null` to clear the override and fall back to the real `AudioContext`.
 *
 * Pattern matches `__setCardFrameRendererForTesting` /
 * `__setCreateQrSurfaceForTesting` in `cardSnapshot.ts`.
 */
export function __setAudioContextFactoryForTesting(
  factory: AudioContextCtor | null,
): void {
  audioContextFactory = factory;
}

/**
 * Reset the singleton between tests. Disposes the current engine
 * (if any) and clears all installed subscriptions, the analyser
 * publication, the hum-active flag, and the AudioContext counter.
 *
 * Calling pattern from a test:
 *
 *   beforeEach(() => {
 *     __resetAudioEngineForTesting();
 *     __setAudioContextFactoryForTesting(MyStubAudioContextCtor);
 *   });
 *
 * Mirrors the `__resetXxxForTesting` shape used by Zustand stores.
 */
export function __resetAudioEngineForTesting(): void {
  // Dispose any active engine resources.
  if (engineNodes) {
    try {
      engineNodes.smoothSwing.dispose();
      engineNodes.filterChain.dispose();
      engineNodes.player.dispose();
      try {
        engineNodes.analyser.disconnect();
      } catch {
        // Already disconnected — fine.
      }
      // ctx.close() rejects on already-closed contexts in some browsers;
      // ignore.
      const closeFn = engineNodes.ctx.close;
      if (typeof closeFn === 'function') {
        try {
          closeFn.call(engineNodes.ctx);
        } catch {
          // ignore
        }
      }
    } catch {
      // Tests inject stubs that may not implement every dispose hook —
      // swallow so reset always succeeds.
    }
  }

  for (const unsub of installedSubscriptions) {
    try {
      unsub();
    } catch {
      // ignore
    }
  }
  installedSubscriptions.length = 0;

  // Clear analyser publication if we own it.
  const currentAnalyser = useAudioAnalyserStore.getState().analyser;
  if (engineNodes && currentAnalyser === engineNodes.analyser) {
    useAudioAnalyserStore.getState().setAnalyser(null);
  }

  engineNodes = null;
  initFailed = false;
  cancelHumStart();
  humActive = false;
  audioContextCreationCount = 0;
  restoreInProgress = null;
}

/**
 * AudioContext creation counter. Incremented each time
 * `ensureAudioEngineInit()` actually constructs a new AudioContext.
 * Singleton-ness regression sentinel reads this to confirm that
 * multiple consumers share one context.
 *
 * Test-only — production code should never read this.
 */
export function __getAudioContextCreationCountForTesting(): number {
  return audioContextCreationCount;
}

/**
 * Read the hum-active flag for tests. Production code should call the
 * action helpers (`playIgnition`, `stopHum`) which mutate it as a
 * side effect.
 */
export function __getHumActiveForTesting(): boolean {
  return humActive;
}
