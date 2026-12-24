'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import ToastContainer from '@/components/layout/ToastContainer';
import { useOpened } from '@/components/shared/lazyPart';
import { ChassisPicker } from '@/components/shared/lazyParts';
import { EngineOnlyWarningModal } from '@/components/layout/EngineOnlyWarningModal';
import { SoundFontWarningModal } from '@/components/layout/SoundFontWarningModal';
import { useSharedConfig } from '@/hooks/useSharedConfig';
import { ALL_PRESETS } from '@kyberstation/presets';
import type { BladeConfig } from '@kyberstation/engine';
import { onThisSaber } from '@/lib/onThisSaber';
import { keepForUndo } from '@/lib/sentBlade';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore, type ActiveTab } from '@/stores/uiStore';
import { useUserPresetStore } from '@/stores/userPresetStore';
import { useImportBatchHydration } from '@/hooks/useImportBatchHydration';
import { useDesignAutosave } from '@/hooks/useDesignAutosave';
import { useChassisPickerStore } from '@/stores/chassisPickerStore';
import { useEditorLevelStore } from '@/stores/editorLevelStore';

// Valid tab identifiers accepted by the `?tab=` URL param. Kept in sync with
// `ActiveTab` in `uiStore.ts`; a runtime guard is used so unknown values are
// ignored instead of corrupting the store.
const VALID_TABS: readonly ActiveTab[] = [
  'gallery',
  'design',
  'audio',
  'output',
] as const;

// OV6 (2026-04-21): Dynamics was absorbed into Design. Any legacy
// `?tab=dynamics` deep-link should land on Design so old bookmarks /
// marketing links keep working.
const TAB_ALIASES: Readonly<Record<string, ActiveTab>> = {
  dynamics: 'design',
};

function isValidTab(v: string): v is ActiveTab {
  return (VALID_TABS as readonly string[]).includes(v);
}

function resolveTab(v: string): ActiveTab | null {
  if (isValidTab(v)) return v;
  return TAB_ALIASES[v] ?? null;
}

/**
 * Drops one parameter from the address without a navigation. In a production
 * build `router.replace` remounts this page.
 */
function stripParam(name: string) {
  const live = new URLSearchParams(window.location.search);
  live.delete(name);
  const query = live.toString();
  window.history.replaceState(null, '', window.location.pathname + (query ? `?${query}` : '') + window.location.hash);
}

/** Loads what the address asks for, then opens the editor. */
function EditorPageContent() {
  const { shareError, settled } = useSharedConfig();
  const chassisOpened = useOpened(useChassisPickerStore((s) => s.isOpen));
  const searchParams = useSearchParams();
  const router = useRouter();

  // Sprint 5E persistence follow-up: hydrate userPresetStore from
  // IndexedDB on mount, then restore the imported-config banner state
  // if a recentImportBatch was persisted from a prior session.
  const hydrateUserPresets = useUserPresetStore((s) => s.hydrate);
  useEffect(() => {
    void hydrateUserPresets();
  }, [hydrateUserPresets]);
  useImportBatchHydration();

  // ── Preset query-param handoff (e.g. from /m "Edit →" link) ───────────────
  // If the URL carries ?preset=<id>, look it up in ALL_PRESETS and load it
  // into the store. Then strip the param so refreshing doesn't keep
  // overriding whatever the user subsequently edits. Runs once on mount.
  useEffect(() => {
    const presetId = searchParams.get('preset');
    if (!presetId) return;
    const preset = ALL_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      keepForUndo();
      useBladeStore.getState().loadPreset(onThisSaber(preset.config as BladeConfig));
    }
    // Strip the param regardless — stale ids shouldn't poison future loads.
    stripParam('preset');
  }, [searchParams]);

  // After the share-link and preset effects, so either of those wins.
  useDesignAutosave();

  // ── Tab query-param handoff (e.g. from landing-page "BROWSE GALLERY" CTA)
  // If the URL carries ?tab=<name> and <name> maps to a valid ActiveTab,
  // switch the editor to that tab on mount. Unknown / absent values are
  // ignored (no crash, keeps default). The param is stripped so a refresh
  // doesn't override tab changes the user subsequently makes.
  //
  // Coexists with `?s=<glyph>` / `?config=<base64>` (handled by
  // useSharedConfig) and `?preset=<id>` above — we only touch the `tab`
  // key, preserving everything else through the stripping step.
  useEffect(() => {
    const rawTab = searchParams.get('tab');
    if (!rawTab) return;
    const normalized = rawTab.toLowerCase();
    // W7 (2026-04-22): `?tab=gallery` used to flip the editor's inner
    // tab bar. Gallery is now a top-level route (/gallery), so legacy
    // deep-links redirect there instead of nudging the editor into a
    // tab that no longer exists.
    if (normalized === 'gallery') {
      router.replace('/gallery', { scroll: false });
      return;
    }
    const resolved = resolveTab(normalized);
    if (resolved) {
      useUIStore.getState().setActiveTab(resolved);
      // These sections are in the advanced editor only.
      useEditorLevelStore.getState().setLevel('advanced', { remember: false });
    }
    // Strip the param whether valid or not, so a refresh doesn't re-fire it.
    stripParam('tab');
  }, [searchParams, router]);

  // One render later, so the effects above have put the right design in the
  // store before the editor starts its blade. A share link takes longer: its
  // decoder is downloaded only when there is one.
  const [ready, setReady] = useState(false);
  const [errorRead, setErrorRead] = useState(false);
  useEffect(() => setReady(true), []);
  if (!ready || !settled) return null;

  return (
    <>
      {shareError && !errorRead && (
        <div
          role="alert"
          className="fixed left-1/2 top-20 z-50 flex w-max max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-3 rounded-panel border bg-bg-secondary px-4 py-3 text-ui-sm text-text-primary shadow-lg phone:top-28"
          style={{ borderColor: 'rgb(var(--status-error) / 0.6)' }}
        >
          <p className="max-w-[60ch]">{shareError}</p>
          <button
            type="button"
            onClick={() => setErrorRead(true)}
            className="min-h-[32px] shrink-0 rounded-interactive border border-border-light px-3 hover:bg-bg-surface"
          >
            Close
          </button>
        </div>
      )}
      <AppShell />
      <ToastContainer />
      {/* Opened by the status bar and by exports that need an answer first. */}
      {chassisOpened && <ChassisPicker />}
      <EngineOnlyWarningModal />
      <SoundFontWarningModal />
    </>
  );
}

export default function EditorPage() {
  return (
    <Suspense fallback={null}>
      <EditorPageContent />
    </Suspense>
  );
}
