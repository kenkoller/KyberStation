'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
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
import { FLASH_GUIDE_URL } from '@/lib/saberPaths';
import { playUISound } from '@/lib/uiSounds';
import { useWebusbStore } from '@/stores/webusbStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { byId, getDeliveryGuidance } from '@kyberstation/hardware-profiles';

// ─── Panel state machine ─────────────────────────────────────────────────────

interface Acks {
  responsibility: boolean;
  backup: boolean;
  recovery: boolean;
}

type PanelState =
  | { kind: 'ready' }
  | { kind: 'connecting' }
  | { kind: 'connected'; board: ConnectedProffieboard }
  | { kind: 'flashing'; board: ConnectedProffieboard; progress: FlashProgress }
  | { kind: 'done'; message: string }
  | { kind: 'error'; message: string };

/** Set once all three confirmations are ticked; they stay ticked until the tab closes. */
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
   * Switch to the Card Writer (SD-card export). Without it, the shortcut
   * buttons are hidden.
   */
  onOpenCardWriter?: () => void;
}

export function FlashPanel({ onOpenCardWriter }: FlashPanelProps) {
  // Chassis gate: when custom firmware has not booted on the active
  // profile's chassis warn on
  // every visit — the generic disclaimer below is acknowledged once per
  // session — and require an explicit opt-in before connecting.
  const activeChassisId = useSaberProfileStore((s) => s.getActiveProfile()?.hardwareProfileId);
  const activeChassis = activeChassisId ? byId(activeChassisId) : undefined;
  const chassisBlocksFlash = activeChassis
    ? getDeliveryGuidance(activeChassis).flashKnownToFail
    : false;
  const [chassisRiskAcked, setChassisRiskAcked] = useState(false);
  const [state, setState] = useState<PanelState>({ kind: 'ready' });
  // Three independent confirmations, each next to the step it is about. All
  // three are needed before the panel connects to a board.
  const [acks, setAcks] = useState<Acks>(() => {
    const done = hasAckedDisclaimer();
    return { responsibility: done, backup: done, recovery: done };
  });
  const allAcksChecked = acks.responsibility && acks.backup && acks.recovery;
  const [firmware, setFirmware] = useState<Uint8Array | null>(null);
  const [firmwareName, setFirmwareName] = useState<string | null>(null);
  const [firmwareProblem, setFirmwareProblem] = useState<string | null>(null);
  const [dryRun, setDryRun] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Let go of a connected board when the panel closes. A write in progress is
  // left to finish: stopping halfway would leave the saber without software.
  const stateRef = useRef(state);
  stateRef.current = state;
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (stateRef.current.kind === 'connected') {
        void disconnectProffieboardDfu(stateRef.current.board);
        useWebusbStore.getState().reset();
      }
    };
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

  const handleConnect = useCallback(async () => {
    if (!allAcksChecked) return;
    storeDisclaimerAck();
    setState({ kind: 'connecting' });
    try {
      const board = await connectProffieboardDfu();
      if (!mountedRef.current) {
        await disconnectProffieboardDfu(board);
        useWebusbStore.getState().reset();
        return;
      }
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
  }, [allAcksChecked]);

  const handleFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    const tooBig = file.size > FIRMWARE_MAX_BYTES;
    const bytes = tooBig ? null : new Uint8Array(await file.arrayBuffer());
    // Let the same file be picked again after a problem.
    input.value = '';
    const problem = bytes
      ? firmwareImageProblem(inspectFirmwareImage(bytes), file.name)
      : `${file.name} is too big to be saber software. Choose the ProffieOS.ino.dfu file from your build folder.`;
    setFirmwareProblem(problem);
    setFirmware(problem ? null : bytes);
    setFirmwareName(problem ? null : file.name);
  }, []);

  const handleFlash = useCallback(async () => {
    if (state.kind !== 'connected' || !firmware || !firmwareName) return;
    const board = state.board;

    // Last check before anything is erased. It also drops the DFU suffix so
    // it isn't written to flash.
    const image = inspectFirmwareImage(firmware);
    const problem = firmwareImageProblem(image, firmwareName);
    if (problem) {
      await disconnectProffieboardDfu(board);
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
          ? 'Practice run finished. Nothing was written. To install for real, connect again and turn the practice run off.'
          : 'The file was written and checked. Unplug the saber, wait a moment and turn it on. If it stays dark, put your backup back with the guide.',
      });
    } catch (err) {
      await disconnectProffieboardDfu(board);
      const message =
        err instanceof DfuError
          ? `${err.message} If the write had started, the saber may stay dark until you try again or put your backup back. Put it in update mode again first; the guide shows how.`
          : err instanceof Error
            ? err.message
            : 'Something went wrong while installing.';
      setState({ kind: 'error', message });
    } finally {
      abortRef.current = null;
      if (!mountedRef.current) useWebusbStore.getState().reset();
    }
  }, [state, firmware, firmwareName, dryRun]);

  const handleCancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const handleReset = useCallback(() => {
    setState({ kind: 'ready' });
  }, []);

  // ─── Render ────────────────────────────────────────────────────────────────

  const locked = state.kind === 'connecting' || state.kind === 'flashing';
  const ack = (key: keyof Acks) => ({
    checked: acks[key],
    disabled: locked,
    onChange: (value: boolean) => setAcks((prev) => ({ ...prev, [key]: value })),
  });
  // The SD card is the easier way for these, and we can't tell when no saber is set up.
  const suggestCard = !activeChassis || activeChassis.recommendedDelivery === 'runtime-presets';

  return (
    <div className="p-4 max-w-3xl">
      <p className="text-ui-base text-text-primary mb-2 max-w-[65ch]">
        This puts software you built yourself on a Proffieboard, over USB.{' '}
        <strong>It is experimental: we haven&apos;t confirmed it on a real saber, and it has a known problem finishing on real boards.</strong>{' '}
        The{' '}
        <a href={FLASH_GUIDE_URL} target="_blank" rel="noreferrer" className="text-accent underline hover:no-underline">
          step-by-step guide
        </a>{' '}
        is the way we have tested.
      </p>

      {chassisBlocksFlash && activeChassis && (
        <ChassisFlashWarning
          chassisLabel={`${activeChassis.vendor} ${activeChassis.model}`}
          acked={chassisRiskAcked}
          onAckChange={setChassisRiskAcked}
          onOpenCardWriter={onOpenCardWriter}
        />
      )}

      {!webUsbSupported ? (
        <UnsupportedNotice />
      ) : (
        <ol className="mt-4 space-y-6">
          <Step number={1} title="Back up your saber">
            <p>
              Installing replaces the software that is on the saber now. A backup is the only sure way to get it
              back.{' '}
              <a
                href={`${FLASH_GUIDE_URL}#7--mandatory-back-up-your-existing-firmware`}
                target="_blank"
                rel="noreferrer"
                className="text-accent underline hover:no-underline"
              >
                How to make one
              </a>
            </p>
            {suggestCard && !chassisBlocksFlash && (
              <p>
                Have an 89sabers V3.9-BT? Copying your blade to the SD card is easier and keeps the saber&apos;s own
                software. Controlling it from a phone app is untested after installing new software.{' '}
                {onOpenCardWriter && (
                  <button type="button" onClick={onOpenCardWriter} className="min-h-6 text-accent underline">
                    Open Card Writer (SD card)
                  </button>
                )}
              </p>
            )}
            <Confirm {...ack('backup')}>I have a full backup of my saber&apos;s software in a file.</Confirm>
            <Confirm {...ack('recovery')}>I know how to put the backup back if the saber stays dark.</Confirm>
          </Step>

          <Step number={2} title="Choose the file you built">
            <p>
              Choose <code className="font-mono">ProffieOS.ino.dfu</code> from your build folder. Don&apos;t use the
              .iap file next to it: the saber won&apos;t start with it. If a shop built your saber, build with that
              shop&apos;s settings.
            </p>
            {firmwareName && (
              <p>
                Chosen: <span className="font-mono text-accent break-all">{firmwareName}</span>
              </p>
            )}
            {firmwareProblem && (
              <p role="alert" className="text-text-primary">
                <span aria-hidden="true">⚠</span> {firmwareProblem}
              </p>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={locked}
              className="min-h-11 px-4 py-2 rounded text-ui-base bg-bg-surface text-text-primary border border-border-light hover:border-accent transition-colors disabled:opacity-50"
            >
              {firmwareName ? 'Choose a different file' : 'Choose .dfu file'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".dfu,.bin"
              aria-label="Software file"
              onChange={handleFile}
              className="hidden"
            />
          </Step>

          <Step number={3} title="Connect the saber">
            <p>
              Plug it in with a USB cable that carries data, and put it in update mode (also called DFU mode).{' '}
              <a
                href={`${FLASH_GUIDE_URL}#6-enter-dfu-mode`}
                target="_blank"
                rel="noreferrer"
                className="text-accent underline hover:no-underline"
              >
                How to do that
              </a>
            </p>
            <Confirm {...ack('responsibility')}>
              I understand this is experimental and that installing is at my own risk.
            </Confirm>
            {state.kind === 'ready' && (
              <>
                <ConnectButton
                  onClick={handleConnect}
                  disabled={!allAcksChecked || (chassisBlocksFlash && !chassisRiskAcked)}
                />
                {!allAcksChecked && <p>Tick all three boxes above to connect.</p>}
              </>
            )}
            {state.kind === 'connecting' && <p role="status">Choose your saber in the browser&apos;s window…</p>}
            {(state.kind === 'connected' || state.kind === 'flashing') && (
              <p role="status" className="text-text-primary">
                <span aria-hidden="true">✓</span> Connected: {state.board.summary}
              </p>
            )}
          </Step>

          <Step number={4} title="Install">
            {state.kind === 'connected' && (
              <ConnectedActions
                hasFile={firmware !== null}
                dryRun={dryRun}
                onDryRunToggle={setDryRun}
                onFlash={handleFlash}
                onDisconnect={async () => {
                  await disconnectProffieboardDfu(state.board);
                  setState({ kind: 'ready' });
                }}
              />
            )}
            {state.kind === 'flashing' && <FlashProgressView progress={state.progress} onCancel={handleCancel} />}
            {state.kind === 'done' && <ResultNotice tone="ok" message={state.message} onDismiss={handleReset} />}
            {state.kind === 'error' && <ResultNotice tone="error" message={state.message} onDismiss={handleReset} />}
            {(state.kind === 'ready' || state.kind === 'connecting') && <p>Connect the saber first.</p>}
          </Step>
        </ol>
      )}
    </div>
  );
}

// ─── Subcomponents ───────────────────────────────────────────────────────────

function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <li>
      <h4 className="text-ui-lg font-semibold text-text-primary mb-2">
        {number}. {title}
      </h4>
      <div className="space-y-3 text-ui-base text-text-secondary max-w-[65ch]">{children}</div>
    </li>
  );
}

function Confirm({
  checked,
  disabled,
  onChange,
  children,
}: {
  checked: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="flex min-h-6 items-start gap-2 text-text-primary cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 accent-accent shrink-0"
      />
      <span>{children}</span>
    </label>
  );
}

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
        was restored. Copy your blade to its SD card instead.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {onOpenCardWriter && (
          <button
            type="button"
            onClick={onOpenCardWriter}
            className="px-3 py-1.5 rounded text-ui-xs font-medium bg-accent text-bg-deep hover:bg-accent/90"
          >
            Open Card Writer (SD card)
          </button>
        )}
        <label className="flex min-h-6 items-start gap-2 text-ui-xs text-text-primary cursor-pointer">
          <input
            type="checkbox"
            checked={acked}
            onChange={(e) => onAckChange(e.target.checked)}
            className="mt-0.5 accent-accent shrink-0"
          />
          <span>Flash anyway: I have a full backup and know how to put it back.</span>
        </label>
      </div>
    </div>
  );
}

function UnsupportedNotice() {
  return (
    <p role="note" className="rounded-panel border border-border-light bg-bg-surface p-3 text-ui-base text-text-primary">
      This browser can&apos;t talk to a saber over USB. Use Chrome or Edge on a computer, or follow the guide, which
      works without the browser.
    </p>
  );
}

function ConnectButton({ onClick, disabled = false }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="w-full px-4 py-3 rounded text-ui-sm font-medium transition-colors
        bg-accent text-bg-deep hover:bg-accent/90
        disabled:bg-bg-surface disabled:text-text-muted disabled:cursor-not-allowed"
    >
      Connect Proffieboard
    </button>
  );
}

function ConnectedActions({
  hasFile,
  dryRun,
  onDryRunToggle,
  onFlash,
  onDisconnect,
}: {
  hasFile: boolean;
  dryRun: boolean;
  onDryRunToggle: (value: boolean) => void;
  onFlash: () => void;
  onDisconnect: () => void;
}) {
  return (
    <div className="space-y-3">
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
          <div className="text-ui-sm text-text-primary">
            <strong>Practice run</strong>: go through the steps without writing anything
          </div>
          <div className="text-ui-sm text-text-muted mt-0.5">A safe way to check the connection first.</div>
        </div>
      </label>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onFlash}
          disabled={!hasFile}
          className="flex-1 min-h-11 px-4 py-2 rounded text-ui-sm font-medium transition-colors
            bg-accent text-bg-deep hover:bg-accent/90
            disabled:bg-bg-surface disabled:text-text-muted disabled:cursor-not-allowed"
        >
          {dryRun ? 'Start the practice run' : 'Write it to the saber'}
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
      {!hasFile && <p>Choose your .dfu file in step 2 first.</p>}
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
        className="text-ui-base font-semibold text-text-primary"
      >
        <span aria-hidden="true">⚠</span> Keep the cable in and this page open until it finishes.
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
        role={tone === 'ok' ? 'status' : 'alert'}
        className="rounded-panel border p-3 text-ui-base text-text-primary"
        style={{
          background: `rgb(var(${token}) / 0.08)`,
          borderColor: `rgb(var(${token}) / 0.35)`,
        }}
      >
        <span aria-hidden="true">{tone === 'ok' ? '✓' : '⚠'}</span> {message}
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
  erasing: 'Clearing the old software',
  writing: 'Writing the new software',
  verifying: 'Checking what was written',
  manifesting: 'Finishing',
  done: 'Done',
  error: 'Error',
};
