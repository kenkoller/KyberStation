'use client';

// Dialogs and views that are downloaded when someone opens them.

import { createElement, useEffect, useState, type ComponentType } from 'react';
import { useChassisPickerStore } from '@/stores/chassisPickerStore';
import { lazyPart } from './lazyPart';

/**
 * For dialogs that show nothing in their first render. They set up focus and
 * Escape when `isOpen` turns true, so it has to do that after they mount.
 */
function openAfterMount<P extends { isOpen: boolean }>(Dialog: ComponentType<P>): ComponentType<P> {
  return function OpenAfterMount(props: P) {
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);
    return createElement(Dialog, { ...props, isOpen: mounted && props.isOpen });
  };
}

export const SaberWizard = lazyPart(
  () => import('@/components/onboarding/SaberWizard').then((m) => m.SaberWizard),
  { name: 'the wizard', as: 'dialog', onClose: (p) => p.onClose() },
);

export const SettingsModal = lazyPart(
  () => import('@/components/layout/SettingsModal').then((m) => m.SettingsModal),
  { name: 'the settings', as: 'dialog', onClose: (p) => p.onClose() },
);

export const ThemeDialog = lazyPart(
  () => import('./ThemeDialog').then((m) => m.ThemeDialog),
  { name: 'the themes', as: 'dialog', onClose: (p) => p.onClose() },
);

export const SoundFontDialog = lazyPart(
  () => import('./SoundFontDialog').then((m) => m.SoundFontDialog),
  { name: 'the sound fonts', as: 'dialog', onClose: (p) => p.onClose() },
);

export const ShareDialog = lazyPart(
  () => import('./ShareDialog').then((m) => m.ShareDialog),
  { name: 'the share options', as: 'dialog', onClose: (p) => p.onClose() },
);

export const CardWriterModal = lazyPart(
  () => import('@/components/editor/CardWriterModal').then((m) => openAfterMount(m.CardWriterModal)),
  { name: 'the export steps', as: 'dialog', onClose: (p) => p.onClose() },
);

export const FlashPanelModal = lazyPart(
  () => import('@/components/editor/FlashPanelModal').then((m) => openAfterMount(m.FlashPanelModal)),
  { name: 'the flash tool', as: 'dialog', onClose: (p) => p.onClose() },
);

export const ChassisPicker = lazyPart(
  () => import('@/components/layout/ChassisPicker').then((m) => m.ChassisPicker),
  { name: 'the saber list', as: 'dialog', onClose: () => useChassisPickerStore.getState().close() },
);

export const SaberPanel = lazyPart(() => import('@/components/simple/SaberPanel').then((m) => m.SaberPanel), {
  name: 'your saber options',
});

/** Brings three.js, the largest thing in the app. */
export const BladeScene3D = lazyPart(
  () => import('@/components/editor/blade3d').then((m) => m.BladeScene3D),
  { name: 'the 3D view' },
);

/** A hilt to turn round, on the Hilt page. Brings three.js as well. */
export const HiltTurntable = lazyPart(
  () => import('@/components/editor/hilt/HiltTurntable').then((m) => m.HiltTurntable),
  { name: 'the hilt in 3D' },
);

export const EffectComparisonPanel = lazyPart(
  () => import('@/components/editor/EffectComparisonPanel').then((m) => m.EffectComparisonPanel),
  { name: 'the effect comparison' },
);
