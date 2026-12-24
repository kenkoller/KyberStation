'use client';
import { useRef, useEffect, useCallback } from 'react';
import { editedBlade } from '@kyberstation/codegen';
import { BladeEngine } from '@kyberstation/engine';
import type { EffectType } from '@kyberstation/engine';
import { setPowerSource } from '@/lib/livePower';
import { setSwingSource } from '@/lib/liveSwing';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';
import { getModulatableParameters } from '@/lib/parameterGroups';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import { useAudioFontStore } from '@/stores/audioFontStore';
import { showTransition } from '@/lib/showTransition';
import { soundLengths } from '@/lib/soundLengths';
import { applyEngineRenderPlan, planEngineRender, playedConfig } from '@/lib/engineRenderMode';
import { previewConfig } from '@/lib/liveCode';
import { useSaberShape } from '@/hooks/useSaberShape';

/**
 * Reconcile the editor's two animation-speed controls into ONE multiplier.
 *
 * `uiStore.timeScale` (Settings speed buttons, the PauseButton cycle) and
 * `engine.timeScale` (the canvas TimeScaleControl, `[` / `]` keys) used to
 * be multiplied together every frame — the tick passed `delta *
 * uiStore.timeScale` into `engine.update()`, which scaled it again by
 * `engine.timeScale` — so 0.5× in both places ran at 0.25×. Now only the
 * engine's multiplier is applied (inside `update()`); whichever control
 * changed since the last frame wins and the other is updated to match.
 *
 * @param engineScale  the engine's current `timeScale`
 * @param storeScale   `uiStore.timeScale`
 * @param lastApplied  the value both agreed on after the previous frame
 * @returns the value to apply, and which side must be updated to it
 */
export function reconcileTimeScale(
  engineScale: number,
  storeScale: number,
  lastApplied: number,
): { value: number; update: 'engine' | 'store' | null } {
  if (engineScale !== lastApplied) return { value: engineScale, update: 'store' };
  if (storeScale !== lastApplied) return { value: storeScale, update: 'engine' };
  return { value: lastApplied, update: null };
}

export function useBladeEngine() {
  useSaberShape();
  const engineRef = useRef<BladeEngine | null>(null);
  const config = useBladeStore((s) => s.config);
  const shown = previewConfig(config);
  const topology = useBladeStore((s) => s.topology);
  const motionSim = useBladeStore((s) => s.motionSim);
  const hardwarePreview = useUIStore((s) => s.hardwarePreview);
  const { boardId } = useBoardProfile();
  const fontSounds = useAudioFontStore((s) => s.sounds);

  // Track previous ignition/retraction/style to detect changes
  const prevIgnitionRef = useRef(shown.ignition);
  const prevRetractionRef = useRef(shown.retraction);
  const prevStyleRef = useRef(config.style);
  const blade = editedBlade(config);
  const prevBladeRef = useRef(blade);

  // Lazy init engine + push parameter clamp ranges for modulation routing.
  // Only what the saber can move is in there, so the approximate preview
  // leaves the same routes out as the export.
  useEffect(() => {
    if (!engineRef.current) {
      engineRef.current = new BladeEngine();
      const clampRanges = new Map<string, { min: number; max: number; default: number }>(
        getModulatableParameters().map((p) => [
          p.path,
          { min: p.range.min, max: p.range.max, default: p.default },
        ]),
      );
      engineRef.current.setParameterClampRanges(clampRanges);
      // The store starts with the blade on, so light it.
      const { isOn, config: first } = useBladeStore.getState();
      if (isOn) engineRef.current.ignite(playedConfig(first));
    }
  }, []);

  // ── Always-on engine tick (state sync) ──
  //
  // The 2D BladeCanvas used to own the engine tick loop. That was fine when
  // the 2D canvas was always mounted, but the workbench now conditionally
  // renders 3D view / fullscreen / mobile views that don't mount BladeCanvas.
  // When those views were active, the engine never ticked — ignition /
  // retraction transitions froze mid-state, and `bladeState` in the store
  // went stale (BladeCanvas3D would keep reading the last value written by
  // a previous 2D session).
  //
  // Fix (saber-visibility 2026-04-18): move the engine tick + bladeState
  // sync to `useBladeEngine`. BladeCanvas's render loop now only paints;
  // the engine advances regardless of which view is mounted. Views that
  // read `bladeState` from the store (BladeCanvas3D, CrystalRevealScene,
  // OLEDPreview) now see the engine's real state.
  useEffect(() => {
    let rafId = 0;
    let prevTime = performance.now();
    let lastTimeScale = 1;
    let drawn: unknown;
    const tick = (time: number) => {
      const engine = engineRef.current;
      if (engine) {
        const delta = time - prevTime;
        prevTime = time;
        const ui = useUIStore.getState();
        // One time-scale multiplier, applied once, inside engine.update().
        const scale = reconcileTimeScale(engine.timeScale, ui.timeScale, lastTimeScale);
        if (scale.update === 'engine') engine.timeScale = scale.value;
        else if (scale.update === 'store') ui.setTimeScale(scale.value);
        lastTimeScale = engine.timeScale;
        if (!ui.animationPaused) {
          // Read the current config from the store (not from closure) so
          // live updates (e.g. colour changes) are picked up immediately.
          engine.update(delta, playedConfig(useBladeStore.getState().config));
        } else if (drawn !== undefined && drawn !== useBladeStore.getState().config) {
          // No time passes, but a new color or look still shows.
          engine.update(0, playedConfig(useBladeStore.getState().config));
        }
        drawn = useBladeStore.getState().config;
        if (engine.templateError !== ui.previewError) ui.setPreviewError(engine.templateError);
        // Mirror engine state into store. Zustand dedupes identical writes,
        // but we compare explicitly to skip work when state hasn't transitioned.
        const currentState = useBladeStore.getState().bladeState;
        if (engine.state !== currentState) {
          useBladeStore.getState().setBladeState(engine.state);
        }
      } else {
        prevTime = time;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, []);

  // ── Render mode + Hardware Preview template (single source of truth) ──
  //
  // `planEngineRender` derives BOTH the render mode and the generated
  // ProffieOS template from the current board, the HW toggle and the
  // config; `applyEngineRenderPlan` applies it idempotently. See
  // `lib/engineRenderMode.ts` for the precedence rules and for the
  // board-switch race this replaced (the old split between this hook and
  // `useHardwarePreview` dropped the canvas to the approximation whenever
  // the user switched between two Proffie boards).
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    applyEngineRenderPlan(engine, planEngineRender(config, { boardId, hardwarePreview, topology }));
  }, [boardId, hardwarePreview, config, topology]);

  // Sync engine topology when store topology changes. Not by its number of LEDs:
  // a crossguard can have as many as a single blade.
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.topology !== topology) engine.setTopology(topology);
  }, [topology]);

  // Sync motion simulation targets
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.motion.targetSwing = motionSim.swing / 100;
    engine.motion.targetAngle = (motionSim.angle - 50) / 50;
    engine.motion.targetTwist = (motionSim.twist - 50) / 50;
    engine.batteryLevel = motionSim.battery / 100;
    engine.motion.autoSwing = motionSim.autoSwing;
    engine.motion.autoDuel = motionSim.autoDuel;
  }, [motionSim]);

  // The graphs show the swing the engine is making, and what its LEDs draw
  useEffect(() => {
    setSwingSource(() => engineRef.current?.motion.swingSpeed ?? 0);
    setPowerSource(() => engineRef.current);
    return () => {
      setSwingSource(null);
      setPowerSource(null);
    };
  }, []);

  // Designs can last as long as the font's sounds
  useEffect(() => {
    if (engineRef.current) engineRef.current.soundLengths = soundLengths(fontSounds);
  }, [fontSounds]);

  // The Play buttons on the ignition page
  useEffect(
    () =>
      useBladeStore.subscribe((state, before) => {
        const engine = engineRef.current;
        if (!engine || !state.replay || state.replay === before.replay) return;
        const ignites = state.replay.what === 'ignition';
        if (ignites) engine.replayIgnition(playedConfig(state.config));
        else engine.replayRetraction();
        state.setIsOn(ignites);
      }),
    [],
  );

  // Special abilities and color change used in the panels
  useEffect(
    () =>
      useBladeStore.subscribe((state, before) => {
        if (state.ability && state.ability !== before.ability) engineRef.current?.triggerUserEffect(state.ability.id);
        if (state.colorChanges !== before.colorChanges) engineRef.current?.changeColor();
      }),
    [],
  );

  // Auto-replay ignition when ignition or retraction style changes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    const ignitionChanged = shown.ignition !== prevIgnitionRef.current;
    const retractionChanged = shown.retraction !== prevRetractionRef.current;

    prevIgnitionRef.current = shown.ignition;
    prevRetractionRef.current = shown.retraction;
    prevStyleRef.current = config.style;
    // Another blade's settings are not a change.
    const sameBlade = prevBladeRef.current === blade;
    prevBladeRef.current = blade;

    // Show the new one at once while the blade is on.
    if (!sameBlade || !useBladeStore.getState().isOn) return;
    if (ignitionChanged) engine.replayIgnition(playedConfig(useBladeStore.getState().config));
    else if (retractionChanged) showTransition('retraction');

    // Style changes are picked up automatically by renderSegment reading config.style,
    // no replay needed — the next frame will use the new style.
  }, [shown.ignition, shown.retraction, config.style, blade]);

  const ignite = useCallback(() => {
    // Pass the current config so the engine can trigger the PREON
    // pre-state when config.preonEnabled is on.
    engineRef.current?.ignite(playedConfig(useBladeStore.getState().config));
    useBladeStore.getState().setIsOn(true);
    useBladeStore.getState().addEffectLog(`${new Date().toLocaleTimeString()}: IGNITION`);
  }, []);

  const retract = useCallback(() => {
    engineRef.current?.retract();
    useBladeStore.getState().setIsOn(false);
    useBladeStore.getState().addEffectLog(`${new Date().toLocaleTimeString()}: RETRACTION`);
  }, []);

  /** Whoever presses a button wants to see it happen. */
  const goOn = () => {
    if (useUIStore.getState().isPaused) useUIStore.getState().setPaused(false);
  };

  const toggle = useCallback(() => {
    goOn();
    if (useBladeStore.getState().isOn) retract();
    else ignite();
  }, [ignite, retract]);

  const triggerEffect = useCallback((type: string, params?: { strength?: number }) => {
    const engine = engineRef.current;
    if (!engine) return;
    goOn();
    engine.triggerEffect(type as EffectType, params);
    useBladeStore.getState().addEffectLog(`${new Date().toLocaleTimeString()}: ${type.toUpperCase()}`);
  }, []);

  const releaseEffect = useCallback((type: string) => {
    engineRef.current?.releaseEffect(type as EffectType);
  }, []);

  return { engineRef, config, ignite, retract, toggle, triggerEffect, releaseEffect };
}
