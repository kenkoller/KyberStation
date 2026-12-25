'use client';
import { useEffect, useRef, useState } from 'react';
import { useHistoryTracking } from '@/hooks/useHistoryTracking';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useUIStore } from '@/stores/uiStore';
import { useBladeStore } from '@/stores/bladeStore';
import { useAudioEngine } from '@/hooks/useAudioEngine';
import { useAudioSync } from '@/hooks/useAudioSync';
import { useThemeApplier } from '@/hooks/useThemeApplier';
import { useAccessibilityApplier } from '@/hooks/useAccessibilityApplier';
import { useCrystalAccent } from '@/hooks/useCrystalAccent';
import { usePerformanceTier } from '@/hooks/usePerformanceTier';
import { useAurebesh } from '@/hooks/useAurebesh';
import { usePauseSystem } from '@/hooks/usePauseSystem';
import { CompactShell, WorkbenchLayout } from '@/components/layout/lazyShells';
import { SimpleEditor } from '@/components/simple/SimpleEditor';
import { clearOutRecordings } from '@/lib/nameRecordings';
import { adoptOldList } from '@/lib/saberList';
import { useEditorLevelStore } from '@/stores/editorLevelStore';
import { HelpMode } from '@/components/shared/HelpMode';
import { TitleHints } from '@/components/shared/TitleHints';

const HINTS = <><TitleHints /><HelpMode /></>;

export function AppShell() {
  // Layout-independent side effects — run once, whatever the breakpoint.
  const audio = useAudioEngine();
  useAudioSync(audio);
  useThemeApplier();
  useAccessibilityApplier();
  useCrystalAccent();
  usePerformanceTier();
  useAurebesh();
  usePauseSystem();
  useEffect(adoptOldList, []);
  useEffect(clearOutRecordings, []);
  // Here rather than in one editor, so changing level keeps the undo steps.
  useHistoryTracking();
  const level = useEditorLevelStore((s) => s.level);
  const setSidebarWidth = useUIStore((s) => s.setSidebarWidth);

  const { isMobile, isTablet } = useBreakpoint();
  const [showA11yPanel, setShowA11yPanel] = useState(false);

  // ── Sidebar resize handling ──
  const sidebarDragRef = useRef<{ startX: number; startWidth: number } | null>(null);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!sidebarDragRef.current) return;
      const delta = e.clientX - sidebarDragRef.current.startX;
      setSidebarWidth(sidebarDragRef.current.startWidth + delta);
    };
    const onUp = () => {
      if (!sidebarDragRef.current) return;
      sidebarDragRef.current = null;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [setSidebarWidth]);
  // Subscribe to motion sim slider changes so that manual slider
  // adjustments also drive the smooth-swing crossfade.
  useEffect(() => {
    let prevSwing = useBladeStore.getState().motionSim.swing;
    const unsub = useBladeStore.subscribe((state) => {
      const swing = state.motionSim.swing;
      if (swing !== prevSwing) {
        prevSwing = swing;
        // motionSim.swing is 0-100; normalise to 0-1
        audio.updateSwing(swing / 100);
      }
    });
    return unsub;
  }, [audio]);

  if (level === 'simple') return <><SimpleEditor audio={audio} />{HINTS}</>;

  // ─── Desktop Layout ───
  // WorkbenchLayout owns the desktop BladeEngine — one simulation, one rAF
  // tick — together with its keyboard shortcuts and timeline playback.
  if (!isMobile && !isTablet) {
    return <><WorkbenchLayout />{HINTS}</>;
  }

  // ─── Mobile / Tablet ───
  return (
    <>
      <CompactShell
        isMobile={isMobile}
        audio={audio}
        showA11yPanel={showA11yPanel}
        setShowA11yPanel={setShowA11yPanel}
      />
      {HINTS}
    </>
  );
}
