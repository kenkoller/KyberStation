'use client';

// ─── MainContent — left-rail overhaul (v0.14.0) ──────────────────────────────
//
// Routes uiStore.activeSection to the matching panel component. Replaces
// the multi-column TabContent panel area when `useNewLayout` is on.
//
// Each section renders one panel full-width; sections are not stacked.
// Selection happens in the Sidebar; this component just renders.

import { useUIStore, type SectionId } from '@/stores/uiStore';
import { PhaseBar } from '@/components/editor/composition/PhaseBar';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import { DesignSourceBar } from '@/components/editor/live-code/DesignSourceBar';
import {
  AudioAB,
  AudioPanel,
  BladeStyleAB,
  ColorAB,
  ColorPanel,
  CombatEffectsAB,
  CrystalPanel,
  EffectPanel,
  GestureControlPanel,
  HardwarePanel,
  IgnitionRetractionAB,
  IgnitionRetractionPanel,
  LayersPanel,
  LiveCodePage,
  MotionSimPanel,
  MySaberAB,
  MySaberPanel,
  PhasesPanel,
  OutputAB,
  OutputPanel,
  RoutingAB,
  ReactionsPanel,
  RoutingPanel,
  StylePanel,
  XenoCombatSection,
  XenoEffectPicker,
  XenoIgnitionPicker,
  XenoMotionPanel,
  XenoOutputSection,
  XenoSettingsPanel,
} from '@/components/layout/lazySections';

interface MainContentProps {
  className?: string;
  style?: React.CSSProperties;
  /**
   * Engine effect handlers, sourced from WorkbenchLayout's
   * `useBladeEngine()` instance. Threaded as props rather than
   * re-acquired here because `useBladeEngine` instantiates a fresh
   * BladeEngine per call (its useRef initializer); calling it again
   * would spawn a second engine + RAF tick.
   *
   * Optional so MainContent stays usable in tests / off-flag paths
   * where no engine is mounted; consumers (currently CombatEffectsAB)
   * gate their trigger UI on the handlers being present.
   */
  triggerEffect?: (type: string) => void;
  releaseEffect?: (type: string) => void;
}

const SECTION_LABELS: Record<SectionId, string> = {
  'my-saber':            'Saber Profiles',
  'hardware':            'Hardware',
  'blade-style':         'Blade Style',
  'color':               'Color',
  'ignition-retraction': 'Ignition & Retraction',
  'combat-effects':      'Combat Effects',
  'layer-compositor':    'Layers',
  'phases':              'Phases',
  'reactions':           'Reactions',
  'template-tree':       'Live code',
  'routing':             'Routing',
  'motion-simulation':   'Motion Simulation',
  'gesture-controls':    'Gesture Controls',
  'audio':               'Audio',
  'output':              'Output',
  'my-crystal':          'My Crystal',
};

function renderLegacySection(
  activeSection: SectionId,
  isXenopixel: boolean,
  effects: Pick<MainContentProps, 'triggerEffect' | 'releaseEffect'>,
): React.ReactNode {
  // Xenopixel board swaps — simpler panels for the fixed-firmware board
  if (isXenopixel) {
    switch (activeSection) {
      case 'blade-style':         return <XenoEffectPicker />;
      case 'ignition-retraction': return <XenoIgnitionPicker />;
      case 'combat-effects':      return <XenoCombatSection />;
      case 'gesture-controls':    return <XenoMotionPanel />;
      case 'hardware':            return <XenoSettingsPanel />;
      case 'output':              return <XenoOutputSection />;
      // Sections hidden via Sidebar.proffieOnly won't route here,
      // but fall through to the default Proffie panels for any
      // shared sections (color, audio, etc.)
    }
  }

  switch (activeSection) {
    case 'my-saber':            return <MySaberPanel />;
    case 'hardware':            return <HardwarePanel />;
    case 'blade-style':         return <StylePanel />;
    case 'color':               return <ColorPanel />;
    case 'ignition-retraction': return <IgnitionRetractionPanel />;
    case 'combat-effects':      return <EffectPanel {...effects} />;
    case 'layer-compositor':    return <LayersPanel />;
    case 'phases':              return <PhasesPanel {...effects} />;
    case 'reactions':           return <ReactionsPanel {...effects} />;
    case 'template-tree':       return <LiveCodePage />;
    case 'routing':             return <RoutingPanel />;
    case 'motion-simulation':   return <MotionSimPanel />;
    case 'gesture-controls':    return <GestureControlPanel />;
    case 'audio':               return <AudioPanel />;
    case 'output':              return <OutputPanel />;
    case 'my-crystal':          return <CrystalPanel />;
  }
}

export function MainContent({
  className,
  style,
  triggerEffect,
  releaseEffect,
}: MainContentProps) {
  const activeSection = useUIStore((s) => s.activeSection);
  const useABLayout = useUIStore((s) => s.useABLayout);
  const { boardId } = useBoardProfile();
  const isXenopixel = boardId === 'xenopixel';
  const label = SECTION_LABELS[activeSection];

  // Sidebar A/B v2 — sections that consume the MainContentABLayout
  // wrapper render their own section-internal chrome (Column A list /
  // Column B header), so the outer panel-header is suppressed when A/B
  // is active for the section. Phase 2 added `blade-style`; Phase 3
  // adds `color` + `ignition-retraction`. Other sections still render
  // the legacy single-panel shell with the SECTION_LABELS header above
  // the body.
  //
  // When the active board is Xenopixel, most A/B sections fall through
  // to the legacy path which renders the simpler Xenopixel panels.
  // Only shared sections (color, my-saber, audio, output) keep the A/B
  // layout on Xenopixel.
  let abContent: React.ReactNode = null;
  if (useABLayout) {
    if (activeSection === 'blade-style' && !isXenopixel) {
      abContent = <BladeStyleAB />;
    } else if (activeSection === 'color') {
      abContent = <ColorAB />;
    } else if (activeSection === 'ignition-retraction' && !isXenopixel) {
      // The ignition-retraction wrapper owns its own MainContentABLayout
      // mount because it threads transient tab state into both columns.
      abContent = <IgnitionRetractionAB />;
    } else if (activeSection === 'combat-effects' && !isXenopixel) {
      // Phase 4: the combat-effects wrapper threads selection state
      // into both columns AND forwards the engine effect handlers from
      // MainContent's props down into Column B's Trigger button.
      abContent = (
        <CombatEffectsAB
          triggerEffect={triggerEffect}
          releaseEffect={releaseEffect}
        />
      );
    } else if (activeSection === 'my-saber') {
      // my-saber owns its own MainContentABLayout mount inside MySaberAB
      // — Column A is the saved-profile list, Column B is the existing
      // SaberProfileManager character sheet. State flows entirely
      // through saberProfileStore (profiles + activeProfileId).
      abContent = <MySaberAB />;
    } else if (activeSection === 'audio') {
      // The audio wrapper owns its own MainContentABLayout mount; it
      // pulls Column A/B state straight from audioFontStore so no prop
      // threading is needed.
      abContent = <AudioAB />;
    } else if (activeSection === 'routing') {
      // Phase 4e: routing's wrapper owns the local selectedBindingId
      // state — Column A is the binding list + creation surfaces
      // (ModulatorPlateBar + RecipePicker + "+ New Binding"), Column B
      // is the deep editor or AddBindingForm fallback. Re-targeting
      // (source + target dropdowns in B) is a real UX win unlocked by
      // the migration. Board-gating happens at the Sidebar level.
      abContent = <RoutingAB />;
    } else if (activeSection === 'output') {
      // Phase 4f: output is a multi-step pipeline (Generate Code →
      // Configuration Summary → Preview OLED → Export to SD Card →
      // Flash to Board) per spec §4.9. Column A is a vertical stepper
      // with status glyphs; Column B mounts the active step's body
      // (CodeOutput / ConfigSummary / OLEDPreview / CardWriter /
      // FlashPanel). The wrapper owns the activeStep cursor.
      abContent = <OutputAB />;
    }
  }

  const phaseBar = isXenopixel ? null : <PhaseBar />;

  if (abContent) {
    return (
      <main
        className={[
          'flex-1 min-w-0 min-h-0 flex flex-col bg-bg-deep overflow-hidden',
          className ?? '',
        ].join(' ')}
        role="main"
        aria-label={label}
        style={style}
      >
        <DesignSourceBar section={activeSection} />
        {phaseBar}
        {abContent}
      </main>
    );
  }

  return (
    <main
      className={[
        'flex-1 min-w-0 min-h-0 flex flex-col bg-bg-deep overflow-hidden',
        className ?? '',
      ].join(' ')}
      role="main"
      aria-label={label}
      style={style}
    >
      <header className="px-4 py-2 border-b border-border-subtle bg-bg-deep/50 shrink-0">
        <h2 className="font-mono uppercase text-ui-xs tracking-[0.12em] text-text-secondary">
          {label}
        </h2>
      </header>
      <DesignSourceBar section={activeSection} />
      {phaseBar}
      <div className="flex-1 min-h-0 overflow-y-auto p-3">
        {renderLegacySection(activeSection, isXenopixel, { triggerEffect, releaseEffect })}
      </div>
    </main>
  );
}
