'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useBladeControls } from '@/hooks/useBladeControls';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useTimelinePlayback } from '@/hooks/useTimelinePlayback';
import { useWizardLink } from '@/hooks/useWizardLink';
import type { useAudioEngine } from '@/hooks/useAudioEngine';
import { whenIdle } from '@/lib/whenIdle';
import { useUIStore } from '@/stores/uiStore';
import type { RenderMode } from '@/stores/uiStore';
import { useBladeStore } from '@/stores/bladeStore';
import { PreviewErrorNotice } from '@/components/editor/PreviewErrorNotice';
import { BladeCanvas } from '@/components/editor/BladeCanvas';
import { EffectTriggerBar } from '@/components/editor/EffectTriggerBar';
import { PauseButton } from '@/components/layout/PauseButton';
import { AccessibilityPanel } from '@/components/editor/AccessibilityPanel';
import { SaberProfileSwitcher } from '@/components/editor/SaberProfileSwitcher';
import { HiltMode } from '@/components/hilt/HiltMode';
import { FullscreenPreview, FullscreenButton } from '@/components/editor/FullscreenPreview';
import { StatusBar } from '@/components/layout/StatusBar';
import { VisualizationToolbar } from '@/components/editor/VisualizationToolbar';
import { VisualizationStack } from '@/components/editor/VisualizationStack';
// Left-rail overhaul (v0.14.0 PR 5c): tablet migrated off TabColumnContent
// to Sidebar + MainContent. Mobile shell migrated to the same shell
// (PR feat/mobile-overhaul-v1, 2026-04-30) — see MobileShell.tsx.
import { Sidebar } from '@/components/layout/Sidebar';
import { MainContent } from '@/components/layout/MainContent';
import { preloadSections } from '@/components/layout/lazySections';
import { MobileShell } from '@/components/layout/MobileShell';
import { CompactDesignBar } from '@/components/layout/CompactDesignBar';
import { SaberWizard } from '@/components/shared/lazyParts';
import { useOpened } from '@/components/shared/lazyPart';

// ─── Tablet Shell ────────────────────────────────────────────────────────────
// Extracted into its own component so swipe-gesture refs live here rather than
// inside AppShell, which would force conditional hook calls (rules of hooks).

interface TabletShellProps {
  showA11yPanel: boolean;
  setShowA11yPanel: (v: boolean) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  engineRef: React.RefObject<any>;
  isOn: boolean;
  toggleWithAudio: () => void;
  triggerEffectWithAudio: (type: string) => void;
  releaseEffect: (type: string) => void;
  renderMode: RenderMode;
  pixelBufRef: React.RefObject<Uint8Array | null>;
  ledCount: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  audio: any;
}

// Left-rail overhaul (v0.14.0 PR 5c): TabletShell migrated from the
// 4-tab + TabColumnContent layout to the unified Sidebar + MainContent
// pattern that desktop uses.
function TabletShell({
  showA11yPanel,
  setShowA11yPanel,
  engineRef,
  isOn,
  toggleWithAudio,
  triggerEffectWithAudio,
  releaseEffect,
  renderMode,
  pixelBufRef,
  ledCount,
  audio,
}: TabletShellProps) {
  return (
    <div className="h-[100dvh] flex flex-col bg-bg-primary text-text-primary font-sans overflow-hidden">

      {/* ── Tablet Header ───────────────────────────────────────────────── */}
      <header className="flex items-center justify-between px-3 py-2 border-b border-border-subtle bg-bg-secondary shrink-0">
        <h1 className="font-cinematic text-ui-sm font-bold tracking-[0.15em] select-none">
          <span className="text-white">KYBER</span>
          <span className="text-accent">STATION</span>
        </h1>

        <div className="flex items-center gap-2">
          <SaberProfileSwitcher />
          {/* Audio mute toggle */}
          <button
            onClick={audio.toggleMute}
            className={`touch-target px-2 py-1 rounded text-ui-sm font-medium border transition-colors ${
              audio.muted
                ? 'border-border-subtle text-text-muted hover:text-text-secondary'
                : 'border-accent-border/40 text-accent bg-accent-dim/30'
            }`}
            title={audio.muted ? 'Turn the sound on' : 'Turn the sound off'}
          >
            {audio.muted ? 'Sound off' : 'Sound on'}
          </button>
          {/* Accessibility settings */}
          <button
            onClick={() => setShowA11yPanel(true)}
            className="touch-target w-7 h-7 flex items-center justify-center rounded-full border border-border-subtle text-text-muted hover:text-accent hover:border-accent-border transition-colors text-ui-sm"
            aria-label="Easier to see and read"
            title="Easier to see and read"
          >
            {'⚙'}
          </button>
          {/* Fullscreen — accessible in tablet header */}
          <FullscreenButton className="touch-target w-8 h-8" />
          {/* Global pause */}
          <PauseButton />
          {/* Ignite / Retract */}
          <button
            onClick={toggleWithAudio}
            className={`px-5 py-2 rounded-md text-ui-xs font-bold uppercase tracking-wider transition-all border ${
              isOn
                ? 'bg-red-900/30 border-red-700/50 text-red-400 hover:bg-red-900/50 ignite-btn-on'
                : 'bg-accent-dim border-accent-border text-accent hover:bg-accent/20 ignite-btn-off'
            }`}
          >
            {isOn ? 'Retract' : 'Ignite'}
          </button>
        </div>
      </header>
      <CompactDesignBar />

      {/* ── Main Content ────────────────────────────────────────────────── */}
      <div id="main-content" className="flex-1 min-h-0 flex flex-col overflow-hidden">

        {/* ── Blade Canvas — horizontal, full width ───────────────────── */}
        <div
          className="shrink-0 h-[260px] border-b border-border-subtle"
          role="region"
          aria-label="Blade preview"
        >
          <div className="h-full p-1 flex flex-col">
            <PreviewErrorNotice />
            <BladeCanvas engineRef={engineRef} compact vertical={false} renderMode={renderMode} />
          </div>
        </div>

        {/* ── Visualization Toolbar — compact strip below blade ──────── */}
        <div className="shrink-0 px-2 py-1 border-b border-border-subtle bg-bg-secondary/60 flex items-center overflow-x-auto">
          <VisualizationToolbar orientation="horizontal" />
        </div>

        {/* ── Visualization Stack — analysis layers, capped height ───── */}
        <div
          className="shrink-0 overflow-y-auto max-h-[160px] border-b border-border-subtle bg-bg-primary"
          role="region"
          aria-label="Graphs of the blade"
        >
          <VisualizationStack
            pixelData={pixelBufRef.current}
            pixelCount={ledCount}
          />
        </div>

        {/* ── Effect Trigger Bar ──────────────────────────────────────── */}
        <div className="px-3 py-1 shrink-0 border-b border-border-subtle">
          <EffectTriggerBar onTrigger={triggerEffectWithAudio} />
        </div>

        {/* ── Panel Area — Sidebar + MainContent ─────────────────────── */}
        <div
          className="flex-1 min-h-0 flex bg-bg-secondary/50"
          role="region"
          aria-label="Section navigation and content"
        >
          <Sidebar style={{ width: 240 }} />
          <MainContent triggerEffect={triggerEffectWithAudio} releaseEffect={releaseEffect} />
        </div>
      </div>

      {/* ── Status Bar ─────────────────────────────────────────────────── */}
      <div className="shrink-0">
        <StatusBar />
      </div>

      {/* Accessibility Settings Modal */}
      {showA11yPanel && <AccessibilityPanel onClose={() => setShowA11yPanel(false)} />}

      {/* Fullscreen preview overlay */}
      <FullscreenPreview engineRef={engineRef} onTriggerEffect={triggerEffectWithAudio} />
    </div>
  );
}

// ─── Compact (mobile + tablet) shell ─────────────────────────────────────────
// Owns the BladeEngine for the touch layouts. Split out of AppShell so the
// desktop branch never constructs one: WorkbenchLayout owns the desktop
// engine, and AppShell used to call useBladeEngine() as well — on every
// desktop session that meant two engines with two rAF ticks writing
// `bladeState` over each other, plus doubled keyboard shortcuts (Space /
// L toggled twice, on different engines) and doubled timeline playback.

interface CompactShellProps {
  isMobile: boolean;
  audio: ReturnType<typeof useAudioEngine>;
  showA11yPanel: boolean;
  setShowA11yPanel: (v: boolean) => void;
}

export function CompactShell({ isMobile, audio, showA11yPanel, setShowA11yPanel }: CompactShellProps) {
  const router = useRouter();
  const {
    engineRef,
    toggle: toggleWithAudio,
    trigger: triggerEffectWithAudio,
    release: releaseEffect,
  } = useBladeControls(audio);
  const renderMode = useUIStore((s) => s.renderMode);
  const isOn = useBladeStore((s) => s.isOn);
  const ledCount = useBladeStore((s) => s.config.ledCount);

  // ── Pixel buffer for VisualizationStack (tablet layout) ──
  // Same pattern as WorkbenchLayout: capture the engine's live Uint8Array once after
  // mount. getPixels() returns the same buffer reference every call (mutated in place
  // each frame), so LayerCanvas draw calls always read the latest pixel values.
  const pixelBufRef = useRef<Uint8Array | null>(null);
  useEffect(() => {
    pixelBufRef.current = engineRef.current?.getPixels() ?? null;
  }, [engineRef]);

  const handlers = useMemo(
    () => ({
      toggle: toggleWithAudio,
      triggerEffect: triggerEffectWithAudio,
      releaseEffect,
      navigate: (route: string) => router.push(route),
    }),
    [toggleWithAudio, triggerEffectWithAudio, releaseEffect, router],
  );

  useKeyboardShortcuts(handlers);
  useTimelinePlayback(toggleWithAudio, triggerEffectWithAudio, releaseEffect);

  const [showWizard, setShowWizard] = useState(false);
  useWizardLink(() => setShowWizard(true));
  const wizardOpened = useOpened(showWizard);
  // Later clicks in the sidebar then open their section at once.
  useEffect(() => whenIdle(preloadSections), []);

  return (
    <>
      <HiltMode engineRef={engineRef} toggle={toggleWithAudio} trigger={triggerEffectWithAudio} release={releaseEffect} audio={audio} />
      {isMobile ? (
        <MobileShell
          showA11yPanel={showA11yPanel}
          setShowA11yPanel={setShowA11yPanel}
          engineRef={engineRef}
          isOn={isOn}
          toggleWithAudio={toggleWithAudio}
          triggerEffectWithAudio={triggerEffectWithAudio}
          releaseEffect={releaseEffect}
          audio={audio}
        />
      ) : (
        // 600-1023px
        <TabletShell
          showA11yPanel={showA11yPanel}
          setShowA11yPanel={setShowA11yPanel}
          engineRef={engineRef}
          isOn={isOn}
          toggleWithAudio={toggleWithAudio}
          triggerEffectWithAudio={triggerEffectWithAudio}
          releaseEffect={releaseEffect}
          renderMode={renderMode}
          pixelBufRef={pixelBufRef}
          ledCount={ledCount}
          audio={audio}
        />
      )}
      {wizardOpened && <SaberWizard open={showWizard} onClose={() => setShowWizard(false)} />}
    </>
  );
}
