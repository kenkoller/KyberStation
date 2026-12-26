'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useBladeControls } from '@/hooks/useBladeControls';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useTimelinePlayback } from '@/hooks/useTimelinePlayback';
import { useWizardLink } from '@/hooks/useWizardLink';
import type { useAudioEngine } from '@/hooks/useAudioEngine';
import { useSoundSwitch, type SoundSwitch } from '@/hooks/useSoundSwitch';
import { whenIdle } from '@/lib/whenIdle';
import { useBladeStore } from '@/stores/bladeStore';
import { PreviewErrorNotice } from '@/components/editor/PreviewErrorNotice';
import { BladeCanvas } from '@/components/editor/BladeCanvas';
import { EffectTriggerBar } from '@/components/editor/EffectTriggerBar';
import { PlayAllButton } from '@/components/shared/PlayAllButton';
import { StageNotice } from '@/components/shared/StageNotice';
import { PauseButton } from '@/components/layout/PauseButton';
import { AccessibilityPanel } from '@/components/editor/AccessibilityPanel';
import { SaberProfileSwitcher } from '@/components/editor/SaberProfileSwitcher';
import { HiltMode } from '@/components/hilt/HiltMode';
import { FullscreenPreview, FullscreenButton } from '@/components/editor/FullscreenPreview';
import { StatusBar } from '@/components/layout/StatusBar';
import { PixelStripPanel } from '@/components/editor/PixelStripPanel';
// Left-rail overhaul (v0.14.0 PR 5c): tablet migrated off TabColumnContent
// to Sidebar + MainContent. Mobile shell migrated to the same shell
// (PR feat/mobile-overhaul-v1, 2026-04-30) — see MobileShell.tsx.
import { Sidebar } from '@/components/layout/Sidebar';
import { MainContent } from '@/components/layout/MainContent';
import { preloadSections } from '@/components/layout/lazySections';
import { MobileShell } from '@/components/layout/MobileShell';
import { SettingsIcon } from '@/components/shared/SettingsIcon';
import { ThemeButton } from '@/components/shared/ThemeButton';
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
  sound: SoundSwitch;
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
  sound,
}: TabletShellProps) {
  return (
    <div className="h-[100dvh] flex flex-col bg-bg-primary text-text-primary font-sans overflow-hidden">

      {/* ── Tablet Header ───────────────────────────────────────────────── */}
      <header className="flex items-center justify-between px-3 py-2 border-b border-border-subtle bg-bg-secondary shrink-0">
        <h1 className="sr-only [@media(min-width:830px)]:not-sr-only font-cinematic text-ui-sm font-bold tracking-[0.15em] select-none">
          <span className="text-white">KYBER</span>
          <span className="text-accent">STATION</span>
        </h1>

        <div className="flex items-center gap-2 ml-auto whitespace-nowrap">
          <SaberProfileSwitcher />
          <button
            onClick={sound.press}
            className={`touch-target px-2 py-1 rounded text-ui-sm font-medium border transition-colors ${
              sound.on
                ? 'border-accent-border text-accent bg-accent-dim'
                : 'border-border-subtle text-text-muted hover:text-text-secondary'
            }`}
            title={sound.title}
          >
            {sound.label}
          </button>
          <ThemeButton className="touch-target px-2 py-1 rounded text-ui-sm font-medium border border-border-subtle text-text-muted hover:text-text-secondary transition-colors" />
          {/* Accessibility settings */}
          <button
            onClick={() => setShowA11yPanel(true)}
            className="touch-target w-7 h-7 flex items-center justify-center rounded-full border border-border-subtle text-text-muted hover:text-accent hover:border-accent-border transition-colors text-ui-sm"
            aria-label="Easier to see and read"
            title="Easier to see and read"
            data-help="seeing"
          >
            <SettingsIcon />
          </button>
          {/* Fullscreen — accessible in tablet header */}
          <FullscreenButton className="touch-target w-8 h-8" />
          {/* Global pause */}
          <PauseButton />
          {/* Ignite / Retract */}
          <button
            onClick={toggleWithAudio}
            data-help="ignite"
            className={`px-5 py-2 rounded-md text-ui-xs font-bold transition-all border ${
              isOn
                ? 'bg-red-900/30 border-red-700/50 text-red-400 hover:bg-red-900/50 ignite-btn-on'
                : 'bg-accent-dim border-accent-border text-accent hover:bg-accent/20 ignite-btn-off'
            }`}
          >
            {isOn ? 'Retract' : 'Ignite'}
          </button>
        </div>
      </header>
      <CompactDesignBar toSaber />

      {/* ── Main Content ────────────────────────────────────────────────── */}
      <div id="main-content" className="flex-1 min-h-0 flex flex-col overflow-hidden">

        {/* ── Blade Canvas — horizontal, full width ───────────────────── */}
        <div
          className="shrink-0 h-[260px] border-b border-border-subtle"
          role="region"
          aria-label="Blade preview"
          data-help="blade"
        >
          <div className="relative h-full p-1 flex flex-col">
            <PreviewErrorNotice />
            <BladeCanvas engineRef={engineRef} />
            <StageNotice />
          </div>
        </div>

        {/* ── The LEDs, one by one ───────────────────────────────────── */}
        <div className="shrink-0 h-8 border-b border-border-subtle bg-bg-primary">
          <PixelStripPanel engineRef={engineRef} />
        </div>

        {/* ── Effect Trigger Bar ──────────────────────────────────────── */}
        <div className="px-3 py-1 shrink-0 flex items-center gap-2 border-b border-border-subtle">
          <PlayAllButton
            engineRef={engineRef}
            toggle={toggleWithAudio}
            trigger={triggerEffectWithAudio}
            release={releaseEffect}
            className="touch-target shrink-0 rounded border border-border-light bg-bg-surface px-3 text-ui-sm font-medium text-text-primary data-[on=true]:border-accent-border data-[on=true]:text-accent"
          />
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
  const sound = useSoundSwitch();
  const isOn = useBladeStore((s) => s.isOn);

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
      <HiltMode engineRef={engineRef} toggle={toggleWithAudio} trigger={triggerEffectWithAudio} release={releaseEffect} audio={{ muted: !sound.on, toggleMute: sound.press }} />
      {sound.dialog}
      {isMobile ? (
        <MobileShell
          showA11yPanel={showA11yPanel}
          setShowA11yPanel={setShowA11yPanel}
          engineRef={engineRef}
          isOn={isOn}
          toggleWithAudio={toggleWithAudio}
          triggerEffectWithAudio={triggerEffectWithAudio}
          releaseEffect={releaseEffect}
          sound={sound}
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
          sound={sound}
        />
      )}
      {wizardOpened && <SaberWizard open={showWizard} onClose={() => setShowWizard(false)} />}
    </>
  );
}
