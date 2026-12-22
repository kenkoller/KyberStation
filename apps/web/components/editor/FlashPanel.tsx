'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  connectProffieboardDfu,
  disconnectProffieboardDfu,
  isWebUsbSupported,
  DfuSeFlasher,
  DfuError,
  WebUsbUnsupportedError,
  FIRMWARE_MAX_BYTES,
  inspectFirmwareImage,
  firmwareImageProblem,
  type ConnectedProffieboard,
  type FlashProgress,
  type FlashPhase,
} from '@/lib/webusb';
import { playUISound } from '@/lib/uiSounds';
import { useWebusbStore } from '@/stores/webusbStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { byId, getDeliveryGuidance } from '@kyberstation/hardware-profiles';

// ─── Pre-built firmware variants ─────────────────────────────────────────────
//
// Binaries are produced by the `firmware-build` GitHub Action and dropped
// into `apps/web/public/firmware/`. The array below lists the variants we
// ship; each entry's `path` is resolved under the deployment's base path
// (`/KyberStation` on GitHub Pages).
// If the binary is absent at runtime (fetch returns 404), the UI surfaces
// a clear "firmware not bundled — use a custom .bin" hint.

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

interface FirmwareVariant {
  id: string;
  label: string;
  description: string;
  path: string;
}

const FIRMWARE_VARIANTS: FirmwareVariant[] = [
  {
    id: 'v3-standard',
    label: 'ProffieOS 7.x — Proffieboard V3',
    description: 'Standard build. Fett263 prop. SD + audio + WS2811. No OLED.',
    path: `${BASE_PATH}/firmware/proffieos-7x-v3-standard.bin`,
  },
  {
    id: 'v3-oled',
    label: 'ProffieOS 7.x — Proffieboard V3 + OLED',
    description: 'Standard build with SSD1306 OLED display driver enabled.',
    path: `${BASE_PATH}/firmware/proffieos-7x-v3-oled.bin`,
  },
  {
    id: 'v2-standard',
    label: 'ProffieOS 7.x — Proffieboard V2',
    description: 'Standard build for V2 boards. Fett263 prop. SD + audio.',
    path: `${BASE_PATH}/firmware/proffieos-7x-v2-standard.bin`,
  },
];

// ─── Panel state machine ─────────────────────────────────────────────────────

type PanelState =
  | { kind: 'needs-ack' }
  | { kind: 'ready' }
  | { kind: 'connecting' }
  | { kind: 'connected'; board: ConnectedProffieboard }
  | { kind: 'flashing'; board: ConnectedProffieboard; progress: FlashProgress }
  | { kind: 'done'; message: string }
  | { kind: 'error'; message: string };

const DISCLAIMER_STORAGE_KEY = 'kyberstation:webusb-disclaimer-ack';

function hasAckedDisclaimer(): boolean {
  if (typeof sessionStorage === 'undefined') return false;
  return sessionStorage.getItem(DISCLAIMER_STORAGE_KEY) === '1';
}

function storeDisclaimerAck(): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(DISCLAIMER_STORAGE_KEY, '1');
  } catch {
    // Session storage may be disabled — degrade silently.
  }
}

// ─── Component ───────────────────────────────────────────────────────────────

export interface FlashPanelProps {
  /**
   * Switch to the Card Writer (SD-card export). Supplied by the modal host
   * (DeliveryRail); when absent — e.g. the panel rendered inline in the
   * Output column — the shortcut buttons are hidden.
   */
  onOpenCardWriter?: () => void;
}

export function FlashPanel({ onOpenCardWriter }: FlashPanelProps) {
  // Chassis gate: when custom firmware has not booted on the active
  // profile's chassis (e.g. 89sabers V3.9-BT, 11/11 failed), warn on
  // every visit — the generic disclaimer below is acknowledged once per
  // session — and require an explicit opt-in before connecting.
  const activeChassisId = useSaberProfileStore((s) => s.getActiveProfile()?.hardwareProfileId);
  const activeChassis = activeChassisId ? byId(activeChassisId) : undefined;
  const chassisBlocksFlash = activeChassis
    ? getDeliveryGuidance(activeChassis).flashKnownToFail
    : false;
  const [chassisRiskAcked, setChassisRiskAcked] = useState(false);
  const [state, setState] = useState<PanelState>(
    hasAckedDisclaimer() ? { kind: 'ready' } : { kind: 'needs-ack' },
  );
  // Three independent acknowledgements. All three must be checked before the
  // user can proceed. Required because the WebUSB FlashPanel is shipped as
  // EXPERIMENTAL in v1.0 — see docs/FLASH_GUIDE.md for the recommended
  // dfu-util workflow which has the mandatory backup step built in.
  const [disclaimerAcks, setDisclaimerAcks] = useState({
    responsibility: false,
    backup: false,
    recovery: false,
  });
  const allAcksChecked =
    disclaimerAcks.responsibility &&
    disclaimerAcks.backup &&
    disclaimerAcks.recovery;
  const [selectedVariant, setSelectedVariant] = useState<string>(FIRMWARE_VARIANTS[0].id);
  const [customFirmware, setCustomFirmware] = useState<Uint8Array | null>(null);
  const [customFirmwareName, setCustomFirmwareName] = useState<string | null>(null);
  const [firmwareProblem, setFirmwareProblem] = useState<string | null>(null);
  const [dryRun, setDryRun] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Release the USB interface if the component unmounts mid-flight.
  useEffect(() => {
    return () => {
      if (state.kind === 'connected') {
        void disconnectProffieboardDfu(state.board);
      } else if (state.kind === 'flashing') {
        abortRef.current?.abort();
        void disconnectProffieboardDfu(state.board);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Publish the panel's local state machine into the global webusb store
  // so StatusBar + DeliveryRail (and any future read-only consumer) can
  // mirror live connection state. The local PanelState remains the
  // canonical source of truth — this effect only side-effects writes
  // into the store at every transition. The phase dependency picks up
  // the 'verifying' substate that only surfaces inside FlashProgress.
  const flashPhase: FlashPhase | null =
    state.kind === 'flashing' ? state.progress.phase : null;
  useEffect(() => {
    const store = useWebusbStore.getState();
    switch (state.kind) {
      case 'needs-ack':
      case 'ready':
      case 'done':
        // Pre-connection or post-flash-disconnect — board is no longer
        // claimed by us, so reset to idle.
        store.reset();
        return;
      case 'connecting':
        store.setDevice(null, null);
        store.setError(null);
        store.setStatus('connecting');
        return;
      case 'connected': {
        const dev = state.board.device;
        const name = dev.productName ?? dev.manufacturerName ?? 'STM32 DFU Device';
        store.setDevice(name, dev.vendorId);
        store.setError(null);
        store.setStatus('connected');
        return;
      }
      case 'flashing': {
        const dev = state.board.device;
        const name = dev.productName ?? dev.manufacturerName ?? 'STM32 DFU Device';
        store.setDevice(name, dev.vendorId);
        store.setError(null);
        // 'verifying' only surfaces during the UPLOAD-compare phase.
        // Every other phase (connecting/erasing/writing/manifesting/done)
        // reads as 'flashing' globally — finer detail is FlashPanel-local.
        store.setStatus(flashPhase === 'verifying' ? 'verifying' : 'flashing');
        return;
      }
      case 'error':
        store.setError(state.message);
        store.setStatus('error');
        return;
    }
  }, [state, flashPhase]);

  const webUsbSupported = isWebUsbSupported();

  // ─── Handlers ──────────────────────────────────────────────────────────────

  const handleAckDisclaimer = useCallback(() => {
    if (!allAcksChecked) return;
    storeDisclaimerAck();
    setState({ kind: 'ready' });
  }, [allAcksChecked]);

  const handleConnect = useCallback(async () => {
    setState({ kind: 'connecting' });
    try {
      const board = await connectProffieboardDfu();
      playUISound('copy');
      setState({ kind: 'connected', board });
    } catch (err) {
      if (err instanceof WebUsbUnsupportedError) {
        setState({ kind: 'error', message: err.message });
        return;
      }
      // `requestDevice` throws DOMException NotFoundError when the user
      // dismisses the picker — treat that as a soft reset, not an error.
      if (err instanceof DOMException && err.name === 'NotFoundError') {
        setState({ kind: 'ready' });
        return;
      }
      setState({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Failed to connect to the board.',
      });
    }
  }, []);

  const handleCustomFirmware = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > FIRMWARE_MAX_BYTES) {
      setState({
        kind: 'error',
        message: `${file.name} is ${file.size} bytes — exceeds the ${FIRMWARE_MAX_BYTES}-byte safety cap.`,
      });
      return;
    }
    const buf = new Uint8Array(await file.arrayBuffer());
    // Let the same file be picked again after an error.
    e.target.value = '';
    const problem = firmwareImageProblem(inspectFirmwareImage(buf), file.name);
    if (problem) {
      setCustomFirmware(null);
      setCustomFirmwareName(null);
      setFirmwareProblem(problem);
      return;
    }
    setFirmwareProblem(null);
    setCustomFirmware(buf);
    setCustomFirmwareName(file.name);
    setSelectedVariant('custom');
  }, []);

  const handleFlash = useCallback(async () => {
    if (state.kind !== 'connected') return;
    const board = state.board;

    let firmware: Uint8Array | null = null;
    if (selectedVariant === 'custom') {
      firmware = customFirmware;
    } else {
      const variant = FIRMWARE_VARIANTS.find((v) => v.id === selectedVariant);
      if (!variant) return;
      try {
        const res = await fetch(variant.path);
        if (!res.ok) {
          setState({
            kind: 'error',
            message: `Firmware "${variant.label}" is not bundled in this build. Choose your own compiled .dfu file below.`,
          });
          return;
        }
        firmware = new Uint8Array(await res.arrayBuffer());
      } catch (err) {
        setState({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Failed to fetch firmware.',
        });
        return;
      }
    }
    if (!firmware || firmware.byteLength === 0) {
      setState({
        kind: 'error',
        message: 'No firmware selected. Pick a bundled variant or choose a compiled .dfu file.',
      });
      return;
    }

    // Last check before anything is erased: covers bundled builds too, and
    // drops the DFU suffix so it isn't written to flash.
    const image = inspectFirmwareImage(firmware);
    const problem = firmwareImageProblem(
      image,
      (selectedVariant === 'custom' && customFirmwareName) || 'This firmware',
    );
    if (problem) {
      setState({ kind: 'error', message: problem });
      return;
    }

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    const flasher = new DfuSeFlasher(board.dfu);
    setState({
      kind: 'flashing',
      board,
      progress: { phase: 'connecting', fraction: 0 },
    });

    try {
      await flasher.flash({
        firmware: image.bytes,
        dryRun,
        signal: ctrl.signal,
        onProgress: (progress) => {
          setState((prev) =>
            prev.kind === 'flashing' ? { ...prev, progress } : prev,
          );
        },
      });
      playUISound('copy');
      await disconnectProffieboardDfu(board);
      setState({
        kind: 'done',
        message: dryRun
          ? 'Dry run complete. No bytes were written. Disable dry-run and run again to perform the real flash.'
          : 'Flash complete. Unplug and reconnect the board — it will boot into the new firmware.',
      });
    } catch (err) {
      await disconnectProffieboardDfu(board);
      const message =
        err instanceof DfuError
          ? `${err.message} If the flash partially completed, hold the BOOT button while plugging in USB to re-enter DFU and retry.`
          : err instanceof Error
            ? err.message
            : 'Flash failed for an unknown reason.';
      setState({ kind: 'error', message });
    } finally {
      abortRef.current = null;
    }
  }, [state, selectedVariant, customFirmware, customFirmwareName, dryRun]);

  const handleCancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const handleReset = useCallback(() => {
    setState({ kind: 'ready' });
  }, []);

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="p-4">
      <div className="flex items-center gap-2 mb-1">
        <h3 className="text-ui-sm text-accent uppercase tracking-widest font-semibold">
          Flash to Saber
        </h3>
        <span
          className="text-ui-xs uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold"
          style={{
            background: 'rgb(var(--status-warn) / 0.15)',
            color: 'rgb(var(--status-warn))',
            border: '1px solid rgb(var(--status-warn) / 0.45)',
          }}
        >
          Experimental
        </span>
      </div>
      <p className="text-ui-xs text-text-muted mb-4 leading-relaxed">
        One-click firmware flash over WebUSB. It writes a firmware binary: one of the
        prebuilt ProffieOS builds below, or a <strong>.dfu</strong> you compiled yourself
        from an exported <strong>config.h</strong>.{' '}
        <strong>For v1.0 the recommended path is the dfu-util CLI workflow</strong> —
        see the{' '}
        <a
          href="https://github.com/kenkoller/KyberStation/blob/main/docs/FLASH_GUIDE.md"
          target="_blank"
          rel="noreferrer"
          className="text-accent underline hover:no-underline"
        >
          FLASH_GUIDE
        </a>
        .
      </p>

      {chassisBlocksFlash && activeChassis && (
        <ChassisFlashWarning
          chassisLabel={`${activeChassis.vendor} ${activeChassis.model}`}
          acked={chassisRiskAcked}
          onAckChange={setChassisRiskAcked}
          onOpenCardWriter={onOpenCardWriter}
        />
      )}

      {!webUsbSupported && <UnsupportedNotice />}

      {webUsbSupported && state.kind === 'needs-ack' && (
        <DisclaimerCard
          acks={disclaimerAcks}
          onToggle={(key, value) =>
            setDisclaimerAcks((prev) => ({ ...prev, [key]: value }))
          }
          allChecked={allAcksChecked}
          onAck={handleAckDisclaimer}
          onOpenCardWriter={onOpenCardWriter}
        />
      )}

      {webUsbSupported && state.kind !== 'needs-ack' && (
        <>
          <FirmwareSelector
            variants={FIRMWARE_VARIANTS}
            selectedVariant={selectedVariant}
            onSelectVariant={setSelectedVariant}
            customFirmwareName={customFirmwareName}
            firmwareProblem={firmwareProblem}
            fileInputRef={fileInputRef}
            onFileChange={handleCustomFirmware}
            disabled={state.kind === 'connecting' || state.kind === 'flashing'}
          />

          <div className="mt-4">
            {state.kind === 'ready' && (
              <ConnectButton
                onClick={handleConnect}
                disabled={chassisBlocksFlash && !chassisRiskAcked}
              />
            )}
            {state.kind === 'connecting' && <StatusLine>Waiting for device picker…</StatusLine>}
            {state.kind === 'connected' && (
              <ConnectedActions
                board={state.board}
                dryRun={dryRun}
                onDryRunToggle={setDryRun}
                onFlash={handleFlash}
                onDisconnect={async () => {
                  await disconnectProffieboardDfu(state.board);
                  setState({ kind: 'ready' });
                }}
              />
            )}
            {state.kind === 'flashing' && (
              <FlashProgressView progress={state.progress} onCancel={handleCancel} />
            )}
            {state.kind === 'done' && (
              <ResultNotice tone="ok" message={state.message} onDismiss={handleReset} />
            )}
            {state.kind === 'error' && (
              <ResultNotice tone="error" message={state.message} onDismiss={handleReset} />
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Subcomponents ───────────────────────────────────────────────────────────

function ChassisFlashWarning({
  chassisLabel,
  acked,
  onAckChange,
  onOpenCardWriter,
}: {
  chassisLabel: string;
  acked: boolean;
  onAckChange: (value: boolean) => void;
  onOpenCardWriter?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-panel border p-3 mb-4"
      style={{
        background: 'rgb(var(--status-error) / 0.10)',
        borderColor: 'rgb(var(--status-error) / 0.45)',
      }}
    >
      <p className="text-ui-xs font-semibold mb-1.5" style={{ color: 'rgb(var(--status-error))' }}>
        Custom firmware hasn&apos;t booted on your saber&apos;s chassis yet ({chassisLabel})
      </p>
      <p className="text-ui-xs text-text-primary leading-relaxed mb-2">
        Every custom build tried on this chassis left the saber dark until its full backup
        was restored. We now think those builds were flashed from the wrong file, but that
        hasn&apos;t been retested. Put your designs on it with SD-card runtime presets instead.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {onOpenCardWriter && (
          <button
            type="button"
            onClick={onOpenCardWriter}
            className="px-3 py-1.5 rounded text-ui-xs font-medium bg-accent text-white hover:bg-accent/90"
          >
            Open Card Writer (SD card)
          </button>
        )}
        <label className="flex items-start gap-2 text-ui-xs text-text-primary cursor-pointer">
          <input
            type="checkbox"
            checked={acked}
            onChange={(e) => onAckChange(e.target.checked)}
            className="mt-0.5 accent-accent shrink-0"
          />
          <span>Flash anyway: I have a full 512 KB backup and know how to restore it.</span>
        </label>
      </div>
    </div>
  );
}

function UnsupportedNotice() {
  return (
    <div
      className="rounded-panel border p-3 text-ui-xs leading-relaxed"
      style={{
        background: 'rgb(var(--status-warn) / 0.08)',
        borderColor: 'rgb(var(--status-warn) / 0.35)',
        color: 'rgb(var(--status-warn))',
      }}
    >
      <strong>WebUSB is not available in this browser.</strong>
      <br />
      Use Chrome, Edge, Brave, or another Chromium-based browser on macOS, Windows, or Linux.
      Safari and Firefox do not implement WebUSB. The rest of KyberStation still works —
      export the config.h and flash with Arduino IDE instead.
    </div>
  );
}

interface DisclaimerAcks {
  responsibility: boolean;
  backup: boolean;
  recovery: boolean;
}

function DisclaimerCard({
  acks,
  onToggle,
  allChecked,
  onAck,
  onOpenCardWriter,
}: {
  acks: DisclaimerAcks;
  onToggle: (key: keyof DisclaimerAcks, value: boolean) => void;
  allChecked: boolean;
  onAck: () => void;
  onOpenCardWriter?: () => void;
}) {
  return (
    <div
      className="rounded-panel border p-4"
      style={{
        background: 'rgb(var(--status-warn) / 0.06)',
        borderColor: 'rgb(var(--status-warn) / 0.45)',
      }}
    >
      <div className="flex items-center gap-2 mb-2">
        <h4
          className="text-ui-sm font-semibold uppercase tracking-wider"
          style={{ color: 'rgb(var(--status-warn))' }}
        >
          Experimental — read before proceeding
        </h4>
      </div>

      <div className="text-ui-xs text-text-primary leading-relaxed space-y-2 mb-3">
        <p>
          KyberStation v1.0 is a <strong>design tool first</strong>. The recommended path
          for flashing is the documented <code className="text-ui-xs">dfu-util</code>{' '}
          CLI workflow in{' '}
          <a
            href="https://github.com/kenkoller/KyberStation/blob/main/docs/FLASH_GUIDE.md"
            target="_blank"
            rel="noreferrer"
            className="text-accent underline hover:no-underline"
          >
            FLASH_GUIDE.md
          </a>{' '}
          — it includes a <strong>mandatory backup step</strong> that turns a bad flash
          into a 30-second recovery.
        </p>
        <p>
          The in-browser WebUSB FlashPanel is shipped as <strong>experimental</strong> in
          v1.0. The protocol is implemented and verified against a comprehensive mock test
          suite, but on real hardware the manifest phase has a known issue that can leave
          the chip stuck in DFU mode after a successful write — particularly on
          vendor-customized boards (89sabers, KR Sabers, Saberbay, Vader's Vault).
        </p>
        <p>
          STM32 boards have a hardware DFU recovery mode. If a flash fails, hold the{' '}
          <strong>BOOT</strong> button while tapping <strong>RESET</strong> to re-enter
          DFU mode, then restore from your backup via the FLASH_GUIDE.
        </p>
      </div>

      <div
        className="rounded p-3 mb-3"
        style={{
          background: 'rgb(var(--status-error) / 0.10)',
          border: '1px solid rgb(var(--status-error) / 0.30)',
        }}
      >
        <p
          className="text-ui-xs font-semibold mb-2"
          style={{ color: 'rgb(var(--status-error))' }}
        >
          89sabers V3.9-BT owners — please read
        </p>
        <p className="text-ui-xs text-text-primary leading-relaxed mb-2">
          Eleven custom firmware builds have failed on the 89sabers V3.9-BT across four
          bench sessions (2026-05-14 to 05-19), including 89sabers&apos; own factory source.
          The flash reported success, but the saber stayed dark until a full backup was
          restored. The likely cause is our own flashing recipe, which used a file without
          the boot block. That hasn&apos;t been retested on a board, so{' '}
          <strong>we do not recommend flashing custom firmware on the V3.9-BT
          yet.</strong>
        </p>
        <p className="text-ui-xs text-text-primary leading-relaxed">
          Use the <strong>Card Writer</strong> instead — KyberStation writes your presets
          to the SD card, no firmware flash needed. Bench-validated on the V3.9-BT
          (2026-05-16 through 05-19). See the{' '}
          <a
            href="https://github.com/kenkoller/KyberStation/blob/main/docs/research/PROFFIE_V39BT_FLASH_FEASIBILITY.md"
            target="_blank"
            rel="noreferrer"
            className="text-accent underline hover:no-underline"
          >
            V3.9-BT flash feasibility audit
          </a>{' '}
          for the full story.
        </p>
        {onOpenCardWriter && (
          <button
            type="button"
            onClick={onOpenCardWriter}
            className="mt-2 px-3 py-1.5 rounded text-ui-xs font-medium bg-accent text-white hover:bg-accent/90"
          >
            Open Card Writer (SD card)
          </button>
        )}
      </div>

      <div
        className="rounded p-3 mb-3"
        style={{
          background: 'rgb(var(--status-warn) / 0.10)',
          border: '1px solid rgb(var(--status-warn) / 0.30)',
        }}
      >
        <p
          className="text-ui-xs font-semibold mb-2"
          style={{ color: 'rgb(var(--status-warn))' }}
        >
          Other vendor-customized boards
        </p>
        <p className="text-ui-xs text-text-primary leading-relaxed">
          If your saber came pre-flashed by KR Sabers, Saberbay, Vader's Vault, or any
          other vendor (and especially any BT-equipped variant): those boards may have
          custom Option Bytes and vendor loaders we haven't characterized. Read the
          FLASH_GUIDE's vendor-board section before proceeding. <strong>Do not</strong>{' '}
          let any tool modify Option Bytes (alt=1) without an ST-Link recovery path ready.
          For BT-equipped vendor sabers, prefer the runtime-preset Card Writer path until
          we have independent flash validation on your specific chassis.
        </p>
      </div>

      <div className="space-y-2 mb-3">
        <label className="flex items-start gap-2 text-ui-xs text-text-primary cursor-pointer">
          <input
            type="checkbox"
            checked={acks.responsibility}
            onChange={(e) => onToggle('responsibility', e.target.checked)}
            className="mt-0.5 accent-accent shrink-0"
          />
          <span>
            I understand the WebUSB FlashPanel is experimental and I accept responsibility
            for the flash operation.
          </span>
        </label>

        <label className="flex items-start gap-2 text-ui-xs text-text-primary cursor-pointer">
          <input
            type="checkbox"
            checked={acks.backup}
            onChange={(e) => onToggle('backup', e.target.checked)}
            className="mt-0.5 accent-accent shrink-0"
          />
          <span>
            I have backed up my saber's existing firmware to a file (
            <code className="text-ui-xs">dfu-util ... -U backup.bin</code> per FLASH_GUIDE
            §7).
          </span>
        </label>

        <label className="flex items-start gap-2 text-ui-xs text-text-primary cursor-pointer">
          <input
            type="checkbox"
            checked={acks.recovery}
            onChange={(e) => onToggle('recovery', e.target.checked)}
            className="mt-0.5 accent-accent shrink-0"
          />
          <span>
            I understand my saber may need recovery via the dfu-util CLI workflow if my
            custom config has issues, and I know how to re-enter DFU mode.
          </span>
        </label>
      </div>

      <button
        type="button"
        onClick={onAck}
        disabled={!allChecked}
        className="px-4 py-2 rounded text-ui-sm font-medium transition-colors
          bg-accent text-white hover:bg-accent/90
          disabled:bg-bg-surface disabled:text-text-muted disabled:cursor-not-allowed"
      >
        Proceed
      </button>
    </div>
  );
}

function FirmwareSelector({
  variants,
  selectedVariant,
  onSelectVariant,
  customFirmwareName,
  firmwareProblem,
  fileInputRef,
  onFileChange,
  disabled,
}: {
  variants: FirmwareVariant[];
  selectedVariant: string;
  onSelectVariant: (id: string) => void;
  customFirmwareName: string | null;
  firmwareProblem: string | null;
  fileInputRef: React.RefObject<HTMLInputElement>;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  disabled: boolean;
}) {
  return (
    <div>
      <label
        className="block text-ui-sm text-text-muted uppercase tracking-wider mb-2"
      >
        Firmware
      </label>
      <div className="bg-bg-surface rounded-panel border border-border-subtle p-2 space-y-1">
        {variants.map((variant) => (
          <label
            key={variant.id}
            className="flex items-start gap-2.5 px-2 py-1.5 rounded hover:bg-bg-primary/50 cursor-pointer transition-colors"
          >
            <input
              type="radio"
              name="firmware-variant"
              value={variant.id}
              checked={selectedVariant === variant.id}
              onChange={() => onSelectVariant(variant.id)}
              disabled={disabled}
              className="mt-1 accent-accent shrink-0"
            />
            <div className="min-w-0">
              <div className="text-ui-xs text-text-primary">{variant.label}</div>
              <div className="text-ui-xs text-text-muted">{variant.description}</div>
            </div>
          </label>
        ))}
        {/* The custom firmware option has two discrete actions — selecting
            the radio variant and opening the file picker. They used to
            share a click target via a nested <button> inside <label>,
            which triggers both on any interior click. Now the radio
            <label> and the picker <button> are SIBLINGS inside a flex
            wrapper so each action has its own target. See the
            2026-04-19 a11y audit P1. */}
        <div className="flex items-start gap-2.5 px-2 py-1.5 rounded hover:bg-bg-primary/50 transition-colors">
          <label className="flex items-start gap-2.5 min-w-0 cursor-pointer">
            <input
              type="radio"
              name="firmware-variant"
              value="custom"
              checked={selectedVariant === 'custom'}
              onChange={() => onSelectVariant('custom')}
              disabled={disabled}
              className="mt-1 accent-accent shrink-0"
            />
            <div className="min-w-0">
              <div className="text-ui-xs text-text-primary">Custom firmware (power user)</div>
              <div className="text-ui-xs text-text-muted mb-1">
                Compile ProffieOS yourself, then choose <code>ProffieOS.ino.dfu</code> from the
                build folder. The <code>.iap</code> file won&apos;t boot.
              </div>
            </div>
          </label>
          <div className="min-w-0 flex-1 flex flex-col items-start gap-1 pt-0.5">
            {customFirmwareName && (
              <div className="text-ui-xs font-mono text-accent truncate max-w-full">
                {customFirmwareName}
              </div>
            )}
            {firmwareProblem && (
              <p
                role="alert"
                className="text-ui-xs leading-relaxed"
                style={{ color: 'rgb(var(--status-error))' }}
              >
                {firmwareProblem}
              </p>
            )}
            <button
              type="button"
              onClick={() => {
                // Opening the picker implies choosing the custom variant,
                // so auto-switch the radio when the user opens the picker.
                if (selectedVariant !== 'custom') onSelectVariant('custom');
                fileInputRef.current?.click();
              }}
              disabled={disabled}
              className="text-ui-xs underline text-text-secondary hover:text-accent transition-colors disabled:opacity-50"
            >
              {customFirmwareName ? 'Choose different file' : 'Choose .dfu file…'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".dfu,.bin,application/octet-stream"
              onChange={onFileChange}
              className="hidden"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function ConnectButton({ onClick, disabled = false }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="w-full px-4 py-3 rounded text-ui-sm font-medium transition-colors
        bg-accent text-white hover:bg-accent/90
        disabled:bg-bg-surface disabled:text-text-muted disabled:cursor-not-allowed"
    >
      Connect Proffieboard (DFU mode)
    </button>
  );
}

function StatusLine({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-ui-xs text-text-muted italic py-2">{children}</div>
  );
}

function ConnectedActions({
  board,
  dryRun,
  onDryRunToggle,
  onFlash,
  onDisconnect,
}: {
  board: ConnectedProffieboard;
  dryRun: boolean;
  onDryRunToggle: (value: boolean) => void;
  onFlash: () => void;
  onDisconnect: () => void;
}) {
  return (
    <div className="space-y-3">
      <div
        className="rounded-panel border p-3 text-ui-xs"
        style={{
          background: 'rgb(var(--status-ok) / 0.08)',
          borderColor: 'rgb(var(--status-ok) / 0.35)',
          color: 'rgb(var(--status-ok))',
        }}
      >
        <strong>Connected.</strong> {board.summary}
      </div>

      <label
        className="flex items-start gap-2 px-3 py-2 rounded-panel border cursor-pointer transition-colors"
        style={{
          background: dryRun ? 'rgb(var(--status-info) / 0.08)' : 'rgb(var(--bg-surface))',
          borderColor: dryRun ? 'rgb(var(--status-info) / 0.35)' : 'rgb(var(--border-subtle))',
        }}
      >
        <input
          type="checkbox"
          checked={dryRun}
          onChange={(e) => onDryRunToggle(e.target.checked)}
          className="mt-0.5 accent-accent shrink-0"
        />
        <div className="min-w-0">
          <div className="text-ui-xs text-text-primary">
            <strong>Dry run</strong> — simulate the flash without writing any bytes
          </div>
          <div className="text-ui-xs text-text-muted mt-0.5">
            Runs the full protocol sequence and reports progress, but skips every DNLOAD. Useful
            for a first-connection sanity check. No data is committed to flash memory.
          </div>
        </div>
      </label>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onFlash}
          className="flex-1 px-4 py-2 rounded text-ui-sm font-medium transition-colors
            bg-accent text-white hover:bg-accent/90"
        >
          {dryRun ? 'Run dry run' : 'Flash firmware'}
        </button>
        <button
          type="button"
          onClick={onDisconnect}
          className="px-4 py-2 rounded text-ui-sm font-medium transition-colors
            bg-bg-surface text-text-primary border border-border-subtle hover:border-accent/50"
        >
          Disconnect
        </button>
      </div>
    </div>
  );
}

function FlashProgressView({
  progress,
  onCancel,
}: {
  progress: FlashProgress;
  onCancel: () => void;
}) {
  const percent = Math.round(progress.fraction * 100);
  const phaseLabel = PHASE_LABELS[progress.phase];
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-ui-xs">
        <span className="text-text-primary">{phaseLabel}</span>
        <span className="text-text-muted tabular-nums">{percent}%</span>
      </div>
      <div
        className="h-2 rounded-full overflow-hidden"
        style={{ background: 'rgb(var(--bg-surface))' }}
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={phaseLabel}
      >
        <div
          className="h-full transition-all duration-150 ease-out"
          style={{
            width: `${percent}%`,
            background: 'rgb(var(--accent))',
          }}
        />
      </div>
      {progress.bytesWritten !== undefined && progress.bytesTotal !== undefined && (
        <div className="text-ui-xs text-text-muted tabular-nums">
          {progress.bytesWritten.toLocaleString()} / {progress.bytesTotal.toLocaleString()} bytes
        </div>
      )}
      {progress.message && (
        <div className="text-ui-xs text-text-muted">{progress.message}</div>
      )}
      <div
        className="text-ui-xs font-semibold uppercase tracking-wider"
        style={{ color: 'rgb(var(--status-warn))' }}
      >
        Do not disconnect the board until flashing completes.
      </div>
      <button
        type="button"
        onClick={onCancel}
        className="w-full px-4 py-2 rounded text-ui-sm font-medium transition-colors
          bg-bg-surface text-text-primary border border-border-subtle hover:border-accent/50"
      >
        Cancel
      </button>
    </div>
  );
}

function ResultNotice({
  tone,
  message,
  onDismiss,
}: {
  tone: 'ok' | 'error';
  message: string;
  onDismiss: () => void;
}) {
  const token = tone === 'ok' ? '--status-ok' : '--status-error';
  return (
    <div className="space-y-3">
      <div
        className="rounded-panel border p-3 text-ui-xs leading-relaxed"
        style={{
          background: `rgb(var(${token}) / 0.08)`,
          borderColor: `rgb(var(${token}) / 0.35)`,
          color: `rgb(var(${token}))`,
        }}
      >
        {message}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="w-full px-4 py-2 rounded text-ui-sm font-medium transition-colors
          bg-bg-surface text-text-primary border border-border-subtle hover:border-accent/50"
      >
        OK
      </button>
    </div>
  );
}

const PHASE_LABELS: Record<FlashPhase, string> = {
  connecting: 'Connecting',
  erasing: 'Erasing flash',
  writing: 'Writing firmware',
  verifying: 'Verifying',
  manifesting: 'Finalising',
  done: 'Complete',
  error: 'Error',
};
