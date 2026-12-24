'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  connectProffieboardDfu,
  disconnectProffieboardDfu,
  isWebUsbSupported,
  DfuSeFlasher,
  DfuError,
  FIRMWARE_MAX_BYTES,
  inspectFirmwareImage,
  firmwareImageProblem,
  canSwitchToUpdateMode,
  switchToUpdateMode,
  type ConnectedProffieboard,
  type FlashProgress,
  type FlashPhase,
} from '@/lib/webusb';
import { BoardButtons, ButtonOrder } from '@/components/guides/BoardButtons';
import { guideHref } from '@/components/guides/guides';
import { FLASH_GUIDE_URL } from '@/lib/saberPaths';
import { playUISound } from '@/lib/uiSounds';
import { useWebusbStore } from '@/stores/webusbStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { byId, getDeliveryGuidance } from '@kyberstation/hardware-profiles';

// ─── Panel state machine ─────────────────────────────────────────────────────

type PanelState =
  | { kind: 'ready' }
  | { kind: 'connecting' }
  | { kind: 'connected'; board: ConnectedProffieboard }
  | { kind: 'reading'; board: ConnectedProffieboard; fraction: number }
  | { kind: 'flashing'; board: ConnectedProffieboard; progress: FlashProgress }
  | { kind: 'done'; message: string }
  | { kind: 'error'; message: string };

/** `NotFoundError` is what the browser says when its window is closed without choosing. */
function choseNothing(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'NotFoundError';
}

/** Why the browser couldn't open a saber it does see. */
function connectProblem(err: unknown): string {
  if (err instanceof DOMException && (err.name === 'SecurityError' || err.name === 'NetworkError')) {
    return "The computer sees the saber but can't open it. Close other programs that use it. On Windows, run proffie-dfu-setup once; on Linux, add the Proffieboard USB rules. The Proffieboard setup page has both.";
  }
  return err instanceof Error ? err.message : "Couldn't connect to the saber.";
}

function saveFile(bytes: Uint8Array, name: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/octet-stream' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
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
  const [accepted, setAccepted] = useState(false);
  // A backup counts for one saber only, so it is forgotten when another one is connected.
  const [backup, setBackup] = useState<{ saber: string | undefined; file?: string } | null>(null);
  /** What to say under the connect buttons. */
  const [hint, setHint] = useState<string | null>(null);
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

  // The browser asks before it closes a page that is still writing.
  const writing = state.kind === 'flashing' && !dryRun;
  useEffect(() => {
    if (!writing) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', stay);
    return () => window.removeEventListener('beforeunload', stay);
  }, [writing]);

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
      case 'connected':
      case 'reading': {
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

  const handleSwitch = useCallback(async () => {
    setHint(null);
    try {
      await switchToUpdateMode();
      setHint('Sent. Give the saber a few seconds, then press Connect. Nothing in the list? Use the two buttons on the board.');
    } catch (err) {
      setHint(
        choseNothing(err)
          ? "No saber was chosen. If yours wasn't in the list, check the cable, or use the two buttons on the board."
          : 'That saber didn\'t answer. Close other programs that use it, such as Arduino, or use the two buttons on the board.',
      );
    }
  }, []);

  const handleConnect = useCallback(async () => {
    setHint(null);
    setState({ kind: 'connecting' });
    try {
      const board = await connectProffieboardDfu();
      if (!mountedRef.current) {
        await disconnectProffieboardDfu(board);
        useWebusbStore.getState().reset();
        return;
      }
      playUISound('copy');
      setBackup((prev) => (prev && prev.saber === board.device.serialNumber ? prev : null));
      setState({ kind: 'connected', board });
    } catch (err) {
      if (choseNothing(err)) {
        setHint("No saber was chosen. If the list was empty, the saber isn't in update mode yet.");
        setState({ kind: 'ready' });
        return;
      }
      setState({ kind: 'error', message: connectProblem(err) });
    }
  }, []);

  const handleBackup = useCallback(async () => {
    if (state.kind !== 'connected') return;
    const { board } = state;
    setHint(null);
    setState({ kind: 'reading', board, fraction: 0 });
    try {
      const bytes = await new DfuSeFlasher(board.dfu).readAll((fraction) =>
        setState((prev) => (prev.kind === 'reading' ? { ...prev, fraction } : prev)),
      );
      const saber = board.device.serialNumber;
      const day = new Date().toISOString().slice(0, 10);
      const file = `saber-backup-${day}${saber ? `-${saber}` : ''}.bin`;
      saveFile(bytes, file);
      // Only a copy this page can put back counts as a backup.
      const usable = inspectFirmwareImage(bytes).kind === 'full';
      setBackup(usable ? { saber, file } : null);
      setHint(
        usable
          ? null
          : `We saved what is on the saber as ${file}, but it doesn't look like working saber software. If the saber worked until now, don't go on: ask the shop first.`,
      );
      setState({ kind: 'connected', board });
    } catch {
      await disconnectProffieboardDfu(board);
      setState({
        kind: 'error',
        message:
          "We couldn't read the software on this saber, so there is no backup. Connect and try once more. If it fails again, the shop may have locked it, and there would be no way back. Ask the shop for its software before you install anything.",
      });
    }
  }, [state]);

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
      const { restarted } = await flasher.flash({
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
          : `The file was written and checked. ${
              restarted
                ? 'The saber is restarting with it now.'
                : "The saber hasn't restarted by itself."
            } If it stays dark, turn off all power (the battery or power switch, and the USB cable), wait a moment and turn it on. Still dark? Put it in update mode with the two buttons, then choose your backup file here.`,
      });
    } catch (err) {
      await disconnectProffieboardDfu(board);
      const message =
        err instanceof DfuError
          ? err.message
          : 'The connection to the saber was lost.';
      setState({
        kind: 'error',
        message: dryRun
          ? message
          : `${message} Your saber isn't broken, but it may stay dark until its software is written completely. Put it in update mode with the two buttons, connect again, and write the file or your backup.`,
      });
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

  const locked = state.kind === 'connecting' || state.kind === 'reading' || state.kind === 'flashing';
  const board = 'board' in state ? state.board : null;
  const missing = [
    !firmware && 'choose your file in step 1',
    !backup && 'save a backup in step 3',
    !accepted && 'tick the box above',
    chassisBlocksFlash && !chassisRiskAcked && 'read the warning at the top',
  ].filter((m): m is string => Boolean(m));
  // The SD card is the easier way for these, and we can't tell when no saber is set up.
  const suggestCard = !activeChassis || activeChassis.recommendedDelivery === 'runtime-presets';

  return (
    <div className="p-4 max-w-3xl">
      <p className="text-ui-base text-text-primary mb-2 max-w-[65ch]">
        This puts software you built yourself on a Proffieboard, over USB. In April 2026 it worked on one of our sabers, an
        89sabers V3.9. We have improved it since, and nobody has tried the new version on a saber yet. The{' '}
        <a href={FLASH_GUIDE_URL} target="_blank" rel="noreferrer" className="text-accent underline hover:no-underline">
          Flash Guide
        </a>{' '}
        uses typed commands instead. That way has worked on both of our sabers.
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
          <Step number={1} title="Choose the file you built">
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
            <p>
              Choose <code className="font-mono">ProffieOS.ino.dfu</code> from your build folder, or a backup you want to
              put back. Don&apos;t use the .iap file next to it: the saber won&apos;t start with it. If a shop built your
              saber, build with that shop&apos;s settings.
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
            <button type="button" onClick={() => fileInputRef.current?.click()} disabled={locked} className={SECONDARY}>
              {firmwareName ? 'Choose a different file' : 'Choose a file'}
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

          <Step number={2} title="Put the saber in update mode and connect">
            <p>
              Update mode is also called DFU mode. The saber stays dark and silent in it. Plug it in with a USB cable that
              carries data. If its SD card shows up as a drive, eject it first.
            </p>
            {!board && canSwitchToUpdateMode() && (
              <p>
                <button type="button" onClick={handleSwitch} disabled={locked} className={SECONDARY}>
                  Switch the saber to update mode
                </button>
              </p>
            )}
            {!board && (
              <details className="rounded border border-border-subtle p-3">
                <summary className="min-h-6 cursor-pointer text-text-primary">
                  The saber doesn&apos;t answer? Use the two small buttons on the board
                </summary>
                <div className="mt-3 space-y-3">
                  <BoardButtons />
                  <p>
                    Hold BOOT down. Press RESET once and let it go. Let go of BOOT last. Use something that isn&apos;t
                    metal.
                  </p>
                  <ButtonOrder />
                </div>
              </details>
            )}
            <p>
              <Link
                href={guideHref('update-mode')}
                target="_blank"
                className="inline-flex min-h-6 items-center text-accent underline hover:no-underline"
              >
                Guide: update mode, and what can go wrong
              </Link>
            </p>
            {hint && !board && <p role="status" className="text-text-primary">{hint}</p>}
            {!board && (
              <button type="button" onClick={handleConnect} disabled={locked} className={PRIMARY}>
                Connect
              </button>
            )}
            {state.kind === 'connecting' && (
              <p role="status">In the browser&apos;s window, choose STM32 BOOTLOADER.</p>
            )}
            {board && (
              <p role="status" className="text-text-primary">
                <span aria-hidden="true">✓</span> Connected: {board.summary}
              </p>
            )}
          </Step>

          <Step number={3} title="Back up what is on it now">
            <p>
              Installing replaces the software on the saber, with the shop&apos;s presets. A backup is the only sure way to
              get them back. This only reads the saber, and nobody has tried it on a real one yet.
            </p>
            {hint && board && (
              <p role="alert" className="text-text-primary">
                <span aria-hidden="true">⚠</span> {hint}
              </p>
            )}
            {backup?.file && (
              <p role="status" className="text-text-primary">
                <span aria-hidden="true">✓</span> Saved as <span className="font-mono break-all">{backup.file}</span>. Check
                that it is in your downloads folder, and keep it.
              </p>
            )}
            {state.kind === 'reading' ? (
              <ProgressBar label="Reading the saber" fraction={state.fraction} />
            ) : (
              <button
                type="button"
                onClick={handleBackup}
                disabled={state.kind !== 'connected'}
                className={backup?.file ? SECONDARY : PRIMARY}
              >
                {backup?.file ? 'Save it again' : 'Save a backup'}
              </button>
            )}
            {!board && <p>Connect the saber first.</p>}
            {board && !backup?.file && (
              <Confirm
                checked={backup !== null}
                disabled={locked}
                onChange={(on) => setBackup(on ? { saber: board.device.serialNumber } : null)}
              >
                I already have a full backup of this saber&apos;s software.
              </Confirm>
            )}
          </Step>

          <Step number={4} title="Install">
            {state.kind === 'done' && <ResultNotice tone="ok" message={state.message} onDismiss={handleReset} />}
            {state.kind === 'error' && <ResultNotice tone="error" message={state.message} onDismiss={handleReset} />}
            {state.kind === 'flashing' && (
              <FlashProgressView progress={state.progress} onCancel={dryRun ? handleCancel : undefined} />
            )}
            {(state.kind === 'connected' || state.kind === 'reading') && (
              <>
                <Confirm checked={accepted} disabled={locked} onChange={setAccepted}>
                  I install this at my own risk, and I know my saber may stay dark until I put the backup back.
                </Confirm>
                <ConnectedActions
                  missing={missing}
                  hasFile={firmware !== null}
                  locked={locked}
                  dryRun={dryRun}
                  onDryRunToggle={setDryRun}
                  onFlash={handleFlash}
                  onDisconnect={async () => {
                    await disconnectProffieboardDfu(state.board);
                    setState({ kind: 'ready' });
                  }}
                />
              </>
            )}
            {(state.kind === 'ready' || state.kind === 'connecting') && <p>Connect the saber first.</p>}
          </Step>
        </ol>
      )}
    </div>
  );
}

const PRIMARY =
  'min-h-11 px-4 py-2 rounded text-ui-base font-medium bg-accent text-bg-deep hover:bg-accent/90 transition-colors disabled:bg-bg-surface disabled:text-text-muted disabled:cursor-not-allowed';
const SECONDARY =
  'min-h-11 px-4 py-2 rounded text-ui-base bg-bg-surface text-text-primary border border-border-light hover:border-accent transition-colors disabled:opacity-50';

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
        Software you build yourself hasn&apos;t started on your kind of saber yet ({chassisLabel})
      </p>
      <p className="text-ui-xs text-text-primary leading-relaxed mb-2">
        Every build tried on this saber left it dark until its full backup was put back. Copy your blade to its
        SD card instead.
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

function ConnectedActions({
  missing,
  hasFile,
  locked,
  dryRun,
  onDryRunToggle,
  onFlash,
  onDisconnect,
}: {
  /** What is left to do before a real write. */
  missing: readonly string[];
  hasFile: boolean;
  locked: boolean;
  dryRun: boolean;
  onDryRunToggle: (value: boolean) => void;
  onFlash: () => void;
  onDisconnect: () => void;
}) {
  // A practice run writes nothing, so it only needs a file.
  const ready = !locked && (dryRun ? hasFile : missing.length === 0);
  return (
    <div className="space-y-3">
      <label
        className="flex items-start gap-2 px-3 py-2 rounded-panel border cursor-pointer transition-colors"
        style={{
          background: dryRun ? 'rgb(var(--status-info) / 0.08)' : 'rgb(var(--bg-surface))',
          borderColor: dryRun ? 'rgb(var(--status-info) / 0.35)' : 'var(--border-subtle)',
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
          disabled={!ready}
          className="flex-1 min-h-11 px-4 py-2 rounded text-ui-sm font-medium transition-colors
            bg-accent text-bg-deep hover:bg-accent/90
            disabled:bg-bg-surface disabled:text-text-muted disabled:cursor-not-allowed"
        >
          {dryRun ? 'Start the practice run' : 'Write it to the saber'}
        </button>
        <button
          type="button"
          onClick={onDisconnect}
          disabled={locked}
          className="px-4 py-2 rounded text-ui-sm font-medium transition-colors
            bg-bg-surface text-text-primary border border-border-subtle hover:border-accent/50"
        >
          Disconnect
        </button>
      </div>
      {!ready && !locked && (
        <p>Before you can start: {dryRun ? 'choose your file in step 1' : missing.join(', ')}.</p>
      )}
    </div>
  );
}

function ProgressBar({ label, fraction }: { label: string; fraction: number }) {
  const percent = Math.round(fraction * 100);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-ui-sm">
        <span className="text-text-primary">{label}</span>
        <span className="text-text-muted tabular-nums">{percent}%</span>
      </div>
      <div
        className="h-2 rounded-full overflow-hidden"
        style={{ background: 'rgb(var(--bg-surface))' }}
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div
          className="h-full transition-all duration-150 ease-out"
          style={{ width: `${percent}%`, background: 'rgb(var(--accent))' }}
        />
      </div>
    </div>
  );
}

function FlashProgressView({
  progress,
  onCancel,
}: {
  progress: FlashProgress;
  /** Left out during a real write: stopping halfway would leave the saber without software. */
  onCancel?: () => void;
}) {
  return (
    <div className="space-y-3">
      <ProgressBar label={PHASE_LABELS[progress.phase]} fraction={progress.fraction} />
      {progress.message && <div className="text-ui-xs text-text-muted">{progress.message}</div>}
      {onCancel ? (
        <button type="button" onClick={onCancel} className={SECONDARY}>
          Cancel
        </button>
      ) : (
        <div className="text-ui-base font-semibold text-text-primary">
          <span aria-hidden="true">⚠</span> Keep the cable in and this page open until it finishes.
        </div>
      )}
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
