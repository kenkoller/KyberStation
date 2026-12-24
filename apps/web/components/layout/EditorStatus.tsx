'use client';

// ─── The right end of the bottom bar: only what needs attention ───

import { useEffect, useRef, useState } from 'react';
import { DesignStatus } from '@/components/layout/StatusBar';
import { LATEST_VERSION } from '@/lib/version';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useChassisPickerStore } from '@/stores/chassisPickerStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { byId } from '@kyberstation/hardware-profiles';

const note = 'min-h-[24px] shrink-0 text-ui-sm text-[rgb(var(--status-warn))] underline-offset-2 hover:underline';

/** The saved saber doesn't say what it is yet. */
function UnknownSaber() {
  const saber = useSaberProfileStore((s) => s.getActiveProfile());
  const open = useChassisPickerStore((s) => s.open);
  if (!saber) return null;
  const own = saber.hardwareProfileId === 'custom-paste';
  if (own ? saber.customPasteConfig?.trim() : saber.hardwareProfileId && byId(saber.hardwareProfileId)) return null;
  return (
    <button type="button" onClick={() => open('manual')} className={note}
      title={own ? 'You chose to use your own config.h but have not pasted it yet' : 'Say which saber this is, so the export fits it'}>
      {own ? 'Paste your config.h' : 'Which saber is it?'}
    </button>
  );
}

const LOWER = { high: 'medium', medium: 'low', low: null } as const;

function SlowPreview() {
  const quality = useAccessibilityStore((s) => s.graphicsQuality);
  const setQuality = useAccessibilityStore((s) => s.setGraphicsQuality);
  const slow = useSlowFor(useFps(), 4000);
  const lower = LOWER[quality];
  if (!slow || !lower) return null;
  return (
    <button type="button" onClick={() => setQuality(lower)} className={note} title="Easier on your computer. View, above the blade, sets it back.">
      The preview is slow. Use lower graphics
    </button>
  );
}

export function EditorStatus() {
  return (
    <div className="flex min-w-0 flex-1 items-center justify-end gap-4 whitespace-nowrap px-3">
      <div role="status" aria-label="Design status" className="flex min-w-0 items-center gap-4">
        <DesignStatus named={false} />
      </div>
      <SlowPreview />
      <UnknownSaber />
      <span className="text-ui-sm text-text-muted">v{LATEST_VERSION}</span>
    </div>
  );
}

/** True once the frame rate has stayed under 30 for this long, so a hiccup says nothing. */
function useSlowFor(fps: number, ms: number): boolean {
  const low = fps > 0 && fps < 30;
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!low) {
      setSlow(false);
      return;
    }
    const timer = setTimeout(() => setSlow(true), ms);
    return () => clearTimeout(timer);
  }, [low, ms]);
  return slow;
}

// ─── Local FPS hook ──────────────────────────────────────────────────────────

function useFps(): number {
  const [fps, setFps] = useState(0);
  const frameCountRef = useRef(0);
  const lastFlushRef = useRef(0);
  const rafRef = useRef(0);

  useEffect(() => {
    function loop(ts: number) {
      if (lastFlushRef.current === 0) lastFlushRef.current = ts;
      frameCountRef.current += 1;
      const elapsed = ts - lastFlushRef.current;
      if (elapsed >= 500) {
        setFps(Math.round((frameCountRef.current / elapsed) * 1000));
        frameCountRef.current = 0;
        lastFlushRef.current = ts;
      }
      rafRef.current = requestAnimationFrame(loop);
    }
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  return fps;
}
