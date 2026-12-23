'use client';

import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { useBladeStore } from '@/stores/bladeStore';
import { usePresetListStore } from '@/stores/presetListStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { useUIStore } from '@/stores/uiStore';
import type { ChassisConfigSource } from '@/lib/chassisConfig';
import { TapSensitivity } from './output/TapSensitivity';
import { boostConfigColors, COLOR_BOOST_LEVELS, type ColorBoostLevel } from '@/lib/ledColorBoost';
import { primaryFontFolder, resolveExportFont } from '@/lib/fontNames';
import {
  exportMultiPresetZip,
  writeZipEntriesToDirectory,
  BOARDS,
  PROFFIE_RUNTIME_INSTALL_TIME_PLACEHOLDER,
  type BoardId,
  type ExportPreset,
} from '@/lib/zipExporter';
import {
  detectBoardFromDirectory,
  listExistingPresets,
  backupFilesBeforeWrite,
  verifyFileContents,
  type DetectedBoard,
  type ExistingPreset,
} from '@/lib/cardDetector';
import {
  inspectRuntimePresetFiles,
  backupRuntimePresetFiles,
  verifyRuntimePresetFiles,
  RUNTIME_PRESETS_INI,
  RUNTIME_PRESETS_TMP,
} from '@/lib/runtimePresetIO';
import {
  listAvailableFonts,
  findMissingFontReferences,
  type FontReference,
} from '@/lib/soundFontValidation';
import { useSoundFontWarningStore } from '@/stores/soundFontWarningStore';
import {
  getDeliverability,
  getBundleDeliverability,
  getRuntimeFidelityBadge,
  customizedKnobs,
  humanizeKnob,
  type DesignKnob,
  type RuntimeFidelityBadge,
} from '@/lib/deliverability';
import {
  byId as hardwareProfileById,
  getDeliveryGuidance,
  type HardwareProfile,
} from '@kyberstation/hardware-profiles';
import { generateStyleCode } from '@kyberstation/codegen';
import { playUISound } from '@/lib/uiSounds';
import { useCommitCeremony, phaseToStage } from '@/hooks/useCommitCeremony';
import { DeckEditor } from './DeckEditor';

// ─── Preset Registry ───
// Same presets used in PresetBrowser, kept minimal here for the card writer.

const STYLE_LABELS: Record<string, string> = {
  stable: 'Stable',
  unstable: 'Unstable',
  fire: 'Fire',
  pulse: 'Pulse',
  rotoscope: 'Rotoscope',
  gradient: 'Gradient',
  photon: 'Photon',
  plasma: 'Plasma',
  crystalShatter: 'Crystal Shatter',
  aurora: 'Aurora',
  cinder: 'Cinder',
  prism: 'Prism',
};

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b].map((c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0')).join('')
  );
}

// ─── Feature Detection ───

function supportsFileSystemAccess(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

// ─── Status Types ───

type WritePhase =
  | 'idle'
  | 'selecting'
  | 'detecting'
  | 'backing_up'
  | 'writing'
  | 'verifying'
  | 'done'
  | 'error';

interface StatusMessage {
  type: 'info' | 'success' | 'warning' | 'error';
  text: string;
}

// ─── Validation Types ───

interface ValidationNotice {
  type: 'error' | 'warning' | 'info';
  text: string;
}

/**
 * Chassis profile of the active saber profile, read once for initial state.
 * Undefined when no chassis is set or the profile uses a pasted config.
 */
function initialChassis(): HardwareProfile | undefined {
  const hpId = useSaberProfileStore.getState().getActiveProfile()?.hardwareProfileId;
  if (!hpId || hpId === 'custom-paste') return undefined;
  return hardwareProfileById(hpId);
}

/**
 * A chassis tagged `recommendedDelivery: 'runtime-presets'` (e.g. 89sabers
 * V3.9-BT) opens the Card Writer on
 * that board with the user's colors + style on: the tag is only applied
 * where the runtime path, `advanced` verb included, is bench-validated.
 */
function chassisPrefersRuntime(): boolean {
  return initialChassis()?.recommendedDelivery === 'runtime-presets';
}

// ─── Component ───

interface CardWriterProps {
  /** Start on this board and export only the open design, not the preset list. */
  onlyOpenDesignFor?: BoardId;
}

export function CardWriter({ onlyOpenDesignFor }: CardWriterProps = {}) {
  const config = useBladeStore((s) => s.config);

  // Board selection — chassis-aware default (see chassisPrefersRuntime)
  const [boardId, setBoardId] = useState<BoardId>(() =>
    onlyOpenDesignFor ?? (chassisPrefersRuntime() ? 'proffie_runtime' : 'proffie'),
  );

  // Preset selection — the current config is always an option
  const [selectedPresets, setSelectedPresets] = useState<Set<string>>(new Set(['current']));

  // Output method
  const [outputMethod, setOutputMethod] = useState<'zip' | 'card'>('zip');

  // Backup toggle
  const [autoBackup, setAutoBackup] = useState(true);
  const [colorBoost, setColorBoost] = useState<ColorBoostLevel>('off');

  // Post-export instructions
  const [showPostExport, setShowPostExport] = useState(false);

  // Write state
  const [phase, setPhase] = useState<WritePhase>('idle');
  const [progress, setProgress] = useState(0);
  const [statusMessages, setStatusMessages] = useState<StatusMessage[]>([]);
  const [, setDetectedBoard] = useState<DetectedBoard | null>(null);
  const [existingPresets, setExistingPresets] = useState<ExistingPreset[]>([]);

  // Directory handle ref for card writing
  const dirHandleRef = useRef<FileSystemDirectoryHandle | null>(null);

  // ─── Helpers ───

  const addStatus = useCallback((msg: StatusMessage) => {
    setStatusMessages((prev) => [...prev, msg]);
  }, []);

  const clearStatus = useCallback(() => {
    setStatusMessages([]);
  }, []);

  const presetListEntries = usePresetListStore((s) => s.entries);
  const activeProfileId = useSaberProfileStore((s) => s.activeProfileId);
  const profiles = useSaberProfileStore((s) => s.profiles);

  // Runtime-preset path: install_time discovered from SD card (direct-write
  // mode) or null when the user hasn't connected a card yet. Reset when the
  // user switches away from `proffie_runtime` to keep behavior obvious.
  const [discoveredInstallTime, setDiscoveredInstallTime] = useState<string | null>(null);

  // "Use my colors and blade style" opt-in for the runtime path
  // (custom-styles mode, historically "Phase C"). Off by default = keep
  // factory blade styles, except on a chassis that prefers runtime presets
  // (see chassisPrefersRuntime); reset when the user switches away from
  // `proffie_runtime` to keep the toggle scoped. Local state only.
  const [useAdvancedRuntimeVerb, setUseAdvancedRuntimeVerb] = useState(chassisPrefersRuntime);

  // Reset discovered install_time when switching boards.
  useEffect(() => {
    if (boardId !== 'proffie_runtime') {
      setDiscoveredInstallTime(null);
      setUseAdvancedRuntimeVerb(false);
    }
  }, [boardId]);

  // Resolve numBlades from the active hardware profile when emitting a
  // runtime preset file. Falls back to 1 when no profile is selected or
  // the profile uses `custom-paste` (we have no way to know NUM_BLADES
  // without parsing the pasted config).
  const chassis = useMemo<HardwareProfile | undefined>(() => {
    const profile = activeProfileId
      ? profiles.find((p) => p.id === activeProfileId)
      : undefined;
    const hpId = profile?.hardwareProfileId;
    if (!hpId || hpId === 'custom-paste') return undefined;
    return hardwareProfileById(hpId);
  }, [activeProfileId, profiles]);
  // Same chassis inputs as CodeOutput, so both panels emit the same config.h.
  const editMode = useUIStore((s) => s.editMode);
  const chassisSource = useMemo<ChassisConfigSource>(() => {
    const profile = profiles.find((p) => p.id === activeProfileId);
    return {
      hardwareProfileId: profile?.hardwareProfileId,
      customPasteConfig: profile?.customPasteConfig,
      tapThresholdG: profile?.tapThresholdG,
      editMode,
      gestureDefines: config.gestureDefines as string[] | undefined,
    };
  }, [activeProfileId, profiles, editMode, config.gestureDefines]);
  const chassisGuidance = chassis ? getDeliveryGuidance(chassis) : null;
  const runtimeNumBlades: 1 | 2 | 3 | 4 = chassis?.numBlades ?? 1;

  // Resolve which entries to use: active card config > preset list > current editor config
  const resolvedEntries = useMemo(() => {
    if (onlyOpenDesignFor) return null;
    // Prefer active profile's active card config
    if (activeProfileId) {
      const profile = profiles.find((p) => p.id === activeProfileId);
      if (profile) {
        const cc = profile.cardConfigs.find((c) => c.id === profile.activeCardConfigId) ?? profile.cardConfigs[0];
        if (cc && cc.entries.length > 0) {
          return cc.entries.map((e) => ({
            id: e.id,
            presetName: e.presetName,
            fontName: e.fontName,
            config: e.config,
            style: e.config.style,
          }));
        }
      }
    }
    // Fall back to preset list
    if (presetListEntries.length > 0) {
      return presetListEntries.map((e) => ({
        id: e.id,
        presetName: e.presetName,
        fontName: e.fontName,
        config: e.config,
        style: e.config.style,
      }));
    }
    return null; // Will use current editor config
  }, [onlyOpenDesignFor, activeProfileId, profiles, presetListEntries]);

  /** The chosen presets as designed. Exports go through `buildExportPresets`. */
  const listPresets = useCallback((): ExportPreset[] => {
    if (resolvedEntries) {
      return resolvedEntries.map((entry) => ({
        name: entry.presetName,
        config: entry.config,
        fontName: entry.fontName,
      }));
    }
    // Fallback: single-preset from current editor config
    const presets: ExportPreset[] = [];
    if (selectedPresets.has('current')) {
      presets.push({
        name: config.name ?? 'Custom Style',
        config,
        fontName: (config.name ?? 'custom').replace(/\s+/g, '_').toLowerCase(),
      });
    }
    return presets;
  }, [resolvedEntries, selectedPresets, config]);

  const buildExportPresets = useCallback(
    (): ExportPreset[] =>
      listPresets().map((p) => ({ ...p, config: boostConfigColors(p.config, colorBoost) })),
    [listPresets, colorBoost],
  );

  /** What the deck editor can put on a preset: the open design, then the list. */
  const deckDesigns = useMemo((): ExportPreset[] => {
    const open = {
      name: config.name ?? 'Custom Style',
      config: boostConfigColors(config, colorBoost),
      fontName: '',
    };
    return resolvedEntries ? [open, ...buildExportPresets()] : [open];
  }, [config, colorBoost, resolvedEntries, buildExportPresets]);

  // ─── Runtime style fidelity (custom-styles mode) ───
  // Same mapping the export uses (mapBladeConfigToRuntimeStyle), so each
  // label describes exactly what will be written for that preset.
  const runtimeBadges = useMemo<RuntimeFidelityBadge[] | null>(() => {
    if (boardId !== 'proffie_runtime' || !useAdvancedRuntimeVerb) return null;
    return listPresets().map((p) => getRuntimeFidelityBadge(p.config));
  }, [boardId, useAdvancedRuntimeVerb, listPresets]);

  // `builtin` lines point at styles compiled into the firmware.
  const runtimeColorsUnused = boardId === 'proffie_runtime' && !useAdvancedRuntimeVerb;

  const runtimeFidelityTally = useMemo((): string | null => {
    if (!runtimeBadges || runtimeBadges.length === 0) return null;
    const count = (tone: RuntimeFidelityBadge['tone']) =>
      runtimeBadges.filter((b) => b.tone === tone).length;
    return `${count('ok')} faithful · ${count('partial')} approximate · ${count('warn')} colors only`;
  }, [runtimeBadges]);

  // ─── Pre-export Validation ───

  const validationNotices = useMemo((): ValidationNotice[] => {
    const notices: ValidationNotice[] = [];
    const presets = buildExportPresets();

    // No presets
    if (presets.length === 0) {
      notices.push({
        type: 'error',
        text: "No presets added. Click '+ Add to Card' to add your current design first.",
      });
      return notices;
    }

    // LED count mismatch (Proffie default maxLedsPerStrip is 144)
    if (boardId === 'proffie') {
      const maxLeds = chassis ? Math.max(...chassis.blades.map((b) => b.ledCount)) : 144;
      for (const preset of presets) {
        if (preset.config.ledCount !== maxLeds) {
          notices.push({
            type: 'warning',
            text: `Your blade has ${preset.config.ledCount} LEDs but maxLedsPerStrip is set to ${maxLeds}. This works but wastes memory. Consider matching them.`,
          });
          break; // Only warn once
        }
      }
    }

    // Empty sound fonts — only relevant for boards that emit font folders.
    // The proffie_runtime path emits ONLY presets.ini (no font folders),
    // so this info doesn't apply there.
    if (boardId !== 'proffie_runtime') {
      const hasAnySoundFiles = presets.some((p) => p.soundFiles && p.soundFiles.length > 0);
      if (!hasAnySoundFiles) {
        notices.push({
          type: 'info',
          text: 'Sound font folders will contain placeholder files. Copy your sound font files (e.g., from your SD card backup) into each font folder after extracting.',
        });
      }
    }

    // Runtime-preset-specific notices.
    if (boardId === 'proffie_runtime') {
      // Preset count cap: factory firmware compiles a fixed bank of
      // presets. `style=builtin N M` references an index in that bank;
      // out-of-range N returns null in ProffieOS. Most vendor sabers
      // ship with 16-28 factory presets. Warn above 16 as a sane
      // default — users with bigger banks can ignore the warning. Only
      // applies to factory blade styles: custom-style presets don't
      // reference the factory bank at all.
      if (presets.length > 16 && !useAdvancedRuntimeVerb) {
        notices.push({
          type: 'warning',
          text: `${presets.length} presets requested. Most factory firmware compiles in 16-28 presets — presets beyond your firmware's built-in bank will show as blank. Check 'pli' output over USB serial for your firmware's preset count.`,
        });
      }
      if (outputMethod === 'zip') {
        notices.push({
          type: 'info',
          text: `ZIP export uses an install_time placeholder. In BOTH presets.ini and presets.tmp, replace "${PROFFIE_RUNTIME_INSTALL_TIME_PLACEHOLDER}" with your firmware's install_time (run "pli" over USB serial to find it), then copy both files to the SD card root. Direct "Write to Card" does all of this automatically.`,
        });
      } else if (outputMethod === 'card' && discoveredInstallTime) {
        notices.push({
          type: 'info',
          text: `Detected install_time: ${discoveredInstallTime}. KyberStation will use this when writing presets.ini and presets.tmp.`,
        });
      }
    }

    // Deliverability honesty gate — surface "your custom X won't transfer"
    // BEFORE the user hits Export. Aggregates across all presets in the
    // current bundle so the user sees one warning per dropped-knob type
    // rather than N copies.
    const droppedKnobsAcrossAll = new Set<DesignKnob>();
    for (const p of presets) {
      const report = getDeliverability(p.config, boardId, {
        runtimeUseAdvancedVerb: useAdvancedRuntimeVerb,
      });
      const customized = customizedKnobs(p.config);
      for (const k of report.knobs) {
        if (k.capability === 'dropped-silently' && customized.has(k.knob)) {
          droppedKnobsAcrossAll.add(k.knob);
        }
      }
    }
    if (droppedKnobsAcrossAll.size > 0) {
      const labels = Array.from(droppedKnobsAcrossAll).map(humanizeKnob).join(', ');
      notices.push({
        type: 'warning',
        text: `Your customized ${labels} will NOT transfer via this export path. Only what's listed under "Will transfer" below makes it to the saber.`,
      });
    }

    // Design-reference gate — CFX/GH are visualizer notes, not firmware.
    if (boardId === 'cfx' || boardId === 'golden_harvest') {
      notices.push({
        type: 'info',
        text: 'This export is design-reference notes only — KyberStation cannot write flashable firmware for this board. The ZIP documents your intended values for manual configuration via the vendor app.',
      });
    }

    return notices;
  }, [buildExportPresets, boardId, outputMethod, discoveredInstallTime, useAdvancedRuntimeVerb, chassis]);

  // ─── Config Summary ───

  const configSummary = useMemo(() => {
    const presets = buildExportPresets();
    const fontFolders = presets.map((p, i) => resolveExportFont(p.fontName, i).folder);

    // Estimate config.h size: generate the style code for each preset + overhead
    let estimatedSize = 0;
    if (boardId === 'proffie') {
      // ~500 bytes of config boilerplate + per-preset style code
      estimatedSize = 500;
      for (const preset of presets) {
        try {
          const code = generateStyleCode(preset.config, { comments: false });
          estimatedSize += code.length + 100; // +100 for preset wrapper boilerplate
        } catch {
          estimatedSize += 400; // fallback estimate per preset
        }
      }
    }

    // The generic config always turns the edit menu on; a chassis decides itself.
    const editMenuOnChassis =
      editMode ||
      (chassis?.propDefines ?? [chassisSource.customPasteConfig ?? '']).some((d) =>
        d.includes('FETT263_EDIT_MODE_MENU'),
      );
    const editModeEnabled =
      boardId === 'proffie' && (chassisSource.hardwareProfileId ? editMenuOnChassis : true);

    return {
      presetCount: presets.length,
      boardLabel: BOARDS[boardId].label,
      estimatedSize,
      fontFolders,
      editModeEnabled,
    };
  }, [buildExportPresets, boardId, chassis, chassisSource, editMode]);

  // ─── Download ZIP ───

  const handleDownloadZip = useCallback(async () => {
    const presets = buildExportPresets();
    if (presets.length === 0) {
      addStatus({ type: 'warning', text: 'No presets selected.' });
      return;
    }

    clearStatus();
    setPhase('writing');
    setProgress(30);
    addStatus({ type: 'info', text: `Building ${BOARDS[boardId].label} ZIP archive...` });

    try {
      const blob = await exportMultiPresetZip({
        presets,
        boardId,
        chassis: chassisSource,
        // ZIP path uses the placeholder when there's nothing discovered yet.
        runtimeInstallTime: discoveredInstallTime ?? undefined,
        runtimeNumBlades,
        runtimeUseAdvancedVerb:
          boardId === 'proffie_runtime' ? useAdvancedRuntimeVerb : undefined,
      });
      setProgress(80);

      // Trigger download
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kyberstation_${boardId}_${Date.now()}.zip`;
      a.click();
      URL.revokeObjectURL(url);

      setProgress(100);
      setPhase('done');
      playUISound('success');
      setShowPostExport(true);
      addStatus({
        type: 'success',
        text: `ZIP downloaded with ${presets.length} preset(s) for ${BOARDS[boardId].label}.`,
      });
    } catch (err) {
      setPhase('error');
      playUISound('error');
      addStatus({
        type: 'error',
        text: `Failed to create ZIP: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  }, [buildExportPresets, boardId, addStatus, clearStatus, discoveredInstallTime, runtimeNumBlades, useAdvancedRuntimeVerb, chassisSource]);

  // ─── Write to Card ───

  const handleWriteToCard = useCallback(async () => {
    const presets = buildExportPresets();
    if (presets.length === 0) {
      addStatus({ type: 'warning', text: 'No presets selected.' });
      return;
    }

    clearStatus();

    // Step 1: Select directory
    setPhase('selecting');
    addStatus({ type: 'info', text: 'Select your SD card directory...' });

    let dirHandle: FileSystemDirectoryHandle;
    try {
      dirHandle = await (window as any).showDirectoryPicker({ mode: 'readwrite' });
      dirHandleRef.current = dirHandle;
    } catch {
      setPhase('idle');
      addStatus({ type: 'info', text: 'Directory selection cancelled.' });
      return;
    }

    // Step 1.5: Sound-font pre-flash validation. Catches the silent-
    // failure mode where a preset references a font folder that isn't
    // on the card — ProffieOS would activate to the default font with
    // no surfaced error. See `docs/research/EMIT_PARSER_AUDIT.md` § I.
    let foldersOnCard: string[] = [];
    try {
      const availableFonts = await listAvailableFonts(dirHandle);
      foldersOnCard = availableFonts;
      // Only ProffieOS finds fonts by name; the other boards number their folders.
      const usesNamedFonts = boardId === 'proffie' || boardId === 'proffie_runtime';
      const fontRefs: FontReference[] = !usesNamedFonts
        ? []
        : presets.map((p, i) => ({
            presetName: p.name,
            fontName: primaryFontFolder(p.fontName, i),
          }));
      const missing = findMissingFontReferences(fontRefs, availableFonts);
      if (missing.length > 0) {
        const proceed = await useSoundFontWarningStore
          .getState()
          .request(missing, availableFonts);
        if (!proceed) {
          setPhase('idle');
          addStatus({
            type: 'info',
            text: 'Write cancelled — add missing font folders to the card and try again.',
          });
          return;
        }
        addStatus({
          type: 'warning',
          text: `Proceeding despite ${missing.length} missing font folder(s). Copy them to the card before booting the saber.`,
        });
      }
    } catch {
      // listAvailableFonts can fail on permission edge-cases — fall
      // through rather than block the write. Detect step below will
      // surface the issue if the directory is unreadable.
    }

    // Step 2: Detect existing board
    setPhase('detecting');
    setProgress(10);
    addStatus({ type: 'info', text: 'Scanning directory for existing configuration...' });

    // Probe for runtime preset support up front so we can auto-discover
    // the firmware's install_time when the user is using proffie_runtime.
    // Reads presets.ini first, then presets.tmp, and understands the
    // binary header the saber puts on files it wrote itself.
    let runtimeInstallTimeToUse: string | undefined;
    if (boardId === 'proffie_runtime') {
      const cardState = await inspectRuntimePresetFiles(dirHandle);
      if (cardState.installTime) {
        runtimeInstallTimeToUse = cardState.installTime;
        setDiscoveredInstallTime(cardState.installTime);
        const source = cardState.ini.installTime ? RUNTIME_PRESETS_INI : RUNTIME_PRESETS_TMP;
        addStatus({
          type: 'success',
          text: `Found existing ${source}. Using install_time: ${cardState.installTime}`,
        });
      } else if (cardState.ini.exists || cardState.tmp.exists) {
        addStatus({
          type: 'warning',
          text: 'Existing presets.ini / presets.tmp found but install_time could not be parsed. Placeholder will be used — ProffieOS may reject the file.',
        });
      } else {
        addStatus({
          type: 'warning',
          text: 'No existing presets.ini on this card. Boot the saber once with its factory SD card so ProffieOS generates one, then retry. A placeholder install_time will be used otherwise.',
        });
      }
      if (cardState.tmp.firmwareWritten) {
        addStatus({
          type: 'info',
          text: 'Found a saber-written presets.tmp. ProffieOS would load it ahead of a new presets.ini, so it will be replaced with an identical copy of the new file.',
        });
      }
    }

    try {
      const detected = await detectBoardFromDirectory(dirHandle);
      setDetectedBoard(detected);

      if (detected) {
        addStatus({
          type: 'info',
          text: `Detected ${BOARDS[detected.boardId].label} configuration (${detected.confidence} confidence).`,
        });

        if (detected.boardId !== boardId) {
          addStatus({
            type: 'warning',
            text: `Warning: Detected board (${BOARDS[detected.boardId].label}) differs from selected target (${BOARDS[boardId].label}).`,
          });
        }

        // List existing presets
        const existing = await listExistingPresets(dirHandle, detected.boardId);
        setExistingPresets(existing);
        if (existing.length > 0) {
          addStatus({
            type: 'info',
            text: `Found ${existing.length} existing preset(s): ${existing.map((p) => p.name).join(', ')}`,
          });
        }
      } else {
        addStatus({ type: 'info', text: 'No existing board configuration detected. Writing fresh.' });
      }

      setProgress(25);

      // Step 3: Build the files. Same content as the ZIP path. Done before
      // the backup, which needs to know what is about to be replaced.
      const blob = await exportMultiPresetZip({
        presets,
        boardId,
        chassis: chassisSource,
        foldersOnCard,
        runtimeInstallTime: runtimeInstallTimeToUse,
        runtimeNumBlades,
        runtimeUseAdvancedVerb:
          boardId === 'proffie_runtime' ? useAdvancedRuntimeVerb : undefined,
      });
      // Import JSZip dynamically for reading the blob back.
      const JSZip = (await import('jszip')).default;
      const zip = await JSZip.loadAsync(blob);

      // Step 4: Backup. A failure here stops the write: with Auto-backup on,
      // nothing of the user's is replaced without a copy.
      if (autoBackup) {
        setPhase('backing_up');
        addStatus({ type: 'info', text: 'Backing up existing files...' });
        const backupStamp = new Date().toISOString().replace(/[:.]/g, '-');
        try {
          // presets.tmp may hold the saber's latest on-device edits, so both
          // preset files are copied beside the originals, ready to rename.
          const runtimeBackups =
            boardId === 'proffie_runtime' ? await backupRuntimePresetFiles(dirHandle, backupStamp) : [];
          for (const b of runtimeBackups) {
            addStatus({ type: 'success', text: `Backed up ${b.from} as ${b.to}` });
          }
          const alreadySaved = new Set<string>(runtimeBackups.map((b) => b.from));
          const incoming = await Promise.all(
            Object.values(zip.files)
              .filter((entry) => !entry.dir && !alreadySaved.has(entry.name))
              .map(async (entry) => ({
                path: entry.name,
                content: await entry.async('uint8array'),
              })),
          );
          const backup = await backupFilesBeforeWrite(dirHandle, incoming, backupStamp);
          if (backup) {
            addStatus({
              type: 'success',
              text: `Backed up ${backup.paths.length} file(s) to ${backup.folder}/: ${backup.paths.join(', ')}`,
            });
          } else if (runtimeBackups.length === 0) {
            addStatus({ type: 'info', text: 'No existing files would change, so there is nothing to back up.' });
          }
        } catch (err) {
          throw new Error(
            `backup did not complete, so nothing was replaced (${err instanceof Error ? err.message : String(err)})`,
          );
        }
        setProgress(40);
      }

      // Step 5: Write files
      setPhase('writing');
      addStatus({ type: 'info', text: `Writing ${BOARDS[boardId].label} configuration...` });
      setProgress(60);

      // Same files as the ZIP path — for proffie_runtime that is
      // presets.ini + the byte-identical presets.tmp + the README.
      const writeResult = await writeZipEntriesToDirectory(zip, dirHandle, (done, total) => {
        setProgress(60 + Math.round((done / total) * 25));
      });
      for (const skipped of writeResult.skipped) {
        addStatus({ type: 'warning', text: `Skipped ${skipped.reason}: ${skipped.path}` });
      }

      addStatus({
        type: 'success',
        text: `Wrote ${writeResult.written.length} file(s) to SD card.`,
      });

      // Step 6: Verify
      setPhase('verifying');
      setProgress(90);
      addStatus({ type: 'info', text: 'Verifying written files...' });

      const configFileName = BOARDS[boardId].configFileName;
      const configEntry = zip.files[configFileName];
      if (configEntry && boardId === 'proffie_runtime') {
        // Both files must be byte-identical to the emitted deck — a stale
        // presets.tmp is exactly the silent-reversion trap.
        const expectedContent = await configEntry.async('string');
        const verified = await verifyRuntimePresetFiles(dirHandle, expectedContent);
        for (const name of [RUNTIME_PRESETS_INI, RUNTIME_PRESETS_TMP] as const) {
          if (verified[name]) {
            addStatus({ type: 'success', text: `Verified ${name} matches the new preset list.` });
          } else {
            addStatus({
              type: 'warning',
              text: `Verification warning: ${name} does not match the new preset list. Re-run Write to Card (or copy both files from a ZIP export) before booting the saber.`,
            });
          }
        }
      } else if (configEntry) {
        const expectedContent = await configEntry.async('string');
        const verified = await verifyFileContents(dirHandle, configFileName, expectedContent);
        if (verified) {
          addStatus({ type: 'success', text: `Verified ${configFileName} matches expected content.` });
        } else {
          addStatus({ type: 'warning', text: `Verification warning: ${configFileName} contents may not match.` });
        }
      }

      setProgress(100);
      setPhase('done');
      playUISound('success');
      setShowPostExport(true);
      addStatus({
        type: 'success',
        text: `SD card write complete. ${presets.length} preset(s) written for ${BOARDS[boardId].label}.`,
      });
    } catch (err) {
      setPhase('error');
      playUISound('error');
      addStatus({
        type: 'error',
        text: `Write failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  }, [buildExportPresets, boardId, autoBackup, addStatus, clearStatus, runtimeNumBlades, useAdvancedRuntimeVerb, chassisSource]);

  // ─── Preset toggle ───

  const togglePreset = useCallback((id: string) => {
    setSelectedPresets((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  // ─── Derived ───

  const isWorking = phase !== 'idle' && phase !== 'done' && phase !== 'error';
  const canWrite = selectedPresets.size > 0 && !isWorking;
  const fsApiAvailable = supportsFileSystemAccess();

  const { r, g, b } = boostConfigColors(config, colorBoost).baseColor;
  const currentPresetColor = rgbToHex(r, g, b);

  // ─── Commit Ceremony (UX North Star §7) ───
  // Map granular WritePhase to ceremonial stage and drive the ambient
  // envelope (amber writing-halo / green verified-flash / red error-flash)
  // via CSS keyframes. External `stage` source means triggerStage is a
  // no-op; the CardWriter state-machine is authoritative.
  const ceremony = useCommitCeremony({ stage: phaseToStage(phase) });

  // ─── Render ───

  return (
    <div
      className={ceremony.ambientClassName}
      style={ceremony.envelopeStyle}
      data-commit-stage={ceremony.stage}
    >
      {/* Co-located styles — the commitCeremony motion primitive lives here
          rather than in globals.css so the envelope stays scoped to this
          panel (and any future consumer that imports the hook can bring its
          own scoped style block). Keyframes read from CSS custom properties
          already defined in the theme (--accent-warm, --status-ok,
          --status-error) so colorblind overrides still apply. */}
      <style>{`
        .commit-ceremony {
          position: relative;
          transition: box-shadow 280ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        @keyframes commit-ceremony-writing-halo {
          0%   { box-shadow: 0 0 0 0 rgb(var(--accent-warm) / 0); }
          40%  { box-shadow: 0 0 24px 4px rgb(var(--accent-warm) / 0.45), 0 0 48px 12px rgb(var(--accent-warm) / 0.22); }
          70%  { box-shadow: 0 0 24px 4px rgb(var(--accent-warm) / 0.45), 0 0 48px 12px rgb(var(--accent-warm) / 0.22); }
          100% { box-shadow: 0 0 12px 2px rgb(var(--accent-warm) / 0.2), 0 0 24px 6px rgb(var(--accent-warm) / 0.08); }
        }
        .commit-ceremony--writing {
          animation: commit-ceremony-writing-halo var(--commit-ceremony-halo-duration, 1200ms) cubic-bezier(0.33, 1, 0.68, 1) both;
        }
        @keyframes commit-ceremony-verified-flash {
          0%   { box-shadow: 0 0 0 0 rgb(var(--status-ok) / 0); }
          20%  { box-shadow: 0 0 32px 6px rgb(var(--status-ok) / 0.55), 0 0 64px 16px rgb(var(--status-ok) / 0.25); }
          60%  { box-shadow: 0 0 20px 4px rgb(var(--status-ok) / 0.3), 0 0 40px 10px rgb(var(--status-ok) / 0.12); }
          100% { box-shadow: 0 0 0 0 rgb(var(--status-ok) / 0); }
        }
        .commit-ceremony--verified {
          animation: commit-ceremony-verified-flash 1000ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @keyframes commit-ceremony-error-flash {
          0%   { box-shadow: 0 0 0 0 rgb(var(--status-error) / 0); }
          25%  { box-shadow: 0 0 24px 4px rgb(var(--status-error) / 0.5), 0 0 48px 12px rgb(var(--status-error) / 0.22); }
          100% { box-shadow: 0 0 0 0 rgb(var(--status-error) / 0); }
        }
        .commit-ceremony--error {
          animation: commit-ceremony-error-flash 780ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .commit-ceremony--prepared {
          box-shadow: 0 0 12px 2px rgb(var(--accent-warm) / 0.15);
        }
        .commit-ceremony--idle {
          box-shadow: none;
        }
        @media (prefers-reduced-motion: reduce) {
          .commit-ceremony,
          .commit-ceremony--writing,
          .commit-ceremony--verified,
          .commit-ceremony--error,
          .commit-ceremony--prepared,
          .commit-ceremony--idle,
          .commit-ceremony--reduced {
            animation: none !important;
            box-shadow: none !important;
            transition: none !important;
          }
        }
        .reduced-motion .commit-ceremony,
        .reduced-motion .commit-ceremony--writing,
        .reduced-motion .commit-ceremony--verified,
        .reduced-motion .commit-ceremony--error,
        .reduced-motion .commit-ceremony--prepared,
        .reduced-motion .commit-ceremony--reduced,
        html.perf-lite .commit-ceremony,
        html.perf-lite .commit-ceremony--writing,
        html.perf-lite .commit-ceremony--verified,
        html.perf-lite .commit-ceremony--error,
        html.perf-lite .commit-ceremony--prepared,
        html.perf-lite .commit-ceremony--reduced {
          animation: none !important;
          box-shadow: none !important;
          transition: none !important;
        }
        /* Stage-glyph cross-fade. Consumer keys an element with the
           stage id so React re-mounts on change; the animation hides
           the hard cut a raw unmount would produce. */
        @keyframes commit-ceremony-glyph-in {
          0%   { opacity: 0; transform: translateY(-2px); filter: blur(1.5px); }
          100% { opacity: 1; transform: translateY(0);    filter: blur(0); }
        }
        .commit-ceremony-glyph {
          display: inline-flex;
          animation: commit-ceremony-glyph-in 220ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          .commit-ceremony-glyph,
          .commit-ceremony-glyph--reduced {
            animation: none !important;
            opacity: 1 !important;
            transform: none !important;
            filter: none !important;
          }
        }
        .reduced-motion .commit-ceremony-glyph,
        .reduced-motion .commit-ceremony-glyph--reduced,
        html.perf-lite .commit-ceremony-glyph,
        html.perf-lite .commit-ceremony-glyph--reduced {
          animation: none !important;
          opacity: 1 !important;
          transform: none !important;
          filter: none !important;
        }
      `}</style>
      <h3 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-4">
        SD Card Writer
      </h3>

      {/* Target Board Selector */}
      <div className="mb-4">
        <label htmlFor="card-writer-board" className="block text-ui-sm text-text-muted uppercase tracking-wider mb-1.5">
          Target Board
        </label>
        <select
          id="card-writer-board"
          value={boardId}
          onChange={(e) => setBoardId(e.target.value as BoardId)}
          disabled={isWorking}
          className="touch-target w-full bg-bg-surface border border-border-subtle rounded px-3 py-2 text-ui-xs
            text-text-primary focus:outline-none focus:border-accent transition-colors
            disabled:opacity-50"
        >
          {Object.values(BOARDS).map((board) => (
            <option key={board.id} value={board.id}>
              {board.label}
            </option>
          ))}
        </select>
        <p className="text-ui-xs text-text-muted mt-1">
          {boardId === 'proffie_runtime' ? (
            <>
              Config files:{' '}
              <span className="text-text-secondary">
                {RUNTIME_PRESETS_INI} + {RUNTIME_PRESETS_TMP}
              </span>
            </>
          ) : (
            <>
              Config file: <span className="text-text-secondary">{BOARDS[boardId].configFileName}</span>
            </>
          )}
        </p>
        {chassis && chassisGuidance && boardId === 'proffie_runtime' &&
          chassis.recommendedDelivery === 'runtime-presets' && (
            <p className="text-ui-xs text-text-secondary mt-1">
              Picked for your {chassis.vendor} {chassis.model}. {chassisGuidance.summary}
            </p>
          )}
        {chassis && chassisGuidance?.flashKnownToFail && boardId === 'proffie' && (
          <p role="alert" className="text-ui-xs mt-1" style={{ color: 'rgb(var(--status-error))' }}>
            Your {chassis.vendor} {chassis.model} doesn&apos;t boot custom firmware, so a
            config.h export won&apos;t run on it. Use ProffieOS Runtime (SD card).
          </p>
        )}
      </div>

      {boardId === 'proffie_runtime' && supportsFileSystemAccess() && (
        <DeckEditor designs={deckDesigns} disabled={isWorking} />
      )}

      {/* Runtime-preset blade-style source. Only surfaced for
          proffie_runtime. "Keep factory blade styles" (builtin N M) is the
          default unless the chassis prefers runtime presets; "Use my colors
          and blade style" maps each preset to
          the closest ProffieOS runtime verb and requires firmware without
          DISABLE_BASIC_PARSER_STYLES. */}
      {boardId === 'proffie_runtime' && (
        <div className="mb-4">
          <label className="block text-ui-sm text-text-muted uppercase tracking-wider mb-1.5">
            Blade Styles
          </label>
          <div className="bg-bg-surface rounded-panel border border-border-subtle p-2 space-y-1.5">
            <label className="touch-target flex items-start gap-2.5 px-2 py-1.5 rounded hover:bg-bg-primary/50 cursor-pointer transition-colors">
              <input
                type="radio"
                name="runtime-style-mode"
                checked={!useAdvancedRuntimeVerb}
                onChange={() => setUseAdvancedRuntimeVerb(false)}
                disabled={isWorking}
                aria-label="Keep factory blade styles"
                className="accent-accent w-3.5 h-3.5 mt-0.5"
              />
              <div className="flex-1 min-w-0">
                <span className="text-ui-xs text-text-primary block">
                  Keep factory blade styles <span className="text-text-muted">(safe default)</span>
                </span>
                <span className="text-ui-xs text-text-muted">
                  Only preset names, order and sound fonts change — your colors and blade style stay on
                  your computer. Each preset gets the factory style at the same list position (preset 1 →
                  factory slot 1), so a name can land on a different factory blade.
                </span>
              </div>
            </label>
            <label className="touch-target flex items-start gap-2.5 px-2 py-1.5 rounded hover:bg-bg-primary/50 cursor-pointer transition-colors">
              <input
                type="radio"
                name="runtime-style-mode"
                checked={useAdvancedRuntimeVerb}
                onChange={() => setUseAdvancedRuntimeVerb(true)}
                disabled={isWorking}
                aria-label="Use my colors and blade style"
                className="accent-accent w-3.5 h-3.5 mt-0.5"
              />
              <div className="flex-1 min-w-0">
                <span className="text-ui-xs text-text-primary block">
                  Use my colors and blade style{' '}
                  <span style={{ color: 'rgb(var(--accent-warm))' }}>(experimental)</span>
                </span>
                <span className="text-ui-xs text-text-muted">
                  Builds each preset from the closest ProffieOS runtime style (solid, gradient, unstable,
                  fire, audio-reactive or rainbow) in your colors and timing — each preset below shows how
                  close it gets. Needs firmware without <code>DISABLE_BASIC_PARSER_STYLES</code> (true for
                  stock ProffieOS + Fett263 builds; some vendor firmware disables it).
                </span>
              </div>
            </label>
          </div>
        </div>
      )}

      {/* Preset Selector */}
      <div className="mb-4">
        <label className="block text-ui-sm text-text-muted uppercase tracking-wider mb-1.5">
          Presets to Include
        </label>
        {resolvedEntries ? (
          <div className="bg-bg-surface rounded-panel border border-border-subtle p-2 space-y-1">
            {resolvedEntries.map((entry, i) => {
              const { r, g, b } = boostConfigColors(entry.config, colorBoost).baseColor;
              const entryHex = rgbToHex(r, g, b);
              return (
                <div key={entry.id} className="flex items-center gap-2.5 px-2 py-1.5 rounded bg-bg-primary/30">
                  <span className="text-ui-sm text-text-muted tabular-nums w-4 text-right shrink-0">{i + 1}.</span>
                  <div className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: entryHex }} />
                  <div className="flex-1 min-w-0">
                    <span className="text-ui-xs text-text-primary truncate block">{entry.presetName}</span>
                    <span className="text-ui-xs text-text-muted font-mono">{entry.fontName}/</span>
                    {boardId === 'proffie_runtime' && (
                      <RuntimeStyleChip
                        badge={runtimeBadges?.[i] ?? null}
                        position={i}
                      />
                    )}
                  </div>
                  <span className="text-ui-xs text-text-muted shrink-0">
                    {STYLE_LABELS[entry.style] ?? entry.style}
                  </span>
                </div>
              );
            })}
            <p className="text-ui-xs text-accent mt-1 px-2">
              Using {resolvedEntries.length} preset(s) from {activeProfileId ? 'active card config' : 'Saber Preset List'} (in order)
            </p>
            {runtimeFidelityTally && (
              <p className="text-ui-xs text-text-muted px-2">
                {runtimeFidelityTally} — hover a label for details
              </p>
            )}
          </div>
        ) : (
          <div className="bg-bg-surface rounded-panel border border-border-subtle p-2 space-y-1">
            <label className="touch-target flex items-center gap-2.5 px-2 py-1.5 rounded hover:bg-bg-primary/50 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={selectedPresets.has('current')}
                onChange={() => togglePreset('current')}
                disabled={isWorking}
                aria-label="Include current style preset in export"
                className="accent-accent w-3.5 h-3.5"
              />
              <div
                className="w-3 h-3 rounded-sm shrink-0"
                style={{ backgroundColor: currentPresetColor }}
              />
              <div className="flex-1 min-w-0">
                <span className="text-ui-xs text-text-primary truncate block">
                  {config.name ?? 'Current Style'}
                </span>
                <span className="text-ui-xs text-text-muted">
                  {STYLE_LABELS[config.style] ?? config.style}
                </span>
                {boardId === 'proffie_runtime' && selectedPresets.has('current') && (
                  <RuntimeStyleChip badge={runtimeBadges?.[0] ?? null} position={0} />
                )}
              </div>
            </label>
            <p className="text-ui-xs text-text-muted mt-1 px-2">
              {selectedPresets.size} preset(s) selected &mdash; add presets from the Gallery to export multiple
            </p>
          </div>
        )}
      </div>

      {/* Deliverability panel — "what will actually transfer to your saber"
          for the currently-selected board. Always rendered so users build
          intuition; entries are color-coded by capability. */}
      <DeliverabilityPanel
        presets={listPresets()}
        boardId={boardId}
        runtimeUseAdvancedVerb={useAdvancedRuntimeVerb}
      />

      <div className="mb-4">
        <span
          id="color-boost-label"
          className="block text-ui-sm text-text-muted uppercase tracking-wider mb-1.5"
        >
          Color Boost
        </span>
        <div role="group" aria-labelledby="color-boost-label" className="flex gap-2">
          {COLOR_BOOST_LEVELS.map((level) => (
            <button
              key={level.id}
              onClick={() => setColorBoost(level.id)}
              disabled={isWorking || runtimeColorsUnused}
              aria-pressed={colorBoost === level.id}
              className={`touch-target flex-1 px-3 py-2 rounded text-ui-xs font-medium transition-colors border ${
                colorBoost === level.id
                  ? 'bg-accent-dim border-accent-border text-accent'
                  : 'bg-bg-surface border-border-subtle text-text-secondary hover:text-text-primary hover:border-border-light'
              } disabled:opacity-50`}
            >
              {level.label}
            </button>
          ))}
        </div>
        <p className="text-ui-xs text-text-muted mt-1.5">
          {runtimeColorsUnused
            ? 'Factory styles keep their own colors, so there is nothing to boost.'
            : 'Makes colors richer on the saber if they look washed out. Whites stay white, and your saved designs do not change.'}
        </p>
      </div>

      {boardId === 'proffie' && (
        <div className="mb-4">
          <TapSensitivity id="tap-force-card" />
        </div>
      )}

      {/* Output Files Preview — runtime path emits presets.ini + an
          identical presets.tmp (never one without the other) */}
      <div className="mb-4">
        <label className="block text-ui-sm text-text-muted uppercase tracking-wider mb-1.5">
          {boardId === 'proffie_runtime' ? 'Output Files' : 'Font Folders'}
        </label>
        <div className="bg-black/30 rounded border border-border-subtle p-3">
          {boardId === 'proffie_runtime' ? (
            <div className="space-y-1 text-ui-sm font-mono">
              <div className="flex items-center gap-2">
                <span className="text-text-muted">/</span>
                <span className="text-accent">{RUNTIME_PRESETS_INI}</span>
                <span className="text-text-muted">runtime preset list</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-text-muted">/</span>
                <span className="text-accent">{RUNTIME_PRESETS_TMP}</span>
                <span className="text-text-muted">identical copy</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-text-muted">/</span>
                <span className="text-text-secondary">KYBERSTATION_README.txt</span>
                <span className="text-text-muted">install instructions</span>
              </div>
              <p className="text-ui-xs text-text-muted mt-2 px-1 font-sans">
                Both preset files go on the SD card root. ProffieOS loads a
                saber-written presets.tmp ahead of a plain presets.ini, so an old
                on-saber save would silently override your deck — the identical
                copy closes that gap.
              </p>
              <p className="text-ui-xs text-text-muted mt-1 px-1 font-sans">
                No font folders emitted — your saber&apos;s factory firmware already
                has the sound fonts. {runtimeNumBlades > 1 && `Each preset emits ${runtimeNumBlades} style lines (one per blade).`}
              </p>
            </div>
          ) : (
            (() => {
              const exportPresets = resolvedEntries
                ? resolvedEntries.map((e) => ({ id: e.id, name: e.fontName }))
                : selectedPresets.has('current')
                  ? [{ id: 'current', name: (config.name ?? 'custom').replace(/\s+/g, '_').toLowerCase() }]
                  : [];
              if (exportPresets.length === 0) {
                return <p className="text-ui-sm text-text-muted italic">No presets selected</p>;
              }
              return (
                <div className="space-y-1">
                  {exportPresets.map((p) => (
                    <div key={p.id} className="flex items-center gap-2 text-ui-sm font-mono">
                      <span className="text-text-muted">/</span>
                      <span className="text-text-secondary">{p.name}/</span>
                      <span className="text-text-muted">sound font folder</span>
                    </div>
                  ))}
                  <div className="flex items-center gap-2 text-ui-sm font-mono mt-1 pt-1 border-t border-border-subtle">
                    <span className="text-text-muted">/</span>
                    <span className="text-accent">{BOARDS[boardId].configFileName}</span>
                  </div>
                </div>
              );
            })()
          )}
        </div>
      </div>

      {/* Output Method */}
      <div className="mb-4">
        <label className="block text-ui-sm text-text-muted uppercase tracking-wider mb-1.5">
          Output Method
        </label>
        <div className="flex gap-2">
          <button
            onClick={() => setOutputMethod('zip')}
            disabled={isWorking}
            className={`touch-target flex-1 px-3 py-2 rounded text-ui-xs font-medium transition-colors border ${
              outputMethod === 'zip'
                ? 'bg-accent-dim border-accent-border text-accent'
                : 'bg-bg-surface border-border-subtle text-text-secondary hover:text-text-primary hover:border-border-light'
            } disabled:opacity-50`}
          >
            Download ZIP
          </button>
          <button
            onClick={() => setOutputMethod('card')}
            disabled={isWorking || !fsApiAvailable}
            title={
              fsApiAvailable
                ? 'Write directly to SD card'
                : 'File System Access API not available (Chrome/Edge only)'
            }
            className={`touch-target flex-1 px-3 py-2 rounded text-ui-xs font-medium transition-colors border ${
              outputMethod === 'card'
                ? 'bg-accent-dim border-accent-border text-accent'
                : 'bg-bg-surface border-border-subtle text-text-secondary hover:text-text-primary hover:border-border-light'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            Write to Card
            {!fsApiAvailable && (
              <span className="block text-ui-xs text-text-muted font-normal mt-0.5">
                Chrome/Edge only
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Backup Toggle (card mode only) */}
      {outputMethod === 'card' && (
        <div className="mb-4">
          <label className="touch-target flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={autoBackup}
              onChange={(e) => setAutoBackup(e.target.checked)}
              disabled={isWorking}
              aria-label="Auto-backup existing config before overwriting"
              className="accent-accent w-3.5 h-3.5"
            />
            <span className="text-ui-xs text-text-secondary">
              Auto-backup existing config before overwriting
            </span>
          </label>
        </div>
      )}

      {/* Pre-export Validation Notices — tokenised aviation state colors */}
      {validationNotices.length > 0 && (
        <div className="mb-4 space-y-1.5">
          {validationNotices.map((notice, i) => {
            const token =
              notice.type === 'error'
                ? '--status-error'
                : notice.type === 'warning'
                  ? '--status-warn'
                  : '--status-info';
            const glyph = notice.type === 'error' ? '✕' : notice.type === 'warning' ? '⚠' : 'i';
            return (
              <div
                key={i}
                className="text-ui-xs px-3 py-2 rounded flex items-start gap-2 border"
                style={{
                  color: `rgb(var(${token}))`,
                  background: `rgb(var(${token}) / 0.1)`,
                  borderColor: `rgb(var(${token}) / 0.3)`,
                }}
              >
                <span className="shrink-0 mt-px" aria-hidden="true">{glyph}</span>
                <span>{notice.text}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Config Summary */}
      {configSummary.presetCount > 0 && (
        <div className="mb-4 bg-bg-surface rounded-panel border border-border-subtle p-3">
          <h4 className="text-ui-xs text-text-muted uppercase tracking-wider mb-2">
            Export Summary
          </h4>
          <div className="space-y-1 text-ui-xs">
            <div className="flex justify-between">
              <span className="text-text-muted">Presets</span>
              <span className="text-text-primary">{configSummary.presetCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Target Board</span>
              <span className="text-text-primary">{configSummary.boardLabel}</span>
            </div>
            {configSummary.estimatedSize > 0 && (
              <div className="flex justify-between">
                <span className="text-text-muted">Est. config.h size</span>
                <span className="text-text-primary">
                  {configSummary.estimatedSize < 1024
                    ? `${configSummary.estimatedSize} B`
                    : `${(configSummary.estimatedSize / 1024).toFixed(1)} KB`}
                </span>
              </div>
            )}
            {boardId === 'proffie_runtime' ? (
              <>
                <div className="flex justify-between">
                  <span className="text-text-muted">Blade styles</span>
                  <span className="text-text-primary">
                    {useAdvancedRuntimeVerb ? 'Your colors + style' : 'Factory styles'}
                  </span>
                </div>
                {runtimeFidelityTally && (
                  <div className="flex justify-between gap-3">
                    <span className="text-text-muted shrink-0">Style match</span>
                    <span className="text-text-primary text-right">{runtimeFidelityTally}</span>
                  </div>
                )}
                <div className="mt-1.5 pt-1.5 border-t border-border-subtle">
                  <span className="text-text-muted block mb-1">Files (SD card root):</span>
                  <div className="flex flex-wrap gap-1">
                    {[RUNTIME_PRESETS_INI, RUNTIME_PRESETS_TMP, 'KYBERSTATION_README.txt'].map((name) => (
                      <span
                        key={name}
                        className="inline-block px-1.5 py-0.5 rounded bg-bg-primary/50 text-text-secondary font-mono text-ui-xs"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                  <span className="text-text-muted block mt-1">
                    No font folders — the saber already has its sound fonts.
                  </span>
                </div>
              </>
            ) : (
              <div className="flex justify-between">
                <span className="text-text-muted">Edit Mode (Fett263)</span>
                <span
                  className="font-medium"
                  style={{
                    color: configSummary.editModeEnabled
                      ? 'rgb(var(--status-ok))'
                      : 'rgb(var(--text-muted))',
                  }}
                >
                  {configSummary.editModeEnabled ? 'Enabled' : 'Disabled'}
                </span>
              </div>
            )}
            {boardId !== 'proffie_runtime' && configSummary.fontFolders.length > 0 && (
              <div className="mt-1.5 pt-1.5 border-t border-border-subtle">
                <span className="text-text-muted block mb-1">Font folders:</span>
                <div className="flex flex-wrap gap-1">
                  {configSummary.fontFolders.map((folder, i) => (
                    <span
                      key={i}
                      className="inline-block px-1.5 py-0.5 rounded bg-bg-primary/50 text-text-secondary font-mono text-ui-xs"
                    >
                      {folder}/
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Action Button */}
      <button
        onClick={outputMethod === 'zip' ? handleDownloadZip : handleWriteToCard}
        disabled={!canWrite}
        className={`w-full py-2.5 rounded text-ui-sm font-semibold transition-colors border ${
          canWrite
            ? 'bg-accent-dim border-accent-border text-accent hover:bg-accent/20 active:bg-accent/30'
            : 'bg-bg-surface border-border-subtle text-text-muted cursor-not-allowed'
        }`}
      >
        {isWorking
          ? phaseLabel(phase)
          : outputMethod === 'zip'
            ? 'Download ZIP'
            : 'Write to SD Card'}
      </button>

      {/* Progress Bar */}
      {isWorking && (
        <div className="mt-3">
          <div
            className="w-full h-1.5 bg-bg-surface rounded-full overflow-hidden border border-border-subtle"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="SD card write progress"
          >
            <div
              className="h-full bg-accent transition-all duration-300 ease-out rounded-full"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-ui-xs text-text-muted mt-1 text-right">{progress}%</p>
        </div>
      )}

      {/* Multi-stage commit ceremony — Rogue One Scarif physical-slot progression
          (prepare → detect → backup → write → verify). Shows aviation state
          colours (green/amber/red) for each stage. Only visible while working
          or immediately after a card-write attempt. */}
      {(isWorking || (outputMethod === 'card' && phase === 'done')) && (
        <CommitCeremonyStrip phase={phase} isWorking={isWorking} />
      )}

      {/* Status Messages */}
      {statusMessages.length > 0 && (
        <div className="mt-3 space-y-1 max-h-[200px] overflow-y-auto">
          {statusMessages.map((msg, i) => {
            const style = statusColorStyle(msg.type);
            const hasStyle = Object.keys(style).length > 0;
            return (
              <div
                key={i}
                className={`text-ui-sm px-2.5 py-1.5 rounded flex items-start gap-1.5 border ${
                  hasStyle ? '' : 'bg-bg-surface text-text-muted border-border-subtle'
                }`}
                style={hasStyle ? style : undefined}
              >
                <span className="shrink-0 mt-px" aria-hidden="true">{statusIcon(msg.type)}</span>
                <span>{msg.text}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Existing Presets on Card (shown after detection) */}
      {existingPresets.length > 0 && phase !== 'idle' && (
        <div className="mt-3 bg-bg-surface rounded-panel border border-border-subtle p-3">
          <h4 className="text-ui-sm text-text-muted uppercase tracking-wider mb-1.5">
            Existing Presets on Card
          </h4>
          <div className="space-y-0.5">
            {existingPresets.map((p, i) => (
              <div key={i} className="text-ui-sm text-text-secondary flex items-center gap-2">
                <span className="text-text-muted font-mono">{p.fontFolder}/</span>
                <span>{p.name}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Reset Button */}
      {(phase === 'done' || phase === 'error') && (
        <button
          onClick={() => {
            setPhase('idle');
            setProgress(0);
            clearStatus();
            setDetectedBoard(null);
            setExistingPresets([]);
            setShowPostExport(false);
          }}
          className="touch-target mt-3 w-full py-1.5 rounded text-ui-xs font-medium transition-colors border
            bg-bg-surface border-border-subtle text-text-secondary hover:text-text-primary hover:border-border-light"
        >
          Reset
        </button>
      )}

      {/* Post-Export Instructions */}
      {showPostExport && phase === 'done' && (
        <div className="mt-3 bg-bg-surface rounded-panel border border-accent-border/30 overflow-hidden">
          <button
            onClick={() => setShowPostExport((prev) => !prev)}
            className="w-full flex items-center justify-between px-3 py-2 text-ui-xs font-medium text-accent
              hover:bg-accent-dim/30 transition-colors"
          >
            <span>What&apos;s Next?</span>
            <span className="text-text-muted">{showPostExport ? '\u25B2' : '\u25BC'}</span>
          </button>
          <div className="px-3 pb-3">
            <ol className="list-decimal list-inside space-y-1.5 text-ui-xs text-text-secondary">
              {boardId === 'proffie_runtime' && outputMethod === 'zip' ? (
                <>
                  <li>
                    In both <span className="font-mono text-accent">{RUNTIME_PRESETS_INI}</span> and{' '}
                    <span className="font-mono text-accent">{RUNTIME_PRESETS_TMP}</span>, replace the{' '}
                    <span className="font-mono">installed=</span> placeholder (see KYBERSTATION_README.txt)
                  </li>
                  <li>Copy both files to the SD card root, replacing the existing ones</li>
                  <li>Safely eject the SD card</li>
                  <li>Power-cycle the saber</li>
                </>
              ) : boardId === 'proffie_runtime' ? (
                <>
                  <li>Safely eject the SD card</li>
                  <li>
                    Power-cycle the saber — it loads the new{' '}
                    <span className="font-mono text-accent">{RUNTIME_PRESETS_INI}</span> (
                    <span className="font-mono">{RUNTIME_PRESETS_TMP}</span> is an identical copy)
                  </li>
                  {autoBackup && (
                    <li>
                      To roll back, rename the <span className="font-mono">presets_backup_…</span> files on
                      the card back to presets.ini / presets.tmp
                    </li>
                  )}
                </>
              ) : outputMethod === 'zip' ? (
                <>
                  <li>Extract the ZIP to your SD card root</li>
                  <li>Copy your sound font files into each font folder</li>
                  <li>
                    Verify <span className="font-mono text-accent">{BOARDS[boardId].configFileName}</span> is at the SD card root
                  </li>
                  <li>Insert card into your saber and power on</li>
                </>
              ) : (
                <>
                  <li>Copy your sound font files into each font folder on the card</li>
                  <li>
                    Verify <span className="font-mono text-accent">{BOARDS[boardId].configFileName}</span> is at the card root
                  </li>
                  <li>Safely eject the SD card</li>
                  <li>Insert card into your saber and power on</li>
                </>
              )}
            </ol>
            {boardId === 'proffie' && (
              <p className="text-ui-xs text-text-muted mt-2 border-t border-border-subtle pt-2">
                Tip: Edit Mode (Fett263) is enabled &mdash; you can fine-tune colors and effects directly on the saber
                using button combinations. Check the Fett263 prop documentation for details.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Info Footer */}
      <p className="text-ui-xs text-text-muted mt-3">
        {boardId === 'proffie_runtime'
          ? outputMethod === 'zip'
            ? 'Downloads a ZIP with presets.ini and an identical presets.tmp. Copy both to your SD card root.'
            : 'Writes presets.ini and an identical presets.tmp directly to your SD card using the File System Access API. Requires Chrome or Edge.'
          : outputMethod === 'zip'
            ? 'Downloads a ZIP file containing the board config and font folder structure. Extract to your SD card.'
            : 'Writes files directly to your SD card using the File System Access API. Requires Chrome or Edge.'}
      </p>
    </div>
  );
}

// ─── Utility Functions ───

function phaseLabel(phase: WritePhase): string {
  switch (phase) {
    case 'selecting':
      return 'Select Directory...';
    case 'detecting':
      return 'Detecting Board...';
    case 'backing_up':
      return 'Backing Up...';
    case 'writing':
      return 'Writing Files...';
    case 'verifying':
      return 'Verifying...';
    default:
      return 'Working...';
  }
}

function statusIcon(type: StatusMessage['type']): string {
  switch (type) {
    case 'success':
      return '\u2713';
    case 'error':
      return '\u2717';
    case 'warning':
      return '\u26A0';
    case 'info':
    default:
      return '\u2022';
  }
}

// ─── Commit Ceremony Strip ───
// Scarif-style physical-slot progression. Five stages mapped to aviation
// colors: green (complete), amber (active), red (error), grey (pending).

const COMMIT_STAGES: Array<{ key: WritePhase | 'prepare'; label: string }> = [
  { key: 'selecting', label: 'Select' },
  { key: 'detecting', label: 'Detect' },
  { key: 'backing_up', label: 'Backup' },
  { key: 'writing', label: 'Write' },
  { key: 'verifying', label: 'Verify' },
];

function stageTone(
  stageKey: WritePhase,
  currentPhase: WritePhase,
): 'complete' | 'active' | 'error' | 'pending' {
  if (currentPhase === 'error') {
    return stageKey === 'verifying' ? 'error' : 'pending';
  }
  if (currentPhase === 'done') return 'complete';
  const order: WritePhase[] = [
    'selecting',
    'detecting',
    'backing_up',
    'writing',
    'verifying',
  ];
  const currentIdx = order.indexOf(currentPhase);
  const stageIdx = order.indexOf(stageKey);
  if (currentIdx < 0 || stageIdx < 0) return 'pending';
  if (stageIdx < currentIdx) return 'complete';
  if (stageIdx === currentIdx) return 'active';
  return 'pending';
}

function CommitCeremonyStrip({
  phase,
  isWorking,
}: {
  phase: WritePhase;
  isWorking: boolean;
}) {
  return (
    <div className="mt-3 bg-bg-surface rounded-panel border border-border-subtle px-3 py-2.5">
      <div className="text-ui-xs uppercase tracking-widest text-text-muted mb-2">
        Commit Sequence
      </div>
      <div className="flex items-center gap-1">
        {COMMIT_STAGES.map((stage, i) => {
          const tone = stageTone(stage.key as WritePhase, phase);
          const tokenVar =
            tone === 'complete'
              ? '--status-ok'
              : tone === 'active'
                ? '--status-warn'
                : tone === 'error'
                  ? '--status-error'
                  : null;
          const glyph =
            tone === 'complete'
              ? '✓'
              : tone === 'active'
                ? '◉'
                : tone === 'error'
                  ? '✕'
                  : '○';
          return (
            <div key={stage.key} className="flex items-center gap-1 flex-1 min-w-0">
              <div
                className={`flex items-center gap-1.5 px-1.5 py-1 rounded border flex-1 min-w-0 transition-colors ${
                  tone === 'active' && isWorking ? 'animate-pulse' : ''
                }`}
                style={
                  tokenVar
                    ? {
                        color: `rgb(var(${tokenVar}))`,
                        borderColor: `rgb(var(${tokenVar}) / 0.4)`,
                        background: `rgb(var(${tokenVar}) / 0.08)`,
                      }
                    : {
                        color: 'rgb(var(--text-muted))',
                        borderColor: 'rgb(var(--border-subtle))',
                      }
                }
                aria-label={`${stage.label}: ${tone}`}
              >
                {/* Keyed on `tone` so React re-mounts the glyph span on
                    stage transitions, triggering the cross-fade
                    keyframe. Hard cuts between glyphs (○ → ◉ → ✓)
                    previously felt like a flicker; the 220ms cross-fade
                    smooths them per UX North Star §7 (stage transitions
                    cross-fade the previous stage's glyph/label rather
                    than hard-cut). */}
                <span
                  key={`glyph-${stage.key}-${tone}`}
                  className="commit-ceremony-glyph shrink-0 text-ui-xs font-mono"
                  aria-hidden="true"
                >
                  {glyph}
                </span>
                <span className="text-ui-xs font-mono uppercase tracking-wider truncate">
                  {stage.label}
                </span>
              </div>
              {i < COMMIT_STAGES.length - 1 && (
                <span
                  className="text-text-muted text-ui-xs shrink-0"
                  aria-hidden="true"
                >
                  ›
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function statusColorStyle(type: StatusMessage['type']): React.CSSProperties {
  const token =
    type === 'success'
      ? '--status-ok'
      : type === 'error'
        ? '--status-error'
        : type === 'warning'
          ? '--status-warn'
          : null;
  if (!token) return {};
  return {
    color: `rgb(var(${token}))`,
    background: `rgb(var(${token}) / 0.1)`,
    borderColor: `rgb(var(${token}) / 0.3)`,
  };
}

// ─── Runtime style chip (proffie_runtime preset rows) ───
//
// Custom-styles mode: fidelity of the runtime verb this preset maps to,
// color-coded like the deliverability chips (green faithful / amber
// approximate / warn colors-only), with the mapping note as the tooltip.
// Factory-styles mode: a muted reminder of which factory slot's style the
// preset will actually play (style=builtin N M is position-indexed).

function RuntimeStyleChip({
  badge,
  position,
}: {
  badge: RuntimeFidelityBadge | null;
  position: number;
}) {
  if (!badge) {
    return (
      <span
        className="block text-ui-xs text-text-muted mt-0.5"
        title={`Your colors and blade style stay on your computer. On the saber this preset plays whatever blade style the firmware has in factory slot ${position + 1} (style=builtin ${position} …).`}
      >
        Plays factory slot {position + 1}&apos;s style
      </span>
    );
  }
  const token =
    badge.tone === 'ok' ? '--status-ok' : badge.tone === 'partial' ? '--accent-warm' : '--status-warn';
  return (
    <span
      className="inline-block mt-0.5 px-1.5 py-0.5 rounded text-ui-xs"
      title={badge.detail}
      style={{
        background: `rgb(var(${token}) / 0.12)`,
        color: `rgb(var(${token}))`,
        border: `1px solid rgb(var(${token}) / 0.3)`,
      }}
    >
      {badge.label}
    </span>
  );
}

// ─── Deliverability Panel ───
//
// "Honest export" — surfaces what will / won't transfer to the saber
// for the currently-selected board, BEFORE the user hits Export. Reads
// the deliverability table from `apps/web/lib/deliverability.ts` so the
// data stays in one place.
//
// Two columns:
//   ✅ "Will transfer" — knobs marked deliverable for this target
//   ⚠ "Won't transfer" — knobs marked dropped-silently or design-reference
//
// Partial / unknown knobs roll up into a third "Partial / lossy" row
// underneath when present.

interface DeliverabilityPanelProps {
  presets: ExportPreset[];
  boardId: BoardId;
  /** Phase C opt-in flag — flips proffie_runtime to the advanced table. */
  runtimeUseAdvancedVerb?: boolean;
}

function DeliverabilityPanel({ presets, boardId, runtimeUseAdvancedVerb }: DeliverabilityPanelProps) {
  // Aggregate across every preset in the bundle: in custom-styles mode the
  // runtime table follows each preset's verb, so a knob only shows as
  // "Transfers" when it transfers for ALL presets (worst case wins).
  const aggregated = useMemo(
    () =>
      getBundleDeliverability(
        presets.map((p) => p.config),
        boardId,
        { runtimeUseAdvancedVerb },
      ),
    [presets, boardId, runtimeUseAdvancedVerb],
  );

  const transfers = aggregated.knobs.filter((k) => k.capability === 'deliverable');
  const doesntTransfer = aggregated.knobs.filter(
    (k) => k.capability === 'dropped-silently' || k.capability === 'design-reference',
  );
  const partial = aggregated.knobs.filter(
    (k) => k.capability === 'partial' || k.capability === 'unknown',
  );

  return (
    <div className="mb-4">
      <label className="block text-ui-sm text-text-muted uppercase tracking-wider mb-1.5">
        What Will Transfer to Your Saber
      </label>
      <div className="bg-black/30 rounded border border-border-subtle p-3 space-y-2">
        {/* Will-transfer column */}
        {transfers.length > 0 && (
          <div>
            <p className="text-ui-xs uppercase tracking-wider mb-1" style={{ color: 'rgb(var(--status-ok))' }}>
              ✓ Transfers
            </p>
            <div className="flex flex-wrap gap-1">
              {transfers.map((k) => (
                <span
                  key={k.knob}
                  className="inline-block px-1.5 py-0.5 rounded text-ui-xs"
                  title={k.reason}
                  style={{
                    background: 'rgb(var(--status-ok) / 0.12)',
                    color: 'rgb(var(--status-ok))',
                    border: '1px solid rgb(var(--status-ok) / 0.3)',
                  }}
                >
                  {humanizeKnob(k.knob)}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Won't-transfer column */}
        {doesntTransfer.length > 0 && (
          <div>
            <p
              className="text-ui-xs uppercase tracking-wider mb-1"
              style={{
                color:
                  aggregated.overall === 'design-only'
                    ? 'rgb(var(--status-info))'
                    : 'rgb(var(--status-warn))',
              }}
            >
              {aggregated.overall === 'design-only' ? '📋 Documented (not flashed)' : '✗ Dropped'}
            </p>
            <div className="flex flex-wrap gap-1">
              {doesntTransfer.map((k) => (
                <span
                  key={k.knob}
                  className="inline-block px-1.5 py-0.5 rounded text-ui-xs"
                  title={k.reason}
                  style={{
                    background:
                      aggregated.overall === 'design-only'
                        ? 'rgb(var(--status-info) / 0.12)'
                        : 'rgb(var(--status-warn) / 0.12)',
                    color:
                      aggregated.overall === 'design-only'
                        ? 'rgb(var(--status-info))'
                        : 'rgb(var(--status-warn))',
                    border:
                      aggregated.overall === 'design-only'
                        ? '1px solid rgb(var(--status-info) / 0.3)'
                        : '1px solid rgb(var(--status-warn) / 0.3)',
                  }}
                >
                  {humanizeKnob(k.knob)}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Partial / lossy column */}
        {partial.length > 0 && (
          <div>
            <p className="text-ui-xs uppercase tracking-wider mb-1" style={{ color: 'rgb(var(--accent-warm))' }}>
              ⚠ Partial / lossy
            </p>
            <div className="flex flex-wrap gap-1">
              {partial.map((k) => (
                <span
                  key={k.knob}
                  className="inline-block px-1.5 py-0.5 rounded text-ui-xs"
                  title={k.reason}
                  style={{
                    background: 'rgb(var(--accent-warm) / 0.12)',
                    color: 'rgb(var(--accent-warm))',
                    border: '1px solid rgb(var(--accent-warm) / 0.3)',
                  }}
                >
                  {humanizeKnob(k.knob)}
                </span>
              ))}
            </div>
          </div>
        )}

        <p className="text-ui-xs text-text-muted pt-1 border-t border-border-subtle">
          Hover any chip to see why. {aggregated.summary}{' '}
          <a
            href="https://github.com/kenkoller/KyberStation/blob/main/docs/research/EMIT_PARSER_AUDIT.md"
            target="_blank"
            rel="noopener noreferrer"
            className="underline text-text-muted hover:text-text-secondary"
          >
            Encoding-contracts audit ↗
          </a>
        </p>
      </div>
    </div>
  );
}
