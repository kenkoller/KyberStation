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
import { SaberProfileSwitcher } from '@/components/editor/SaberProfileSwitcher';
import { HiltMode } from '@/components/hilt/HiltMode';
import { FullscreenPreview } from '@/components/editor/FullscreenPreview';
import { DesignTitle, StatusBar } from '@/components/layout/StatusBar';
import { PixelStripPanel } from '@/components/editor/PixelStripPanel';
// Left-rail overhaul (v0.14.0 PR 5c): tablet migrated off TabColumnContent
// to Sidebar + MainContent. Mobile shell migrated to the same shell
// (PR feat/mobile-overhaul-v1, 2026-04-30) — see MobileShell.tsx.
import { Sidebar } from '@/components/layout/Sidebar';
import { MainContent } from '@/components/layout/MainContent';
import { preloadSections } from '@/components/layout/lazySections';
import { MobileShell } from '@/components/layout/MobileShell';
import { SavePresetButton } from '@/components/editor/SavePresetButton';
import { DesignStrip } from '@/components/editor/quick/DesignStrip';
import { headerButtonClasses } from '@/components/layout/HeaderButton';
import { MoreMenu } from '@/components/layout/MoreMenu';
import { PutOnSaberButton } from '@/components/layout/PutOnSaberButton';
import { TurnOnButton } from '@/components/layout/TurnOnButton';
import { UndoRedoButtons } from '@/components/layout/UndoRedoButtons';
import { EditorLevelSwitch } from '@/components/shared/EditorLevelSwitch';
import { HelpSwitch } from '@/components/shared/HelpSwitch';
import { SaberWizard, SettingsModal } from '@/components/shared/lazyParts';
import { useOpened } from '@/components/shared/lazyPart';

// ─── Tablet Shell ────────────────────────────────────────────────────────────
// Extracted into its own component so swipe-gesture refs live here rather than
// inside AppShell, which would force conditional hook calls (rules of hooks).

interface TabletShellProps {
  onSettings: () => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  engineRef: React.RefObject<any>;
  isOn: boolean;
  toggleWithAudio: () => void;
  triggerEffectWithAudio: (type: string) => void;
  releaseEffect: (type: string) => void;
  sound: SoundSwitch;
  onSetUp: () => void;
}

function TabletShell({
  onSettings,
  engineRef,
  isOn,
  toggleWithAudio,
  triggerEffectWithAudio,
  releaseEffect,
  sound,
  onSetUp,
}: TabletShellProps) {
  return (
    <div className="h-[100dvh] flex flex-col bg-bg-primary text-text-primary font-sans overflow-hidden">

      {/* ── Tablet Header ───────────────────────────────────────────────── */}
      <header className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-border-subtle bg-bg-secondary shrink-0">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="sr-only [@media(min-width:900px)]:not-sr-only font-cinematic text-ui-sm font-bold tracking-[0.15em] select-none">
            <span className="text-white">KYBER</span>
            <span className="text-accent">STATION</span>
          </h1>
          <DesignTitle />
          <SavePresetButton />
          <UndoRedoButtons />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <HelpSwitch className={`${headerButtonClasses()} !h-10 aria-pressed:border-accent aria-pressed:text-accent`} />
          <MoreMenu
            compact={{ sound }}
            onSettings={onSettings}
            onSetUp={onSetUp}
            className={`${headerButtonClasses()} !h-10 w-10`}
          />
          <PutOnSaberButton className="h-10 px-3 text-ui-sm" />
          <EditorLevelSwitch className="h-10" />
        </div>
      </header>

      {/* ── Main Content ────────────────────────────────────────────────── */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">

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

        <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-border-subtle px-3 py-1">
          <TurnOnButton isOn={isOn} onClick={toggleWithAudio} className="min-h-11 px-4 text-ui-sm" />
          <PlayAllButton
            engineRef={engineRef}
            toggle={toggleWithAudio}
            trigger={triggerEffectWithAudio}
            release={releaseEffect}
            className="touch-target shrink-0 rounded border border-border-light bg-bg-surface px-3 text-ui-sm font-medium text-text-primary data-[on=true]:border-accent-border data-[on=true]:text-accent"
          />
          <EffectTriggerBar onTrigger={triggerEffectWithAudio} />
        </div>
        <DesignStrip />

        {/* ── Panel Area — Sidebar + MainContent ─────────────────────── */}
        <div
          className="flex-1 min-h-0 flex bg-bg-secondary/50"
          role="region"
          aria-label="Section navigation and content"
        >
          <Sidebar withRow style={{ width: 200 }} />
          <div id="main-content" tabIndex={-1} className="flex min-w-0 flex-1 outline-none">
            <MainContent triggerEffect={triggerEffectWithAudio} releaseEffect={releaseEffect} />
          </div>
        </div>
      </div>

      {/* ── Status Bar ─────────────────────────────────────────────────── */}
      <div className="flex shrink-0 items-center border-t border-border-subtle bg-bg-secondary pl-2">
        <SaberProfileSwitcher />
        <div className="min-w-0 flex-1"><StatusBar named={false} /></div>
      </div>

      {/* Accessibility Settings Modal */}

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
}

export function CompactShell({ isMobile, audio }: CompactShellProps) {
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
  const [showSettings, setShowSettings] = useState(false);
  const settingsOpened = useOpened(showSettings);
  // Later clicks in the sidebar then open their section at once.
  useEffect(() => whenIdle(preloadSections), []);

  return (
    <>
      <HiltMode engineRef={engineRef} toggle={toggleWithAudio} trigger={triggerEffectWithAudio} release={releaseEffect} audio={{ muted: !sound.on, toggleMute: sound.press }} />
      {sound.dialog}
      {settingsOpened && <SettingsModal isOpen={showSettings} onClose={() => setShowSettings(false)} />}
      {isMobile ? (
        <MobileShell
          onSettings={() => setShowSettings(true)}
          engineRef={engineRef}
          toggleWithAudio={toggleWithAudio}
          triggerEffectWithAudio={triggerEffectWithAudio}
          releaseEffect={releaseEffect}
          sound={sound}
          onSetUp={() => setShowWizard(true)}
        />
      ) : (
        // 600-1023px
        <TabletShell
          onSettings={() => setShowSettings(true)}
          engineRef={engineRef}
          isOn={isOn}
          toggleWithAudio={toggleWithAudio}
          triggerEffectWithAudio={triggerEffectWithAudio}
          releaseEffect={releaseEffect}
          sound={sound}
          onSetUp={() => setShowWizard(true)}
        />
      )}
      {wizardOpened && <SaberWizard open={showWizard} onClose={() => setShowWizard(false)} />}
    </>
  );
}
