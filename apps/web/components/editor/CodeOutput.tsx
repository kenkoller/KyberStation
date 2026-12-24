'use client';
import { useMemo, useCallback, useState, useRef } from 'react';
import { editorShareUrl } from '@/lib/basePath';
import { buildChassisConfigFile, configPreset, propOptions, saberChoices } from '@/lib/chassisConfig';
import { DEFAULT_VOLUME } from '@/lib/saberVolume';
import { propChoice, resolveProp } from '@/lib/propFiles';
import { byId as hardwareProfileById } from '@kyberstation/hardware-profiles';
import { DEFAULT_TAP_THRESHOLD } from '@/lib/tapSensitivity';
import { SaberVolume } from './output/SaberVolume';
import { TapSensitivity } from './output/TapSensitivity';
import { useQueuedDesigns } from '@/hooks/useQueuedDesigns';
import { resolveExportFont } from '@/lib/fontNames';
import { playUISound } from '@/lib/uiSounds';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import {
  generateStyleCode,
  buildConfigFile,
  designComment,
  readDesigns,
  parseStyleCode,
  reconstructConfig,
} from '@kyberstation/codegen';
import type { ReconstructedConfig } from '@kyberstation/codegen';
import {
  useChassisPickerStore,
} from '@/stores/chassisPickerStore';
import { useEngineOnlyWarningStore } from '@/stores/engineOnlyWarningStore';
import { CUSTOM_PASTE_PROFILE_ID } from '@/components/layout/ChassisPicker';
import { ENGINE_ONLY_STYLE_IDS as ENGINE_ONLY_STYLE_IDS_LIST } from '@/lib/engineOnlyStyles';
import type { BladeConfig } from '@kyberstation/engine';
import { downloadConfigAsFile, readConfigFromFile } from '@/lib/bladeConfigIO';
import { encodeGlyphFromConfig } from '@/lib/sharePack/kyberGlyph';
import { generateQRDataUrl, downloadQR } from '@/lib/qrCode';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { ErrorState } from '@/components/shared/ErrorState';
import { FilenameReveal } from '@/hooks/useFilenameReveal';
import { toast } from '@/lib/toastManager';
import { ImportStatusBanner } from './ImportStatusBanner';
import {
  detectConfigShape,
  extractFirstStylePtr,
  extractPresets,
  styleOnly,
  type ConfigShape,
} from '@/lib/import/configShapeDetect';
import { honestConfidence } from '@/lib/import/importCoverage';
import { savedDesignFor } from '@/lib/import/savedDesign';
import { useUserPresetStore } from '@/stores/userPresetStore';
import { ignitionName, retractionName, styleName } from '@/lib/designNames';

/**
 * Map a `ReconstructedConfig` (output of `reconstructConfig`) into a full
 * `BladeConfig` suitable for `loadPreset`. Previously the Apply button
 * inlined this conversion but only passed the base 11 fields — dropping
 * spatial lockup, spatial blast, Preon, and extended colours silently on
 * import round-trip. Centralising + widening here means a single file edit
 * whenever BladeConfig gains a new field the reconstructor recovers.
 *
 * **Import preservation (Phase 2B, 2026-05-02):** when `rawCode` is
 * supplied, the BladeConfig also carries `importedRawCode` /
 * `importedAt` / `importedSource` fields. The codegen export path
 * detects these and re-emits `rawCode` verbatim instead of regenerating
 * from BladeConfig — the only way a Fett263 OS7 import can survive the
 * round-trip without losing templates KyberStation's reconstructor
 * doesn't recognize. The "Convert to Native" button in the OUTPUT
 * panel's import banner strips these fields when the user is ready to
 * trade fidelity for full editability.
 */
export function applyReconstructedConfig(
  cppResult: ReconstructedConfig,
  ledCount: number,
  rawCode?: string,
  source?: string,
): BladeConfig {
  const trimmedRaw = rawCode?.trim() ?? '';
  const hasRawCode = trimmedRaw.length > 0;
  return {
    baseColor: cppResult.baseColor ?? { r: 0, g: 0, b: 255 },
    clashColor: cppResult.clashColor ?? { r: 255, g: 255, b: 255 },
    blastColor: cppResult.blastColor ?? { r: 255, g: 255, b: 255 },
    lockupColor: cppResult.lockupColor ?? { r: 255, g: 255, b: 255 },
    // Extended effect colours — recovered by container resolution.
    dragColor: cppResult.dragColor,
    lightningColor: cppResult.lightningColor,
    meltColor: cppResult.meltColor,
    style: cppResult.style ?? 'stable',
    ignition: cppResult.ignition ?? 'standard',
    retraction: cppResult.retraction ?? 'standard',
    ignitionMs: cppResult.ignitionMs ?? 300,
    retractionMs: cppResult.retractionMs ?? 800,
    ignitionEasing: cppResult.ignitionEasing,
    retractionEasing: cppResult.retractionEasing,
    ignitionCurve: cppResult.ignitionCurve,
    retractionCurve: cppResult.retractionCurve,
    // Spatial effects (Edit Mode).
    lockupPosition: cppResult.lockupPosition,
    lockupRadius: cppResult.lockupRadius,
    blastPosition: cppResult.blastPosition,
    blastRadius: cppResult.blastRadius,
    dragPosition: cppResult.dragPosition,
    dragRadius: cppResult.dragRadius,
    meltPosition: cppResult.meltPosition,
    meltRadius: cppResult.meltRadius,
    stabPosition: cppResult.stabPosition,
    stabRadius: cppResult.stabRadius,
    // Preon — pre-ignition flash.
    preonEnabled: cppResult.preonEnabled,
    preonColor: cppResult.preonColor,
    preonMs: cppResult.preonMs,
    shimmer: cppResult.shimmer ?? 0,
    ledCount: ledCount || 144,
    // Sprint 5C plumbing (2026-05-03): surface alternate-phase colors +
    // detected effect ids on the BladeConfig so ImportStatusBanner can
    // show a summary chip-line. Only attach when non-empty so configs
    // without a ColorChange wrapper / EFFECT_* layers don't carry
    // empty arrays through the persistence pipeline.
    ...(cppResult.altPhaseColors && cppResult.altPhaseColors.length > 0
      ? { altPhaseColors: cppResult.altPhaseColors }
      : {}),
    ...(cppResult.detectedEffectIds && cppResult.detectedEffectIds.length > 0
      ? { detectedEffectIds: cppResult.detectedEffectIds }
      : {}),
    ...(hasRawCode
      ? {
          importedRawCode: trimmedRaw,
          importedAt: Date.now(),
          importedSource: source ?? 'Pasted ProffieOS C++',
        }
      : {}),
  };
}

/**
 * Build a pre-filled GitHub "new issue" URL for the
 * `import_failure.md` template. Snippet is truncated when the encoded
 * URL would exceed GitHub's 8KB limit so the link always works.
 *
 * Sprint 5F (Chip #6): one-click path from "this didn't import
 * cleanly" → a fully-formed bug report with diagnostics, OS, browser,
 * and the offending code. Closes the community-validation loop given
 * KyberStation can't do owner-side cross-OS / cross-board hardware
 * validation.
 */
export function buildImportFailureIssueUrl(params: {
  snippet: string;
  warnings: string[];
  errors: string[];
  confidence: number | undefined;
  userAgent: string;
}): string {
  // GitHub URL practical limit is ~8KB. Reserve ~1KB for the
  // template + scaffolding; truncate snippet if it'd push us over.
  const SNIPPET_BUDGET = 6000;
  const trimmedSnippet =
    params.snippet.length > SNIPPET_BUDGET
      ? params.snippet.slice(0, SNIPPET_BUDGET) +
        `\n... (truncated; ${params.snippet.length - SNIPPET_BUDGET} chars omitted)`
      : params.snippet;

  // Pull the first ~3 unique unknown-template warnings to surface in
  // the issue body without overwhelming the form.
  const unknownTemplates = Array.from(
    new Set(
      params.warnings
        .filter((w) => w.startsWith('Unknown template'))
        .map((w) => w.match(/Unknown template "([^"]+)"/)?.[1])
        .filter((t): t is string => typeof t === 'string'),
    ),
  ).slice(0, 5);

  const errorsBlock =
    params.errors.length > 0
      ? `**Parse errors**:\n\n\`\`\`\n${params.errors.join('\n')}\n\`\`\`\n\n`
      : '';

  const warningsLine =
    params.warnings.length === 0
      ? 'none'
      : `${params.warnings.length}${
          unknownTemplates.length > 0
            ? ` (unique unknown templates: ${unknownTemplates.join(', ')})`
            : ''
        }`;

  const confidenceLine =
    typeof params.confidence === 'number'
      ? `**Reconstruction confidence**: ${params.confidence.toFixed(2)}\n`
      : '';

  const body = [
    '<!-- Pre-filled by KyberStation\'s import banner. Add any extra context below; the structured fields will be filled from the template when the form opens. -->',
    '',
    `## What happened`,
    '',
    'My pasted ProffieOS code didn\'t import cleanly into KyberStation. See diagnostics below.',
    '',
    '## The failing snippet',
    '',
    '```cpp',
    trimmedSnippet,
    '```',
    '',
    '## KyberStation diagnostics',
    '',
    `**Parse warnings**: ${warningsLine}`,
    confidenceLine,
    errorsBlock,
    '## Environment',
    '',
    `**User agent**: \`${params.userAgent.slice(0, 200)}\``,
    '',
    '## Anything else',
    '',
    '<!-- Add any extra context here. -->',
  ]
    .filter(Boolean)
    .join('\n');

  const params_ = new URLSearchParams({
    template: 'import_failure.md',
    title: 'Import failed: ',
    body,
  });

  return `https://github.com/kenkoller/KyberStation/issues/new?${params_.toString()}`;
}

/** Maps user-facing board names to Proffie config board IDs */
const PROFFIE_BOARD_MAP: Record<string, 'proffieboard_v2' | 'proffieboard_v3'> = {
  'Proffie V3': 'proffieboard_v3',
  'Proffie V2': 'proffieboard_v2',
  'Proffie Lite': 'proffieboard_v2',
  'Proffie Clone': 'proffieboard_v2',
};

/** Boards that support some form of code/config generation */
const BOARDS_WITH_CODEGEN = new Set([
  ...Object.keys(PROFFIE_BOARD_MAP),
  'CFX', 'GH V4', 'GH V3', 'Xenopixel V3', 'Xenopixel V2',
]);

/**
 * Engine styles with no ProffieOS codegen handler. Loaded from
 * `@/lib/engineOnlyStyles` so the canonical list lives next to the
 * parity test that auto-discovers + asserts it
 * (`apps/web/tests/engineStyleParity.test.ts`).
 *
 * Kept as a `Set` here for O(1) lookup inside `handleDownload`.
 */
const ENGINE_ONLY_STYLE_IDS = new Set<string>(ENGINE_ONLY_STYLE_IDS_LIST);

const NO_PRESETS: ReturnType<typeof useQueuedDesigns> = [];

export function CodeOutput() {
  const config = useBladeStore((s) => s.config);
  const loadPreset = useBladeStore((s) => s.loadPreset);
  const savePreset = useUserPresetStore((s) => s.savePreset);
  const queue = useQueuedDesigns();
  /** Show only the open design, although there are presets for a whole file. */
  const [onlyOpen, setOnlyOpen] = useState(false);
  const presetListEntries = onlyOpen ? NO_PRESETS : queue;
  const activeProfile = useSaberProfileStore((s) => s.getActiveProfile());
  const profileBoard = activeProfile?.boardType ?? 'Proffie V3';
  const proffieBoardType = PROFFIE_BOARD_MAP[profileBoard] ?? 'proffieboard_v3';
  const isProffie = profileBoard in PROFFIE_BOARD_MAP;
  const hasCodegen = BOARDS_WITH_CODEGEN.has(profileBoard);
  const [copied, setCopied] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  // Edit Mode moved from local useState to the shared uiStore so the blade
  // canvas can also toggle it (see Phase 5). Legacy behaviour preserved: the
  // existing "Fett263 Edit Mode" checkbox in this panel still controls the
  // same flag.
  const editMode = useUIStore((s) => s.editMode);
  const setEditMode = useUIStore((s) => s.setEditMode);
  const setRecentImportBatch = useUIStore((s) => s.setRecentImportBatch);
  const [showCppImport, setShowCppImport] = useState(false);
  const [cppInput, setCppInput] = useState('');
  const [cppResult, setCppResult] = useState<ReconstructedConfig | null>(null);
  const [cppErrors, setCppErrors] = useState<string[]>([]);
  const [cppWarnings, setCppWarnings] = useState<string[]>([]);
  const [cppDesign, setCppDesign] = useState<BladeConfig | null>(null);
  const [cppConfigShape, setCppConfigShape] = useState<ConfigShape | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isMultiPreset = presetListEntries.length > 0;

  const hardwareProfileId = activeProfile?.hardwareProfileId;
  const customPasteConfig = activeProfile?.customPasteConfig;
  const tapThresholdG = activeProfile?.tapThresholdG;

  const code = useMemo(() => {
    try {
      if (presetListEntries.length > 0) {
        // Generate full config.h with all presets from the list
        const presets = presetListEntries.map(({ config: design, fontName, presetName }, i) =>
          configPreset(design, { fontName: resolveExportFont(fontName, i).configName, presetName }, editMode),
        );

        const chassisConfig = buildChassisConfigFile(
          { ...saberChoices(activeProfile), editMode, ...propChoice(config) },
          presets,
        );
        if (chassisConfig !== null) return chassisConfig;

        // Fallback path — no HardwareProfile assigned. Preserves the
        // pre-v0.17 hardcoded defaults so users who haven't yet picked
        // a chassis still see a config in the panel (export-time guard
        // in `handleDownload` blocks actual download until they pick).
        const prop = propOptions({ ...propChoice(config), screen: activeProfile?.hasScreen }, undefined, editMode);

        return buildConfigFile({
          boardType: proffieBoardType,
          numBlades: 1,
          numButtons: 2,
          volume: activeProfile?.volume ?? DEFAULT_VOLUME,
          clashThresholdG: tapThresholdG ?? DEFAULT_TAP_THRESHOLD,
          maxClashStrength: 200,
          ...prop,
          fett263Defines: ['MOTION_TIMEOUT 60 * 15 * 1000', ...(prop.fett263Defines ?? [])],
          presets,
          bladeConfig: [
            {
              type: 'ws281x',
              ledCount: config.ledCount || 144,
              pin: 'bladePin',
              colorOrder: 'Color8::GRB',
              powerPins: ['bladePowerPin2', 'bladePowerPin3'],
            },
          ],
        });
      }
      const styleCode = generateStyleCode(config, { comments: true, editMode });
      const design = designComment(config, styleCode);
      return design ? `${styleCode}\n\n${design}\n` : styleCode;
    } catch {
      return '// This design could not be turned into code. Undo your last change.';
    }
  }, [config, presetListEntries, editMode, proffieBoardType, activeProfile, tapThresholdG]);

  const exportedProp = useMemo(
    () => resolveProp(propChoice(config), hardwareProfileId ? hardwareProfileById(hardwareProfileId) : undefined),
    [config, hardwareProfileId],
  );
  const hasEditMode = hardwareProfileId === CUSTOM_PASTE_PROFILE_ID || exportedProp.prop?.id === 'fett263';
  const ownDefines =
    hardwareProfileId === CUSTOM_PASTE_PROFILE_ID ? [] : exportedProp.defines.filter((d) => !exportedProp.setup.includes(d));

  const lines = useMemo(() => code.split('\n'), [code]);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code);
      playUISound('copy');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = code;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      playUISound('copy');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [code]);

  const openChassisPicker = useChassisPickerStore((s) => s.open);
  const requestEngineOnlyWarning = useEngineOnlyWarningStore((s) => s.request);

  const handleDownload = useCallback(async () => {
    // Phase 2 export-time guard: a multi-preset config.h needs chassis-
    // specific topology to boot on real hardware. Block until the user
    // has picked a HardwareProfile (or saved a custom paste) via the
    // ChassisPicker. Single-preset style snippets don't carry chassis
    // info, so the guard only fires for the multi-preset config path.
    const customPasteMissing =
      hardwareProfileId === CUSTOM_PASTE_PROFILE_ID &&
      (!customPasteConfig || customPasteConfig.trim().length === 0);
    if (isMultiPreset && (!hardwareProfileId || customPasteMissing)) {
      openChassisPicker('export-block');
      return;
    }

    // Engine-only-style warning (audit Finding 3). Some engine styles
    // have no codegen handler and silently emit as `stable`. Show a
    // styled modal listing the offending presets; resolve only when
    // the user picks Continue Anyway.
    if (isMultiPreset) {
      const offending = presetListEntries
        .filter((entry) => ENGINE_ONLY_STYLE_IDS.has(entry.config.style as string))
        .map((entry) => ({
          presetName: entry.presetName,
          styleId: entry.config.style as string,
        }));
      if (offending.length > 0) {
        const proceed = await requestEngineOnlyWarning(offending);
        if (!proceed) return;
      }
    }

    const blob = new Blob([code], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = isMultiPreset ? 'config.h' : `${config.name?.replace(/\s+/g, '_') || 'blade_style'}.h`;
    a.click();
    URL.revokeObjectURL(url);
  }, [code, config.name, isMultiPreset, hardwareProfileId, customPasteConfig, presetListEntries, openChassisPicker, requestEngineOnlyWarning]);

  const handleExportConfig = useCallback(() => {
    downloadConfigAsFile(config);
  }, [config]);

  const handleImportConfig = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const imported = await readConfigFromFile(file);
      loadPreset(imported);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to import config');
    }
    // Reset input so the same file can be re-imported
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [loadPreset]);

  const handleShareLink = useCallback(async () => {
    try {
      const glyph = encodeGlyphFromConfig(config);
      const url = editorShareUrl(glyph);
      await navigator.clipboard.writeText(url);
      playUISound('copy');
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      setShareCopied(false);
    }
  }, [config]);

  const handleShowQR = useCallback(async () => {
    try {
      const glyph = encodeGlyphFromConfig(config);
      const url = editorShareUrl(glyph);
      // QR codes are machine-read — use fixed high-contrast colours
      // rather than theme tokens so scanners consistently recognise them
      // regardless of which UI theme is active.
      const dataUrl = generateQRDataUrl(url, {
        size: 256,
        fgColor: '#ffffff',
        bgColor: '#0a0a10',
      });
      setQrDataUrl(dataUrl);
    } catch {
      setQrDataUrl(null);
    }
  }, [config]);

  const handleDownloadQR = useCallback(async () => {
    try {
      const glyph = encodeGlyphFromConfig(config);
      const url = editorShareUrl(glyph);
      downloadQR(url, config.name?.replace(/\s+/g, '_') || 'blade_preset');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      toast.error(`QR download failed: ${msg}`);
    }
  }, [config]);

  // Derived identifier for BR2049 hero header treatment.
  const styleIdentifier = useMemo(() => {
    if (isMultiPreset) return `config.h / ${presetListEntries.length} PRESETS`;
    const styleName = (config.name ?? config.style ?? 'blade_style')
      .toString()
      .replace(/\s+/g, '_')
      .toLowerCase();
    return `${styleName}.h`;
  }, [isMultiPreset, presetListEntries.length, config.name, config.style]);

  const codeLineCount = lines.length;
  const codeByteCount = code.length;

  return (
    <div>
      {/* BR2049-scale display header — identifier + proffie version strip */}
      <div className="mb-3 px-3 py-3 bg-black/40 rounded-panel border border-border-subtle">
        <div className="flex items-baseline justify-between gap-3 flex-wrap">
          <div className="min-w-0 flex-1">
            <div className="text-ui-xs uppercase tracking-widest text-text-muted font-mono">
              Generated
            </div>
            {/* filenameReveal() — re-mounts on identifier change to replay CSS stagger. */}
            <FilenameReveal
              key={styleIdentifier}
              text={styleIdentifier}
              className="block font-mono font-bold uppercase truncate leading-none tracking-tight text-accent"
              style={{ fontSize: 'clamp(20px, 3.2vw, 34px)', marginTop: '4px' }}
              title={styleIdentifier}
            />
          </div>
          <div className="text-ui-xs font-mono text-text-muted tabular-nums shrink-0 flex flex-col items-end gap-0.5">
            <span>ProffieOS 7.x / {profileBoard}</span>
            <span className="text-text-secondary">
              {codeLineCount} LINES · {(codeByteCount / 1024).toFixed(1)} KB
            </span>
          </div>
        </div>
      </div>

      {/* Helper text for non-technical users */}
      <div className="mb-3 px-3 py-2.5 bg-bg-surface rounded-lg border border-border-subtle">
        <p className="text-ui-xs text-text-secondary leading-relaxed">
          {isMultiPreset ? (
            <>
              This is <span className="font-mono">config.h</span>, the settings file a Proffie saber&apos;s software
              is built from: your presets, how the saber is wired and how it reacts. KyberStation writes it for
              you. It changes nothing on the saber until you build the software with it.
            </>
          ) : (
            <>
              This is the code for one blade, to paste into a <span className="font-mono">config.h</span> you
              already have. That is the settings file a Proffie saber&apos;s software is built from. For a complete
              file, use “Put it on my saber”.
            </>
          )}
        </p>
      </div>

      {/* Imported-config status banner. Renders only when
          config.importedRawCode is set (paste-in import flow). */}
      <ImportStatusBanner />

      <div className="flex items-center justify-between mb-3">
        <h3 className="text-ui-sm text-accent uppercase tracking-widest font-semibold flex items-center gap-1">
          {isMultiPreset ? `Full file (${presetListEntries.length} presets)` : `Generated ${isProffie ? 'ProffieOS' : profileBoard} Code`}
          <HelpTooltip about="the code" text="ProffieOS code made from your design. With presets on your saber's list, this is a complete config.h. Without, it is one style to paste into the presets[] part of your own config.h." proffie="StylePtr<Layers<...>>" />
        </h3>
        <div className="flex gap-2">
          <button
            onClick={handleDownload}
            aria-label="Download generated code as .h file"
            className="touch-target px-3 py-1.5 rounded text-ui-xs font-medium transition-colors border
              bg-bg-surface border-border-subtle text-text-secondary hover:text-text-primary hover:border-border-light"
          >
            {isMultiPreset ? 'Download config.h' : 'Download this style'}
          </button>
          <button
            onClick={handleCopy}
            aria-label="Copy generated code to clipboard"
            className={`touch-target px-3 py-1.5 rounded text-ui-xs font-medium transition-colors border ${
              copied
                ? ''
                : 'bg-accent-dim border-accent-border text-accent hover:bg-accent/20'
            }`}
            style={
              copied
                ? {
                    background: 'rgb(var(--status-ok) / 0.2)',
                    borderColor: 'rgb(var(--status-ok) / 0.5)',
                    color: 'rgb(var(--status-ok))',
                  }
                : undefined
            }
          >
            {copied ? 'Copied!' : 'Copy to Clipboard'}
          </button>
        </div>
      </div>

      {queue.length > 0 && (
        <div className="flex gap-1 mb-2" role="group" aria-label="What to show">
          {[
            { label: 'Whole config.h', only: false },
            { label: 'Only the open design', only: true },
          ].map(({ label, only }) => (
            <button
              key={label}
              type="button"
              aria-pressed={onlyOpen === only}
              onClick={() => setOnlyOpen(only)}
              className={`min-h-[24px] px-2 py-1 rounded text-ui-xs border ${
                onlyOpen === only
                  ? 'bg-accent-dim border-accent-border text-accent'
                  : 'bg-bg-surface border-border-subtle text-text-secondary hover:text-text-primary'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="bg-black/40 rounded-panel border border-border-subtle overflow-hidden">
        <pre className="p-4 text-ui-base font-mono leading-[1.7] overflow-x-auto whitespace-pre max-h-[400px] overflow-y-auto">
          {lines.map((line, i) => (
            <div key={i} className="flex">
              <span className="inline-block w-8 text-right text-text-muted select-none mr-4 shrink-0">
                {i + 1}
              </span>
              <span className="text-text-secondary">{line}</span>
            </div>
          ))}
        </pre>
      </div>

      <p className="text-ui-xs text-text-muted mt-2">
        {!hasCodegen ? (
          `KyberStation can't make files for ${profileBoard} yet. You can still design, save and share.`
        ) : isMultiPreset ? (
          `Complete config for ${profileBoard} with ${presetListEntries.length} preset(s) in order.${isProffie ? ' Build it with ProffieOS 7.x.' : ' This code is for Proffieboards; your saber cannot read it.'}`
        ) : (
          `Generated for ${profileBoard}.${isProffie ? ' Paste it into the presets[] part of your config.h.' : ' This code is for Proffieboards; your saber cannot read it.'}`
        )}
      </p>

      {/* Volume Control — only relevant when generating a full config */}
      {isMultiPreset && (
        <div className="mt-4 pt-4 border-t border-border-subtle">
          <SaberVolume id="volume-code" />
          <div className="mt-4">
            <TapSensitivity id="tap-force-code" />
          </div>
        </div>
      )}

      {/* Fett263 Edit Mode Toggle */}
      <div className="mt-4 pt-4 border-t border-border-subtle">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <label className="touch-target flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={editMode}
                onChange={(e) => setEditMode(e.target.checked)}
                className="w-3 h-3 rounded border-border-subtle accent-accent"
              />
              <span className="text-ui-sm font-medium text-text-secondary">Fett263 Edit Mode</span>
            </label>
            <HelpTooltip about="Fett263 Edit Mode" text="Lets you change colors on the saber itself with its buttons, without building the software again. Needs the Fett263 button controls." proffie="FETT263_EDIT_MODE_MENU" />
          </div>
          {editMode && (
            <span className="text-ui-xs text-accent">
              On
            </span>
          )}
        </div>
        <p className="text-ui-xs text-text-muted mt-1">
          {editMode && !hasEditMode
            ? 'Your prop file has no Edit Mode. Choose Fett263 in Gesture Controls to use this.'
            : editMode
            ? 'You can change colors on the saber itself. Needs the Fett263 button controls.'
            : 'Turn on to change colors on the saber itself, using its buttons.'}
        </p>
        {ownDefines.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {ownDefines.map((d) => (
              <span
                key={d}
                className="text-ui-xs font-mono text-accent bg-accent-dim px-1.5 py-0.5 rounded"
              >
                {d}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Import / Export / Share */}
      <div className="mt-4 pt-4 border-t border-border-subtle">
        <h3 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-3 flex items-center gap-1">
          Import / Export / Share
          <HelpTooltip about="Import, export and share" text="Export saves this design as a file, as a backup or to send to somebody. A share link or QR code holds the whole design. Import opens a file made here." />
        </h3>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleExportConfig}
            className="touch-target px-3 py-1.5 rounded text-ui-xs font-medium transition-colors border
              bg-bg-surface border-border-subtle text-text-secondary hover:text-text-primary hover:border-border-light"
          >
            Export Config
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="touch-target px-3 py-1.5 rounded text-ui-xs font-medium transition-colors border
              bg-bg-surface border-border-subtle text-text-secondary hover:text-text-primary hover:border-border-light"
          >
            Import Config
          </button>
          <button
            onClick={handleShareLink}
            className={`touch-target px-3 py-1.5 rounded text-ui-xs font-medium transition-colors border ${
              shareCopied
                ? ''
                : 'bg-accent-dim border-accent-border text-accent hover:bg-accent/20'
            }`}
            style={
              shareCopied
                ? {
                    background: 'rgb(var(--status-ok) / 0.2)',
                    borderColor: 'rgb(var(--status-ok) / 0.5)',
                    color: 'rgb(var(--status-ok))',
                  }
                : undefined
            }
          >
            {shareCopied ? 'Link Copied!' : 'Share Link'}
          </button>
          <button
            onClick={handleShowQR}
            className="touch-target px-3 py-1.5 rounded text-ui-xs font-medium transition-colors border
              bg-bg-surface border-border-subtle text-text-secondary hover:text-text-primary hover:border-border-light"
          >
            QR Code
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.kyberstation.json"
          onChange={handleImportConfig}
          aria-label="Import KyberStation config file"
          className="hidden"
        />
        {importError && (
          <div className="mt-2">
            <ErrorState
              variant="import-failed"
              message={importError}
              onRetry={() => {
                setImportError(null);
                fileInputRef.current?.click();
              }}
              compact
            />
          </div>
        )}

        {/* QR Code Display */}
        {qrDataUrl && (
          <div className="mt-3 p-3 bg-bg-surface rounded-panel border border-border-subtle">
            <div className="flex items-start gap-3">
              <img
                src={qrDataUrl}
                alt="QR Code for blade preset"
                className="w-32 h-32 rounded"
              />
              <div className="flex-1 min-w-0">
                <p className="text-ui-base text-text-secondary mb-2">
                  Scan to load this preset on another device
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={handleDownloadQR}
                    aria-label="Download QR code image"
                    className="touch-target px-2 py-1 rounded text-ui-sm font-medium border border-border-subtle text-text-muted hover:text-text-primary transition-colors"
                  >
                    Save QR
                  </button>
                  <button
                    onClick={() => setQrDataUrl(null)}
                    aria-label="Close QR code panel"
                    className="touch-target px-2 py-1 rounded text-ui-sm font-medium border border-border-subtle text-text-muted hover:text-text-primary transition-colors"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <p className="text-ui-xs text-text-muted mt-2">
          Export saves your config as a .kyberstation.json file. Share Link copies a URL that
          anyone can open to load your exact configuration. QR Code generates a scannable image.
        </p>
      </div>

      {/* C++ Style Import */}
      <div className="mt-4 pt-4 border-t border-border-subtle">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-ui-sm text-accent uppercase tracking-widest font-semibold flex items-center gap-1">
            Import C++ Style
            <HelpTooltip about="Import C++ Style" text="Paste a ProffieOS style you already have, from your own config.h or from a library. KyberStation reads its colors, style and ignition, and says how much of it it understood. Code it cannot read still plays, just as written." proffie="StylePtr<...>" />
          </h3>
          <button
            onClick={() => setShowCppImport(!showCppImport)}
            className="touch-target px-2 py-1 rounded text-ui-sm font-medium border border-border-subtle text-text-muted hover:text-text-primary transition-colors"
          >
            {showCppImport ? 'Close' : 'Paste C++'}
          </button>
        </div>

        {showCppImport && (
          <div className="space-y-2">
            <textarea
              value={cppInput}
              onChange={(e) => {
                setCppInput(e.target.value);
                // Clear stale config-shape state on edit so the
                // "Detected N presets" notice doesn't linger after
                // the user paste-overwrites with a different blob.
                setCppConfigShape(null);
                setCppResult(null);
                setCppDesign(null);
              }}
              placeholder="Paste ProffieOS C++ style code here, e.g. StylePtr<Layers<AudioFlicker<Rgb<0,0,255>,...>>>() or your entire config.h file"
              aria-label="ProffieOS C++ style code input"
              className="w-full h-24 bg-black/40 rounded border border-border-subtle p-2 text-ui-base font-mono text-text-secondary placeholder:text-text-muted resize-y"
            />
            <div className="flex gap-2">
              <button
                onClick={() => {
                  if (!cppInput.trim()) return;
                  // Detect whether the pasted blob is a full config.h
                  // (with #ifdef wrapping + multi-preset Preset[]) or
                  // a naked StylePtr<...>(). For full configs, parse
                  // ONLY the first style template so the visualizer
                  // gets a clean reconstruction; the export path
                  // separately preserves the FULL pasted text via
                  // applyReconstructedConfig's rawCode parameter.
                  const designs = readDesigns(cppInput);
                  const shape = detectConfigShape(designs.code);
                  if (shape.isFullConfig) shape.styleCount = extractPresets(designs.code).length;
                  setCppConfigShape(shape);
                  const firstStyle = extractFirstStylePtr(designs.code) ?? designs.code;
                  setCppDesign(savedDesignFor(designs, firstStyle));
                  const codeForParser = shape.isFullConfig ? firstStyle : designs.code;
                  const result = parseStyleCode(codeForParser);
                  setCppErrors(result.errors.map((e) => e.message));
                  setCppWarnings(
                    result.warnings?.map((w) => w.message) ?? [],
                  );
                  if (result.ast) {
                    const found = reconstructConfig(result.ast);
                    setCppResult(honestConfidence(found, codeForParser, applyReconstructedConfig(found, config.ledCount)));
                  } else {
                    setCppResult(null);
                  }
                }}
                className="touch-target px-3 py-1.5 rounded text-ui-xs font-medium border bg-accent-dim border-accent-border text-accent hover:bg-accent/20 transition-colors"
              >
                Parse
              </button>
              {cppResult && (
                <button
                  onClick={() => {
                    if (!cppResult) return;
                    const designs = readDesigns(cppInput);
                    const isMulti =
                      cppConfigShape?.isFullConfig &&
                      cppConfigShape.styleCount > 1;
                    if (isMulti) {
                      // Sprint 5D MVP: multi-preset extraction. Each
                      // preset becomes its own entry in My Presets,
                      // with its OWN style block as importedRawCode
                      // (so each preset exports just its own style on
                      // re-flash, not the entire pasted file).
                      const extractedPresets = extractPresets(designs.code);
                      // Sprint 5E: capture the saved IDs + display
                      // names so the ImportStatusBanner can render a
                      // switcher dropdown. Order matches the source
                      // config — preset 1 is index 0.
                      const batch: Array<{ id: string; name: string }> = [];
                      let firstPresetConfig: BladeConfig | null = null;
                      let savedCount = 0;
                      extractedPresets.forEach((preset, idx) => {
                        const parsed = parseStyleCode(preset.styleBlock);
                        if (!parsed.ast) return;
                        const reconstructed = reconstructConfig(parsed.ast);
                        const presetName =
                          preset.displayLabel ?? preset.fontName ?? `Imported preset ${idx + 1}`;
                        const sourceLabel = preset.fontName
                          ? `Pasted ProffieOS C++: ${preset.fontName}`
                          : 'Pasted ProffieOS C++';
                        const presetConfig = savedDesignFor(designs, preset.styleBlock) ?? applyReconstructedConfig(
                          reconstructed,
                          config.ledCount || 144,
                          preset.styleBlock,
                          sourceLabel,
                        );
                        presetConfig.name = presetName;
                        const id = savePreset(presetName, presetConfig, {
                          onSaved: () => {
                            savedCount++;
                            if (savedCount !== batch.length) return;
                            toast.success(
                              batch.length === 1
                                ? `Imported 1 preset to your library`
                                : `Imported ${batch.length} presets to your library`,
                            );
                          },
                        });
                        batch.push({ id, name: presetName });
                        if (idx === 0) firstPresetConfig = presetConfig;
                      });
                      // Load preset 1 into the visualizer for immediate
                      // feedback. Sprint 5E: use the FIRST extracted
                      // preset's reconstructed config (style-block
                      // specific) instead of the cppResult fallback,
                      // so the visualizer matches the actual preset 1
                      // style — not a partial reconstruction of the
                      // full pasted blob.
                      if (firstPresetConfig) {
                        loadPreset(firstPresetConfig);
                      } else {
                        loadPreset(
                          applyReconstructedConfig(
                            cppResult,
                            config.ledCount || 144,
                            designs.code,
                            'Pasted ProffieOS C++: full config',
                          ),
                        );
                      }
                      // Sprint 5E: register the batch so the banner can
                      // render the per-preset switcher.
                      setRecentImportBatch(batch.length > 1 ? batch : null);
                    } else {
                      loadPreset(
                        cppDesign ?? applyReconstructedConfig(
                          cppResult,
                          config.ledCount || 144,
                          styleOnly(designs.code),
                          'Pasted ProffieOS C++',
                        ),
                      );
                    }
                    setShowCppImport(false);
                    setCppInput('');
                    setCppResult(null);
                    setCppErrors([]);
                    setCppWarnings([]);
                    setCppConfigShape(null);
                    setCppDesign(null);
                  }}
                  className="touch-target px-3 py-1.5 rounded text-ui-xs font-medium border"
                  style={{
                    background: 'rgb(var(--status-ok) / 0.2)',
                    borderColor: 'rgb(var(--status-ok) / 0.5)',
                    color: 'rgb(var(--status-ok))',
                  }}
                >
                  {cppConfigShape?.isFullConfig && cppConfigShape.styleCount > 1
                    ? `Import ${cppConfigShape.styleCount} Presets`
                    : 'Apply to Editor'}
                </button>
              )}
            </div>

            {/* Multi-preset detection notice — surfaces when the
                user pasted a full config.h with multiple presets.
                The visualizer reconstructs from the FIRST preset
                only (Step 2 of Sprint 5); full multi-preset
                extraction with per-preset library entries lands
                in Sprint 5D. The full original code is preserved
                verbatim on export regardless. */}
            {cppConfigShape?.isFullConfig && (
              <div
                role="note"
                data-testid="multi-preset-detection-notice"
                className="text-ui-sm rounded p-2 border"
                style={{
                  color: 'rgb(var(--badge-creative))',
                  background: 'rgb(var(--badge-creative) / 0.1)',
                  borderColor: 'rgb(var(--badge-creative) / 0.4)',
                }}
              >
                <div className="font-semibold mb-1">
                  Detected full config.h
                  {cppConfigShape.styleCount > 1
                    ? ` with ${cppConfigShape.styleCount} presets`
                    : ''}
                </div>
                <div className="text-ui-xs leading-relaxed text-text-secondary">
                  {cppConfigShape.styleCount > 1 ? (
                    <>
                      Each preset will be saved as its own entry in
                      your library when you click <strong>Import
                      {' '}{cppConfigShape.styleCount} Presets</strong>.
                      Preset 1 also loads into the visualizer for
                      immediate preview. The original code for each
                      preset is preserved on export so the flashed
                      result stays byte-identical to your config.
                    </>
                  ) : (
                    <>
                      Its blade style is kept exactly as it is. The rest of
                      the file isn&apos;t: to keep your own hardware
                      settings, paste the file under <strong>Output</strong>,
                      where you choose your saber.
                    </>
                  )}
                </div>
              </div>
            )}

            {cppErrors.length > 0 && (
              <div
                className="text-ui-sm rounded p-2 border"
                style={{
                  color: 'rgb(var(--status-error))',
                  background: 'rgb(var(--status-error) / 0.12)',
                  borderColor: 'rgb(var(--status-error) / 0.35)',
                }}
              >
                <div className="font-semibold mb-1">Errors:</div>
                {cppErrors.map((e, i) => <div key={i}>{e}</div>)}
              </div>
            )}

            {cppWarnings.length > 0 && (
              <div
                className="text-ui-sm rounded p-2 border"
                style={{
                  color: 'rgb(var(--status-warn))',
                  background: 'rgb(var(--status-warn) / 0.12)',
                  borderColor: 'rgb(var(--status-warn) / 0.35)',
                }}
              >
                <div className="font-semibold mb-1">Warnings ({cppWarnings.length}):</div>
                {cppWarnings.slice(0, 10).map((w, i) => <div key={i}>{w}</div>)}
                {cppWarnings.length > 10 && (
                  <div className="opacity-70 mt-1">
                    + {cppWarnings.length - 10} more…
                  </div>
                )}
              </div>
            )}

            {/* "Report this snippet" affordance — surfaces when the
                paste is suspect (parse errors, many warnings, or low
                reconstruct confidence). Pre-fills a GitHub issue using
                the import_failure template so failing snippets become
                test fixtures + drive the next round of template
                additions without owner-side hardware. */}
            {(cppErrors.length > 0 ||
              cppWarnings.length >= 5 ||
              (cppResult && !cppDesign && cppResult.confidence < 0.3)) && (
              <div
                data-testid="report-failing-snippet"
                className="text-ui-xs rounded p-2 border"
                style={{
                  color: 'rgb(var(--badge-creative))',
                  background: 'rgb(var(--badge-creative) / 0.08)',
                  borderColor: 'rgb(var(--badge-creative) / 0.35)',
                }}
              >
                <span className="font-medium">Doesn&apos;t look right? </span>
                <a
                  href={buildImportFailureIssueUrl({
                    snippet: cppInput,
                    warnings: cppWarnings,
                    errors: cppErrors,
                    confidence: cppResult?.confidence,
                    userAgent:
                      typeof navigator !== 'undefined' ? navigator.userAgent : '',
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:no-underline focus-visible:ring-2 focus-visible:ring-accent rounded"
                >
                  Report this snippet on GitHub
                </a>
                <span className="text-text-secondary block mt-0.5">
                  Real failing snippets are the fastest way Fett263 import
                  coverage expands.
                </span>
              </div>
            )}

            {cppResult && cppDesign && (
              <p role="status" className="text-ui-sm" style={{ color: 'rgb(var(--status-ok))' }}>
                KyberStation made this code, so the original design comes back with
                every setting{cppDesign.name ? `: ${cppDesign.name}` : ''}.
              </p>
            )}

            {cppResult && !cppDesign && (
              <div className="bg-bg-surface rounded-panel p-3 border border-border-subtle space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-ui-sm text-text-secondary font-medium">Parse Result</span>
                  {(() => {
                    const statusVar =
                      cppResult.confidence >= 0.7
                        ? '--status-ok'
                        : cppResult.confidence >= 0.4
                          ? '--status-warn'
                          : '--status-error';
                    return (
                      <span
                        className="text-ui-xs font-mono px-1.5 py-0.5 rounded"
                        style={{
                          background: `rgb(var(${statusVar}) / 0.2)`,
                          color: `rgb(var(${statusVar}))`,
                        }}
                      >
                        {cppResult.confidence >= 0.7
                          ? 'High'
                          : cppResult.confidence >= 0.4
                            ? 'Medium'
                            : 'Low'}
                        : {Math.round(cppResult.confidence * 100)}% recognized
                      </span>
                    );
                  })()}
                </div>
                {cppResult.confidence < 0.7 && (
                  <p className="text-ui-sm text-text-secondary">
                    We don&rsquo;t know this style well, so the name below is only the closest match. Your code is kept
                    and exported as it is.
                  </p>
                )}
                <div className="text-ui-sm text-text-muted space-y-0.5">
                  <div>Style: <span className="text-text-secondary">{cppResult.style && styleName(cppResult.style)}</span></div>
                  {cppResult.baseColor && (
                    <div className="flex items-center gap-1">
                      Base:
                      <span
                        className="inline-block w-3 h-3 rounded border border-border-subtle"
                        style={{ backgroundColor: `rgb(${cppResult.baseColor.r},${cppResult.baseColor.g},${cppResult.baseColor.b})` }}
                      />
                      <span className="text-text-secondary font-mono">
                        {cppResult.baseColor.r},{cppResult.baseColor.g},{cppResult.baseColor.b}
                      </span>
                    </div>
                  )}
                  <div>Ignition: <span className="text-text-secondary">{cppResult.ignition && ignitionName(cppResult.ignition)}, {cppResult.ignitionMs} ms</span></div>
                  <div>Retraction: <span className="text-text-secondary">{cppResult.retraction && retractionName(cppResult.retraction)}, {cppResult.retractionMs} ms</span></div>
                </div>
                {cppResult.warnings.length > 0 && (
                  <div
                    className="text-ui-xs mt-1"
                    style={{ color: 'rgb(var(--status-warn))' }}
                  >
                    {cppResult.warnings.map((w, i) => <div key={i}>⚠ {w}</div>)}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
