'use client';

// ─── The advanced editor's sections, each downloaded when it is first opened ──
//
// MainContent shows one section at a time. The two that need three.js or are
// rarely used wait for a click; the rest are fetched in quiet moments by
// `preloadSections`, so moving between sections doesn't show a loading state.

import { lazyPart } from '@/components/shared/lazyPart';
import { MainContentABLayout } from '@/components/layout/MainContentABLayout';

const name = 'this section';

export const BladeStyleAB = lazyPart(
  async () => {
    const { BladeStyleColumnA, BladeStyleColumnB } = await import('@/components/editor/blade-style');
    return function BladeStyleSection() {
      return (
        <MainContentABLayout
          columnA={<BladeStyleColumnA />}
          columnB={<BladeStyleColumnB />}
          resizeLabel="Style list width"
          listName="Styles"
          settingsName="Settings of this style"
          browse
        />
      );
    };
  },
  { name },
);
export const ColorAB = lazyPart(
  async () => {
    const { ColorColumnA, ColorColumnB } = await import('@/components/editor/color');
    return function ColorSection() {
      return (
        <MainContentABLayout
          columnA={<ColorColumnA />}
          columnB={<ColorColumnB />}
          resizeLabel="Color preset list width"
          listName="Ready-made colors"
          settingsName="Mix your own color"
        />
      );
    };
  },
  { name },
);
export const IgnitionRetractionAB = lazyPart(
  () => import('@/components/editor/ignition-retraction').then((m) => m.IgnitionRetractionAB),
  { name },
);
export const CombatEffectsAB = lazyPart(
  () => import('@/components/editor/combat-effects').then((m) => m.CombatEffectsAB),
  { name },
);
export const MySaberAB = lazyPart(() => import('@/components/editor/my-saber').then((m) => m.MySaberAB), { name });
export const AudioAB = lazyPart(() => import('@/components/editor/audio').then((m) => m.AudioAB), { name });
export const RoutingAB = lazyPart(() => import('@/components/editor/routing').then((m) => m.RoutingAB), { name });
export const OutputAB = lazyPart(() => import('@/components/editor/output').then((m) => m.OutputAB), { name });

export const LayersPanel = lazyPart(
  () => import('@/components/editor/composition/LayersPanel').then((m) => m.LayersPanel),
  { name },
);
export const PhasesPanel = lazyPart(
  () => import('@/components/editor/composition/PhasesPanel').then((m) => m.PhasesPanel),
  { name },
);
export const ReactionsPanel = lazyPart(
  () => import('@/components/editor/composition/ReactionsPanel').then((m) => m.ReactionsPanel),
  { name },
);
export const LiveCodePage = lazyPart(
  () => import('@/components/editor/live-code/LiveCodePage').then((m) => m.LiveCodePage),
  { name },
);
export const MotionSimPanel = lazyPart(
  () => import('@/components/editor/MotionSimPanel').then((m) => m.MotionSimPanel),
  { name },
);
export const GestureControlPanel = lazyPart(
  () => import('@/components/editor/GestureControlPanel').then((m) => m.GestureControlPanel),
  { name },
);
export const HardwarePanel = lazyPart(
  () => import('@/components/editor/HardwarePanel').then((m) => m.HardwarePanel),
  { name },
);
export const HiltPage = lazyPart(() => import('@/components/editor/hilt/HiltPage').then((m) => m.HiltPage), { name });
/** Draws the crystal in 3D, so it brings three.js. */
export const CrystalPanel = lazyPart(() => import('@/components/editor/CrystalPanel').then((m) => m.CrystalPanel), {
  name,
});

// Shown when the two-column layout is off.
export const MySaberPanel = lazyPart(() => import('@/components/editor/MySaberPanel').then((m) => m.MySaberPanel), {
  name,
});
export const StylePanel = lazyPart(() => import('@/components/editor/StylePanel').then((m) => m.StylePanel), { name });
export const ColorPanel = lazyPart(() => import('@/components/editor/ColorPanel').then((m) => m.ColorPanel), { name });
export const IgnitionRetractionPanel = lazyPart(
  () => import('@/components/editor/IgnitionRetractionPanel').then((m) => m.IgnitionRetractionPanel),
  { name },
);
export const EffectPanel = lazyPart(() => import('@/components/editor/EffectPanel').then((m) => m.EffectPanel), {
  name,
});
export const FineTuningPage = lazyPart(() => import('@/components/editor/tuning/FineTuningPage').then((m) => m.FineTuningPage), { name });
export const RoutingPanel = lazyPart(() => import('@/components/editor/routing').then((m) => m.RoutingPanel), { name });
export const OutputPanel = lazyPart(() => import('@/components/editor/OutputPanel').then((m) => m.OutputPanel), {
  name,
});

// Shown for a Xenopixel board.
const xenopixel = () => import('@/components/editor/xenopixel/connected');
export const XenoEffectPicker = lazyPart(() => xenopixel().then((m) => m.XenoEffectPickerConnected), { name });
export const XenoIgnitionPicker = lazyPart(() => xenopixel().then((m) => m.XenoIgnitionPickerConnected), { name });
export const XenoMotionPanel = lazyPart(() => xenopixel().then((m) => m.XenoMotionPanelConnected), { name });
export const XenoSettingsPanel = lazyPart(() => xenopixel().then((m) => m.XenoSettingsPanelConnected), { name });
export const XenoCombatSection = lazyPart(
  async () => {
    const { XenoBlasterPickerConnected, XenoForcePickerConnected } = await xenopixel();
    return function XenoCombat() {
      return (
        <div className="space-y-6">
          <XenoBlasterPickerConnected />
          <XenoForcePickerConnected />
        </div>
      );
    };
  },
  { name },
);
export const XenoOutputSection = lazyPart(
  async () => {
    const [output, { XenoImportPanelConnected }, { XenoConfigPreview }] = await Promise.all([
      import('@/components/editor/OutputPanel'),
      xenopixel(),
      import('@/components/editor/xenopixel/XenoConfigPreview'),
    ]);
    return function XenoOutput() {
      return (
        <div className="space-y-6">
          <output.OutputPanel />
          <XenoConfigPreview />
          <XenoImportPanelConnected />
        </div>
      );
    };
  },
  { name },
);

/** Everything a click in the sidebar can open, except what needs three.js. */
export function preloadSections(): void {
  for (const section of [
    MySaberAB,
    BladeStyleAB,
    ColorAB,
    IgnitionRetractionAB,
    CombatEffectsAB,
    HardwarePanel,
    HiltPage,
    LayersPanel,
    PhasesPanel,
    ReactionsPanel,
    LiveCodePage,
    RoutingAB,
    MotionSimPanel,
    GestureControlPanel,
    AudioAB,
    OutputAB,
  ]) {
    section.preload();
  }
}
