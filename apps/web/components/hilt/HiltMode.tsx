'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { phaseTrigger, wholeDesign } from '@kyberstation/codegen';
import type { BladeEngine } from '@kyberstation/engine';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { useModalDialog } from '@/hooks/useModalDialog';
import { BladeLight } from '@/lib/blade/light';
import { askForSensors, canBeHilt, HiltSensor } from '@/lib/hiltSensor';
import { glowSpots, sharpness, useAccessibilityStore } from '@/stores/accessibilityStore';
import { useBladeLookStore } from '@/stores/bladeLookStore';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';

interface HiltModeProps {
  engineRef: RefObject<BladeEngine | null>;
  toggle: () => void;
  trigger: (type: string) => void;
  release: (type: string) => void;
  audio: { muted: boolean; toggleMute: () => void };
}

/** Longer than this, a press is a lockup instead of a blaster block. */
const HOLD_MS = 300;
/** No readings after this long: a computer, or a browser that keeps them back. */
const NO_SENSOR_MS = 2000;

type Stage = 'intro' | 'waiting' | 'live' | 'denied' | 'missing';

const BUTTON = 'min-h-[48px] rounded-full border border-white/30 bg-black/50 px-5 text-ui-base text-white active:border-white';

/** The whole screen is the blade, and the phone is the hilt. */
export function HiltMode(props: HiltModeProps) {
  const open = useUIStore((s) => s.hiltMode);
  return open ? <OpenHilt {...props} /> : null;
}

function OpenHilt({ engineRef, toggle, trigger, release, audio }: HiltModeProps) {
  const close = useCallback(() => useUIStore.getState().setHiltMode(false), []);
  const { dialogRef } = useModalDialog<HTMLDivElement>({ isOpen: true, onClose: close });
  const [stage, setStage] = useState<Stage>('intro');
  const isOn = useBladeStore((s) => s.isOn);
  const phases = useBladeStore((s) => phaseTrigger(wholeDesign(s.config)) === 'menu');
  const listening = stage === 'waiting' || stage === 'live';

  const start = async () => setStage((await askForSensors()) ? 'waiting' : 'denied');

  // The blade follows the phone while this is open, then goes back to its sliders.
  useEffect(() => {
    if (!listening) return;
    const { motionSim, setMotionSim } = useBladeStore.getState();
    setMotionSim({ autoSwing: false, autoDuel: false });
    const sensor = new HiltSensor();
    const onTurn = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      setStage('live');
      const { swing, angle, twist } = sensor.turn(e.alpha ?? 0, e.beta, e.gamma, e.timeStamp);
      setMotionSim({ swing: Math.round(swing * 100), angle: Math.round((angle + 1) * 50), twist: Math.round((twist + 1) * 50) });
    };
    const onShake = (e: DeviceMotionEvent) => {
      const a = e.acceleration?.x != null ? e.acceleration : e.accelerationIncludingGravity;
      const hit = a && sensor.shake(a.x ?? 0, a.y ?? 0, a.z ?? 0, e.timeStamp);
      if (hit && useBladeStore.getState().isOn) trigger(hit);
    };
    window.addEventListener('deviceorientation', onTurn);
    window.addEventListener('devicemotion', onShake);
    const timer = setTimeout(() => setStage((s) => (s === 'waiting' ? 'missing' : s)), NO_SENSOR_MS);
    return () => {
      window.removeEventListener('deviceorientation', onTurn);
      window.removeEventListener('devicemotion', onShake);
      clearTimeout(timer);
      setMotionSim(motionSim);
    };
  }, [listening, trigger]);

  // Nobody touches a hilt often enough to keep a screen awake.
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let gone = false;
    navigator.wakeLock?.request('screen').then((l) => { if (gone) void l.release(); else lock = l; }, () => {});
    return () => { gone = true; void lock?.release(); };
  }, []);

  // ─── The screen is the second button ───
  const press = useRef<{ timer: ReturnType<typeof setTimeout>; held: boolean } | null>(null);
  const onDown = () => {
    if (press.current) return;
    const p = { held: false, timer: setTimeout(() => {
      if (!useBladeStore.getState().isOn) return;
      p.held = true;
      trigger('lockup');
    }, HOLD_MS) };
    press.current = p;
  };
  const onUp = (tapped: boolean) => {
    const p = press.current;
    if (!p) return;
    press.current = null;
    clearTimeout(p.timer);
    if (p.held) release('lockup');
    else if (tapped) { if (useBladeStore.getState().isOn) trigger('blast'); else toggle(); }
  };
  useEffect(() => () => {
    clearTimeout(press.current?.timer);
    if (press.current?.held) release('lockup');
  }, [release]);

  return (
    <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Your phone is the hilt" className="fixed inset-0 z-50 select-none overflow-hidden bg-black text-white" style={{ WebkitTouchCallout: 'none' }}>
      <BladeScreen engineRef={engineRef} />
      {listening && (
        <div data-testid="hilt-screen" className="absolute inset-0" style={{ touchAction: 'none' }}
          onPointerDown={onDown} onPointerUp={() => onUp(true)} onPointerCancel={() => onUp(false)} onContextMenu={(e) => e.preventDefault()} />
      )}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="pointer-events-auto flex justify-between">
          <button type="button" className={BUTTON} onClick={audio.toggleMute} aria-pressed={!audio.muted}>{audio.muted ? 'Sound off' : 'Sound on'}</button>
          <button type="button" className={BUTTON} onClick={close}>Close</button>
        </div>
        {listening ? (
          <div className="pointer-events-auto flex flex-wrap justify-center gap-3">
            <button type="button" className={BUTTON} onClick={toggle}>{isOn ? 'Turn off' : 'Turn on'}</button>
            {phases && <button type="button" className={BUTTON} disabled={!isOn} onClick={() => useBladeStore.getState().changeColor()}>Next phase</button>}
            <button type="button" className={BUTTON} disabled={!isOn} onClick={() => trigger('force')}>Force</button>
          </div>
        ) : (
          <div className="pointer-events-auto mx-auto max-w-sm space-y-3 rounded-xl bg-black/80 p-5 text-ui-base">
            {stage === 'intro' && (
              <>
                <h2 className="text-ui-lg font-semibold">Your phone is the hilt</h2>
                <p>Hold it upright. The blade comes out of the top.</p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>Swing, tilt and roll it like your saber.</li>
                  <li>Tap the screen to block a shot. Keep pressing for a lockup.</li>
                  <li>Knock the side of the phone with your other hand for a clash.</li>
                </ul>
                <p>Keep a firm grip, and don&apos;t hit anything with it.</p>
                <button type="button" className={`${BUTTON} w-full`} onClick={start}>Start</button>
              </>
            )}
            {stage === 'denied' && <p role="alert">Your browser didn&apos;t let KyberStation use the motion sensors. Reload the page and allow them, or check the site settings of your browser.</p>}
            {stage === 'missing' && <p role="alert">No motion sensors answered. This needs a phone or tablet.</p>}
          </div>
        )}
      </div>
    </div>
  );
}

/** The blade from the bottom of the screen to past the top. */
function BladeScreen({ engineRef }: { engineRef: RefObject<BladeEngine | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const buffers = useRef<{ scene: HTMLCanvasElement; light: BladeLight } | null>(null);
  const look = useBladeLookStore((s) => s.look);
  const reduceBloom = useAccessibilityStore((s) => s.reduceBloom);

  useAnimationFrame(useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const engine = engineRef.current;
    if (!canvas || !ctx || !engine || canvas.clientWidth === 0) return;
    const b = (buffers.current ??= { scene: document.createElement('canvas'), light: new BladeLight() });
    const scene = b.scene.getContext('2d');
    if (!scene) return;
    const dpr = sharpness();
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      // The light runs to the right, so its picture lies on its side.
      b.scene.width = h;
      b.scene.height = w;
    }
    scene.fillStyle = '#000';
    scene.fillRect(0, 0, h, w);
    b.light.draw(scene, engine.leds, {
      look, startX: -h * 0.03, length: h * 1.1, centerY: w / 2, radius: w * 0.09, width: h, height: w, haloScale: reduceBloom ? 0.4 : 1, haloSpots: glowSpots(),
    });
    ctx.setTransform(0, -1, 1, 0, 0, h);
    ctx.drawImage(b.scene, 0, 0);
  }, [engineRef, look, reduceBloom]));

  return <canvas ref={canvasRef} aria-hidden className="absolute inset-0 h-full w-full" />;
}

/** Opens it. Nothing on a computer, which has no sensors to swing. */
export function HiltModeButton({ className, children }: { className?: string; children: React.ReactNode }) {
  const [able, setAble] = useState(false);
  useEffect(() => setAble(canBeHilt()), []);
  if (!able) return null;
  return <button type="button" className={className} onClick={() => useUIStore.getState().setHiltMode(true)}>{children}</button>;
}
