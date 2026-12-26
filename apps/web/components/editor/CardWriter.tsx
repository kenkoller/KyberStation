'use client';

import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { useWholeDesign } from '@/lib/blades';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { useUIStore } from '@/stores/uiStore';
import { saberChoices, type ChassisConfigSource } from '@/lib/chassisConfig';
import { BoardClashNote } from '@/components/shared/BoardClashNote';
import { CONFIG_FILES, hasExtras } from '@/lib/fontFolderFiles';
import { aboutLeftOut, NAMES_README, type NamesForCard } from '@/lib/namesForCard';
import { NAME_FILE } from '@/lib/spokenNames';
import { useFontExtrasStore } from '@/stores/fontExtrasStore';
import { SaberVolume } from './output/SaberVolume';
import { TapSensitivity } from './output/TapSensitivity';
import { boostConfigColors, COLOR_BOOST_LEVELS, type ColorBoostLevel } from '@/lib/ledColorBoost';
import { primaryFontFolder, resolveExportFont } from '@/lib/fontNames';
import { exportedBladeLeds } from '@/lib/bladeLeds';
import { FLASH_GUIDE_URL, queuedDesigns } from '@/lib/saberPaths';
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
  readFileBytesIfExists,
  listFolderOnCard,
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
  knobsInUse,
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
import { useCommitCeremony, phaseToStage } from '@/hooks/useCommitCeremony';
import { DeckEditor } from './DeckEditor';
import { OpenDesignNote } from './output/OpenDesignNote';
import { propChoice } from '@/lib/propFiles';
import { styleName, styleOf } from '@/lib/designNames';
import { toHex } from '@/lib/ledColor';

// ─── Preset Registry ───
// A short list for the card writer.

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
  /** Start on this board, with the preset list. */
  startOn?: BoardId;
}

const countOf = (n: number) => (n === 1 ? '1 preset' : `${n} presets`);

export function CardWriter({ onlyOpenDesignFor, startOn }: CardWriterProps = {}) {
  const config = useWholeDesign();

  // Board selection — chassis-aware default (see chassisPrefersRuntime)
  const [boardId, setBoardId] = useState<BoardId>(() =>
    onlyOpenDesignFor ?? startOn ?? (chassisPrefersRuntime() ? 'proffie_runtime' : 'proffie'),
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

  const sayLeftOut = useCallback(({ leftOut }: NamesForCard) => {
    const text = aboutLeftOut(leftOut);
    if (text) addStatus({ type: 'warning', text });
  }, [addStatus]);

  const fontsWithExtras = useFontExtrasStore((s) => s.fonts);
  /** Fonts whose settings or screen pictures were changed here. */
  const fontExtras = useMemo(
    () => Object.values(fontsWithExtras).filter(hasExtras),
    [fontsWithExtras],
  );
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
      ...saberChoices(profile),
      editMode,
      ...propChoice(config),
    };
  }, [activeProfileId, profiles, editMode, config]);
  const chassisGuidance = chassis ? getDeliveryGuidance(chassis) : null;
  const runtimeNumBlades: 1 | 2 | 3 | 4 = chassis?.numBlades ?? 1;

  // The saber's list, else the open design (null).
  const resolvedEntries = useMemo(() => {
    if (onlyOpenDesignFor) return null;
    const profile = profiles.find((p) => p.id === activeProfileId);
    return queuedDesigns(profile)?.map((e) => ({ ...e, style: styleOf(e.config) })) ?? null;
  }, [onlyOpenDesignFor, activeProfileId, profiles]);

  const forProffie = boardId === 'proffie' || boardId === 'proffie_runtime';
  /** Folders with the spoken names of the presets, as far as they have one. */
  const nameFolders = useMemo(
    () => [...new Map((resolvedEntries ?? []).flatMap((e) => (e.spokenName ? [[e.spokenName.folder, e.presetName] as const] : [])))],
    [resolvedEntries],
  );

  /** The chosen presets as designed. Exports go through `buildExportPresets`. */
  const listPresets = useCallback((): ExportPreset[] => {
    if (resolvedEntries) {
      return resolvedEntries.map((entry) => ({
        name: entry.presetName,
        config: entry.config,
        fontName: entry.fontName,
        spokenName: entry.spokenName,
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
    return `${count('ok')} close match · ${count('partial')} similar · ${count('warn')} colors only`;
  }, [runtimeBadges]);

  // ─── Pre-export Validation ───

  const validationNotices = useMemo((): ValidationNotice[] => {
    const notices: ValidationNotice[] = [];
    const presets = buildExportPresets();

    // No presets
    if (presets.length === 0) {
      notices.push({
        type: 'error',
        text: 'No presets chosen. Tick your current design below, or add presets to your list first.',
      });
      return notices;
    }

    // LED count mismatch (Proffie default maxLedsPerStrip is 144)
    if (boardId === 'proffie') {
      const maxLeds = exportedBladeLeds(profiles.find((p) => p.id === activeProfileId)) ?? 144;
      for (const preset of presets) {
        if (preset.config.ledCount !== maxLeds) {
          notices.push({
            type: 'warning',
            text: `Your blade has ${preset.config.ledCount} LEDs but your saber is set up for ${maxLeds}. You can change that on the Hardware page.`,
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
          text: 'The sound folders come without sounds. Copy your own sound files into each one afterwards.',
        });
      }
    }

    if (fontExtras.length > 0) {
      const names = fontExtras.map((f) => f.folder).join(', ');
      notices.push(
        boardId === 'proffie' || boardId === 'proffie_runtime'
          ? {
              type: 'info',
              text:
                outputMethod === 'card'
                  ? `The sounds you picked, your sound settings and screen pictures for ${names} go into those font folders if they are on the card. Everything else in the folders stays.`
                  : `The ZIP has the sounds you picked, your sound settings and screen pictures for ${names}. Copy them into those font folders.`,
            }
          : { type: 'warning', text: `The sounds you picked, your sound settings and screen pictures for ${names} are for ProffieOS. They are not in this export.` },
      );
    }

    if (nameFolders.length > 0) {
      const named = presets.filter((p) => p.spokenName).length;
      const some = named < presets.length ? ` ${named} of your ${presets.length} presets ${named === 1 ? 'has' : 'have'} a recording. The others play the sound of their font.` : '';
      notices.push(
        !forProffie
          ? { type: 'warning', text: 'The spoken names of your presets are for Proffie sabers. They are not in this export.' }
          : outputMethod === 'card'
            ? { type: 'info', text: `The spoken names go on the card too, each in a small folder of its own.${some}` }
            : {
                type: 'warning',
                text: `Copy the folders that start with KName to the card too. They hold the spoken names, and the saber says "font directory not found" at a preset when its folder is missing.${some}`,
              },
      );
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
          text: `You have ${presets.length} presets. If your saber came with fewer than that, the presets past its last one show a blank blade.`,
        });
      }
      if (outputMethod === 'zip') {
        notices.push({
          type: 'info',
          text: `The ZIP needs one edit by hand: in BOTH presets.ini and presets.tmp, replace "${PROFFIE_RUNTIME_INSTALL_TIME_PLACEHOLDER}" with the date your saber's software was made. KYBERSTATION_README.txt in the ZIP shows how to find it. "Write to Card" does this for you.`,
        });
      } else if (outputMethod === 'card' && discoveredInstallTime) {
        notices.push({
          type: 'info',
          text: `Found the date of your saber's software on the card (${discoveredInstallTime}). It will be used in the new files.`,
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
        text: `Your customized ${labels} will not reach the saber this way. The list above shows what does.`,
      });
    }

    // Design-reference gate — CFX/GH are visualizer notes, not firmware.
    if (boardId === 'cfx' || boardId === 'golden_harvest') {
      notices.push({
        type: 'info',
        text: 'These are notes, not files your saber can read. Use them to enter your colors and timings in the app that came with your saber.',
      });
    }

    return notices;
  }, [buildExportPresets, boardId, outputMethod, discoveredInstallTime, useAdvancedRuntimeVerb, chassis, fontExtras, nameFolders, forProffie]);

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
    addStatus({ type: 'info', text: `Making the ZIP for ${BOARDS[boardId].label}...` });

    try {
      const blob = await exportMultiPresetZip({
        presets,
        boardId,
        chassis: chassisSource,
        fontExtras,
        onNames: sayLeftOut,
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
      setShowPostExport(true);
      addStatus({
        type: 'success',
        text: `ZIP downloaded with ${countOf(presets.length)} for ${BOARDS[boardId].label}.`,
      });
    } catch (err) {
      setPhase('error');
      addStatus({
        type: 'error',
        text: `Failed to create ZIP: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  }, [buildExportPresets, boardId, addStatus, clearStatus, discoveredInstallTime, runtimeNumBlades, useAdvancedRuntimeVerb, chassisSource, fontExtras, sayLeftOut]);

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
    addStatus({ type: 'info', text: 'Choose your SD card...' });

    let dirHandle: FileSystemDirectoryHandle;
    try {
      dirHandle = await (window as any).showDirectoryPicker({ mode: 'readwrite' });
      dirHandleRef.current = dirHandle;
    } catch {
      setPhase('idle');
      addStatus({ type: 'info', text: 'No card chosen.' });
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
            text: 'Write cancelled. Add missing font folders to the card and try again.',
          });
          return;
        }
        addStatus({
          type: 'warning',
          text: `Proceeding despite ${missing.length} missing font folder(s). Copy them to the card before you turn the saber on.`,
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
    addStatus({ type: 'info', text: 'Looking at what is on the card...' });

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
          text: `Found existing ${source}. Using its software date: ${cardState.installTime}`,
        });
      } else if (cardState.ini.exists || cardState.tmp.exists) {
        addStatus({
          type: 'warning',
          text: "Found presets.ini or presets.tmp, but not the date of your saber's software in them. The saber may ignore the new files.",
        });
      } else {
        addStatus({
          type: 'warning',
          text: 'There is no presets.ini on this card, so the saber may ignore the new files. Turn the saber on once with this card in it, so it makes one, then try again.',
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
          text: `This looks like a card for: ${BOARDS[detected.boardId].label} (${detected.confidence} confidence).`,
        });

        if (detected.boardId !== boardId) {
          addStatus({
            type: 'warning',
            text: `The card looks like one for ${BOARDS[detected.boardId].label}, but you chose ${BOARDS[boardId].label}.`,
          });
        }

        // List existing presets
        const existing = await listExistingPresets(dirHandle, detected.boardId);
        setExistingPresets(existing);
        if (existing.length > 0) {
          addStatus({
            type: 'info',
            text: `Found ${countOf(existing.length)} on the card: ${existing.map((p) => p.name).join(', ')}`,
          });
        }
      } else {
        addStatus({ type: 'info', text: 'No saber files on this card yet.' });
      }

      setProgress(25);

      // Step 3: Build the files. Same content as the ZIP path. Done before
      // the backup, which needs to know what is about to be replaced.
      const blob = await exportMultiPresetZip({
        presets,
        boardId,
        chassis: chassisSource,
        foldersOnCard,
        fontExtras,
        readFromCard: (path) => readFileBytesIfExists(dirHandle, path),
        listOnCard: (folder) => listFolderOnCard(dirHandle, folder),
        onNames: sayLeftOut,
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
      addStatus({ type: 'info', text: `Writing the files for ${BOARDS[boardId].label}...` });
      setProgress(60);

      // Same files as the ZIP path — for proffie_runtime that is
      // presets.ini + the byte-identical presets.tmp + the README.
      const writeResult = await writeZipEntriesToDirectory(zip, dirHandle, (done, total) => {
        setProgress(60 + Math.round((done / total) * 25));
      }, foldersOnCard);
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
              text: `Verification warning: ${name} does not match the new preset list. Re-run Write to Card (or copy both files from a ZIP export) before you turn the saber on.`,
            });
          }
        }
      } else {
        // Xenopixel keeps its settings in folders: set/config.ini and N/fontconfig.ini.
        const settings = configEntry
          ? [configEntry]
          : Object.values(zip.files).filter((entry) => !entry.dir && entry.name.endsWith('.ini'));
        for (const entry of settings) {
          const verified = await verifyFileContents(dirHandle, entry.name, await entry.async('string'));
          addStatus(
            verified
              ? { type: 'success', text: `Verified ${entry.name} matches expected content.` }
              : { type: 'warning', text: `Verification warning: ${entry.name} contents may not match.` },
          );
        }
      }

      // Sounds, sound settings and screen pictures in the font folders.
      if (boardId === 'proffie' || boardId === 'proffie_runtime') {
        const inFonts = Object.values(zip.files).filter(
          (entry) => !entry.dir && (CONFIG_FILES.some((f) => entry.name.endsWith(`/${f}`)) || /\.(bmp|wav)$/i.test(entry.name)),
        );
        for (const entry of inFonts) {
          const verified = await verifyFileContents(dirHandle, entry.name, await entry.async('uint8array'));
          addStatus(
            verified
              ? { type: 'success', text: `Verified ${entry.name}.` }
              : { type: 'warning', text: `${entry.name} is not on the card as it should be. Write to the card again.` },
          );
        }
      }

      setProgress(100);
      setPhase('done');
      setShowPostExport(true);
      addStatus({
        type: 'success',
        text: `The card is ready: ${countOf(presets.length)} for ${BOARDS[boardId].label}.`,
      });
    } catch (err) {
      setPhase('error');
      addStatus({
        type: 'error',
        text: `Write failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  }, [buildExportPresets, boardId, autoBackup, addStatus, clearStatus, runtimeNumBlades, useAdvancedRuntimeVerb, chassisSource, fontExtras, sayLeftOut]);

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
  const currentPresetColor = toHex({ r, g, b });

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
      {/* Target Board Selector */}
      <div className="mb-4">
        <label htmlFor="card-writer-board" className="block text-ui-sm text-text-muted mb-1.5">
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
              Files:{' '}
              <span className="text-text-secondary">
                {RUNTIME_PRESETS_INI} + {RUNTIME_PRESETS_TMP}
              </span>
            </>
          ) : (
            <>
              File: <span className="text-text-secondary">{BOARDS[boardId].configFileName}</span>
              {boardId === 'proffie' && ", the settings file your saber's software is built from"}
            </>
          )}
        </p>
        {chassis && chassisGuidance && boardId === 'proffie_runtime' &&
          chassis.recommendedDelivery === 'runtime-presets' && (
            <p className="text-ui-xs text-text-secondary mt-1">
              Picked for your {chassis.vendor} {chassis.model}. {chassisGuidance.summary}
            </p>
          )}
        {(boardId === 'proffie' || boardId === 'proffie_runtime') && <BoardClashNote className="mt-2" />}
        {chassis && chassisGuidance?.flashKnownToFail && boardId === 'proffie' && (
          <p role="alert" className="text-ui-xs mt-1" style={{ color: 'rgb(var(--status-error))' }}>
            Your {chassis.vendor} {chassis.model} doesn&apos;t start with custom firmware, so a
            config.h export won&apos;t run on it. Choose {BOARDS.proffie_runtime.label} instead.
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
          <label className="block text-ui-sm text-text-muted mb-1.5">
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
                  Only preset names, order and sound fonts change: your colors and blade style stay on
                  your computer. Each preset gets the factory style at the same list position, so a name can land on a different factory blade.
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
                  Uses the closest style your saber already knows (solid, gradient, unstable, fire,
                  sound-reactive or rainbow) in your colors and timing. Each preset below shows how close
                  it gets. Some shops turn these styles off; if yours did, the blade won&apos;t change.
                </span>
              </div>
            </label>
          </div>
        </div>
      )}

      {/* Preset Selector */}
      <div className="mb-4">
        <label className="block text-ui-sm text-text-muted mb-1.5">
          Presets to Include
        </label>
        {resolvedEntries ? (
          <div className="bg-bg-surface rounded-panel border border-border-subtle p-2 space-y-1">
            {resolvedEntries.map((entry, i) => {
              const { r, g, b } = boostConfigColors(entry.config, colorBoost).baseColor;
              const entryHex = toHex({ r, g, b });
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
                    {styleName(entry.style)}
                  </span>
                </div>
              );
            })}
            <p className="text-ui-xs text-accent mt-1 px-2">
              {resolvedEntries.length === 1 ? '1 preset' : `${resolvedEntries.length} presets, in this order,`} from {activeProfileId ? 'your saber’s list' : 'your list'}
            </p>
            <div className="px-2">
              <OpenDesignNote list={resolvedEntries} />
            </div>
            {runtimeFidelityTally && (
              <p className="text-ui-xs text-text-muted px-2">
                {runtimeFidelityTally}. Point at a label for details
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
                aria-label="Include the open design"
                className="accent-accent w-3.5 h-3.5"
              />
              <div
                className="w-3 h-3 rounded-sm shrink-0"
                style={{ backgroundColor: currentPresetColor }}
              />
              <div className="flex-1 min-w-0">
                <span className="text-ui-xs text-text-primary truncate block">
                  {config.name ?? 'Your design'}
                </span>
                <span className="text-ui-xs text-text-muted">
                  {styleOf(config)}
                </span>
                {boardId === 'proffie_runtime' && selectedPresets.has('current') && (
                  <RuntimeStyleChip badge={runtimeBadges?.[0] ?? null} position={0} />
                )}
              </div>
            </label>
            <p className="text-ui-xs text-text-muted mt-1 px-2">
              {selectedPresets.size === 0 ? 'Nothing chosen yet.' : 'Only the design you have open.'} To put several on the card, press Add to saber, at the bottom of the editor, for each one.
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
          className="block text-ui-sm text-text-muted mb-1.5"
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
            : 'Makes colors deeper on the saber than on this screen, for a tube or an eye that washes them out. Whites stay white, and your saved designs do not change.'}
        </p>
      </div>

      {boardId === 'proffie' && (
        <div className="mb-4">
          <SaberVolume id="volume-card" />
          <div className="mt-4">
            <TapSensitivity id="tap-force-card" />
          </div>
        </div>
      )}

      {/* Output Files Preview — runtime path emits presets.ini + an
          identical presets.tmp (never one without the other) */}
      <div className="mb-4">
        <label className="block text-ui-sm text-text-muted mb-1.5">
          {boardId === 'proffie_runtime' ? 'Files' : 'Files and sound folders'}
        </label>
        <div className="bg-black/30 rounded border border-border-subtle p-3">
          {boardId === 'proffie_runtime' ? (
            <div className="space-y-1 text-ui-sm font-mono">
              <div className="flex items-center gap-2">
                <span className="text-text-muted">/</span>
                <span className="text-accent">{RUNTIME_PRESETS_INI}</span>
                <span className="text-text-muted">your presets</span>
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
              <NameFolders folders={nameFolders} inZip={outputMethod === 'zip'} />
              <p className="text-ui-xs text-text-muted mt-2 px-1 font-sans">
                Both preset files go on the top level of the SD card. The saber can
                read either one, so both must be the same. Otherwise an old copy
                could bring your previous presets back.
              </p>
              <p className="text-ui-xs text-text-muted mt-1 px-1 font-sans">
                {nameFolders.length > 0
                  ? 'There are no other sound folders, because the sounds are already on your saber’s card.'
                  : 'There are no sound folders, because the sounds are already on your saber’s card.'}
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
                  {exportPresets.map((p, i) => (
                    <div key={p.id} className="flex items-center gap-2 text-ui-sm font-mono">
                      <span className="text-text-muted">/</span>
                      <span className="text-text-secondary">
                        {boardId === 'xenopixel' ? `${i + 1}/${BOARDS.xenopixel.configFileName}` : `${p.name}/`}
                      </span>
                      <span className="text-text-muted">{boardId === 'xenopixel' ? p.name : 'sound folder'}</span>
                    </div>
                  ))}
                  {forProffie && <NameFolders folders={nameFolders} inZip={outputMethod === 'zip'} />}
                  <div className="flex items-center gap-2 text-ui-sm font-mono mt-1 pt-1 border-t border-border-subtle">
                    <span className="text-text-muted">/</span>
                    <span className="text-accent">
                      {boardId === 'xenopixel' ? 'set/config.ini' : BOARDS[boardId].configFileName}
                    </span>
                  </div>
                </div>
              );
            })()
          )}
        </div>
      </div>

      {/* Output Method */}
      <div className="mb-4">
        <label className="block text-ui-sm text-text-muted mb-1.5">
          How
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
                : 'This browser cannot write to SD cards. Use Chrome or Edge on a computer.'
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
              aria-label="Back up the files on the card first"
              className="accent-accent w-3.5 h-3.5"
            />
            <span className="text-ui-xs text-text-secondary">
              Back up the files on the card before replacing them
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
          <h4 className="text-ui-xs text-text-muted mb-2">
            Summary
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
                <span className="text-text-muted">config.h size, about</span>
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
                  <span className="text-text-muted block mb-1">Files (top level of the card):</span>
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
                    {nameFolders.length > 0
                      ? 'And the folders with the spoken names. The saber already has its other sounds.'
                      : 'No sound folders: the saber already has its sounds.'}
                  </span>
                </div>
              </>
            ) : (
              <div className="flex justify-between">
                <span className="text-text-muted">Change colors on the saber</span>
                <span
                  className="font-medium"
                  style={{
                    color: configSummary.editModeEnabled
                      ? 'rgb(var(--status-ok))'
                      : 'rgb(var(--text-muted))',
                  }}
                >
                  {configSummary.editModeEnabled ? 'On' : 'Off'}
                </span>
              </div>
            )}
            {boardId !== 'proffie_runtime' && configSummary.fontFolders.length > 0 && (
              <div className="mt-1.5 pt-1.5 border-t border-border-subtle">
                <span className="text-text-muted block mb-1">Sound folders:</span>
                <div className="flex flex-wrap gap-1">
                  {configSummary.fontFolders.map((folder, i) => (
                    <span
                      key={i}
                      className="inline-block px-1.5 py-0.5 rounded bg-bg-primary/50 text-text-secondary font-mono text-ui-xs"
                    >
                      {boardId === 'xenopixel' ? i + 1 : folder}/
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
        className={`w-full min-h-11 rounded text-ui-sm font-semibold transition-colors border ${
          canWrite
            ? 'bg-accent border-transparent text-bg-deep hover:bg-accent/90'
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
          <h4 className="text-ui-sm text-text-muted mb-1.5">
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
        <div className="mt-3 bg-bg-surface rounded-panel border border-accent-border overflow-hidden">
          <button
            onClick={() => setShowPostExport((prev) => !prev)}
            className="w-full flex items-center justify-between px-3 py-2 text-ui-xs font-medium text-accent
              hover:bg-accent-dim transition-colors"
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
                    <span className="font-mono text-accent">{RUNTIME_PRESETS_TMP}</span>, fill in the{' '}
                    <span className="font-mono">installed=</span> line (see KYBERSTATION_README.txt)
                  </li>
                  <li>Copy both files to the top level of the SD card, replacing the old ones</li>
                  {nameFolders.length > 0 && COPY_NAMES}
                  <li>Safely eject the SD card</li>
                  <li>Put it back and turn the saber on</li>
                </>
              ) : boardId === 'proffie_runtime' ? (
                <>
                  <li>Safely eject the SD card</li>
                  <li>
                    Put it back and turn the saber on. It reads the new{' '}
                    <span className="font-mono text-accent">{RUNTIME_PRESETS_INI}</span> (
                    <span className="font-mono">{RUNTIME_PRESETS_TMP}</span> is an identical copy)
                  </li>
                  {autoBackup && (
                    <li>
                      To go back, rename the <span className="font-mono">presets_backup_…</span> files on
                      the card back to presets.ini / presets.tmp
                    </li>
                  )}
                </>
              ) : boardId === 'proffie' ? (
                <>
                  <li>
                    On its own, <span className="font-mono text-accent">config.h</span> changes nothing on the
                    saber. Back up your saber, then build its software with this file.{' '}
                    <a href={FLASH_GUIDE_URL} target="_blank" rel="noreferrer" className="text-accent underline">
                      The guide shows how
                    </a>
                  </li>
                  <li>
                    Put the result on the saber. Use the file ending in .dfu, never the .iap one next to it
                  </li>
                  <li>Copy your sound files into each sound folder on the SD card</li>
                  {nameFolders.length > 0 && outputMethod === 'zip' && COPY_NAMES}
                </>
              ) : boardId === 'cfx' || boardId === 'golden_harvest' ? (
                <li>Open the notes and enter the values in the app that came with your saber</li>
              ) : outputMethod === 'zip' ? (
                <>
                  <li>Unpack the ZIP onto the top level of your SD card</li>
                  <li>Copy your sound files into each sound folder</li>
                  <li>
                    Check that the set folder and the numbered folders are at the top level
                  </li>
                  <li>Insert card into your saber and power on</li>
                </>
              ) : (
                <>
                  <li>Copy your sound files into each sound folder on the card</li>
                  <li>
                    Check that the set folder and the numbered folders are at the top level
                  </li>
                  <li>Safely eject the SD card</li>
                  <li>Insert card into your saber and power on</li>
                </>
              )}
            </ol>
            {configSummary.editModeEnabled && (
              <p className="text-ui-xs text-text-muted mt-2 border-t border-border-subtle pt-2">
                Tip: with this file you can also change colors on the saber itself, using its buttons. Fett263&apos;s
                button guide shows how.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Info Footer */}
      <p className="text-ui-xs text-text-muted mt-3">
        {boardId === 'proffie_runtime'
          ? outputMethod === 'zip'
            ? 'Downloads a ZIP with presets.ini and an identical presets.tmp. Copy both to the top level of your SD card.'
            : 'Writes presets.ini and an identical presets.tmp to your SD card. Needs Chrome or Edge on a computer.'
          : outputMethod === 'zip'
            ? 'Downloads a ZIP with the files and empty sound folders.'
            : 'Writes the files to your SD card. Needs Chrome or Edge on a computer.'}
      </p>
      {profiles.find((p) => p.id === activeProfileId)?.softwareBuilt && (
        <p className="text-ui-xs text-text-muted mt-2">
          Is the card in your saber? With the software from here, the saber keeps it to itself. On the page Step by step,
          connect the saber and press “Open its card on this computer”.
        </p>
      )}
    </div>
  );
}

const COPY_NAMES = (
  <li>
    Copy every folder that starts with <span className="font-mono">KName</span> to the top level of the SD card. They hold the
    spoken names of your presets
  </li>
);

/** The folders with the spoken names, in the list of files. */
function NameFolders({ folders, inZip }: { folders: ReadonlyArray<readonly [folder: string, name: string]>; inZip: boolean }) {
  if (folders.length === 0) return null;
  return (
    <>
      {folders.map(([folder, name]) => (
        <div key={folder} className="flex items-center gap-2 text-ui-sm font-mono">
          <span className="text-text-muted">/</span>
          <span className="text-text-secondary">{folder}/{NAME_FILE}</span>
          <span className="min-w-0 truncate text-text-muted">says {name}</span>
        </div>
      ))}
      {inZip && (
        <div className="flex items-center gap-2 text-ui-sm font-mono">
          <span className="text-text-muted">/</span>
          <span className="text-text-secondary">{NAMES_README}</span>
          <span className="text-text-muted">which folder is which</span>
        </div>
      )}
    </>
  );
}

// ─── Utility Functions ───

function phaseLabel(phase: WritePhase): string {
  switch (phase) {
    case 'selecting':
      return 'Choose the card...';
    case 'detecting':
      return 'Reading the card...';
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
      <div className="text-ui-xs text-text-muted mb-2">
        Progress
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
                        borderColor: 'var(--border-subtle)',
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
                <span className="text-ui-xs truncate">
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
        title={`Your colors and blade style stay on your computer. On the saber this preset plays factory style number ${position + 1}.`}
      >
        Plays factory style {position + 1}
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
  /** "Use my colors and blade style" is on. */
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

  const inUse = useMemo(() => knobsInUse(aggregated, presets.map((p) => p.config)), [aggregated, presets]);
  const transfers = inUse.filter((k) => k.capability === 'deliverable');
  const doesntTransfer = inUse.filter(
    (k) => k.capability === 'dropped-silently' || k.capability === 'design-reference',
  );
  const partial = inUse.filter(
    (k) => k.capability === 'partial' || k.capability === 'unknown',
  );

  return (
    <div className="mb-4">
      <label className="block text-ui-sm text-text-muted mb-1.5">
        What reaches your saber
      </label>
      <div className="bg-black/30 rounded border border-border-subtle p-3 space-y-2">
        {/* Will-transfer column */}
        {transfers.length > 0 && (
          <div>
            <p className="text-ui-xs mb-1" style={{ color: 'rgb(var(--status-ok))' }}>
              ✓ Carries over
            </p>
            <div className="flex flex-wrap gap-1">
              {transfers.map((k) => (
                <span
                  key={k.knob}
                  className="inline-block px-1.5 py-0.5 rounded text-ui-xs"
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
              className="text-ui-xs mb-1"
              style={{
                color:
                  aggregated.overall === 'design-only'
                    ? 'rgb(var(--status-info))'
                    : 'rgb(var(--status-warn))',
              }}
            >
              {aggregated.overall === 'design-only' ? 'Written down as notes' : '✗ Left out'}
            </p>
            <div className="flex flex-wrap gap-1">
              {doesntTransfer.map((k) => (
                <span
                  key={k.knob}
                  className="inline-block px-1.5 py-0.5 rounded text-ui-xs"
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
            <p className="text-ui-xs mb-1" style={{ color: 'rgb(var(--accent-warm))' }}>
              ⚠ Partly
            </p>
            <div className="flex flex-wrap gap-1">
              {partial.map((k) => (
                <span
                  key={k.knob}
                  className="inline-block px-1.5 py-0.5 rounded text-ui-xs"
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

        <p className="text-ui-xs text-text-muted pt-1 border-t border-border-subtle">{aggregated.summary}</p>
        <details className="text-ui-xs text-text-secondary">
          <summary className="min-h-6 cursor-pointer text-accent">Why, one by one</summary>
          <dl className="mt-1 space-y-1">
            {[...doesntTransfer, ...partial, ...transfers].map((k) => (
              <div key={k.knob}>
                <dt className="inline text-text-primary">{humanizeKnob(k.knob)}: </dt>
                <dd className="inline">{k.reason}</dd>
              </div>
            ))}
          </dl>
        </details>
      </div>
    </div>
  );
}
