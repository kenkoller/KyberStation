'use client';

import { useMemo } from 'react';
import { useWholeDesign } from '@/lib/blades';
import { useBladeStore } from '@/stores/bladeStore';
import { useHistoryStore } from '@/stores/historyStore';
import { useUserPresetStore } from '@/stores/userPresetStore';
import { useWebusbStore, type WebUSBConnectionStatus } from '@/stores/webusbStore';
import type { StatusVariant } from '@/components/shared/StatusSignal';
import { BoardPicker } from '@/components/shared/BoardPicker';
import { FitsYourSaber } from '@/components/shared/FitsYourSaber';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import { pickBoard } from '@/lib/changeSaber';
import { BOARD_MAX_MA } from '@/lib/powerDraw';
import { useSaberPower } from '@/hooks/useSaberPower';
import { useStorageBudget } from '@/lib/storageBudget';

const amps = (ma: number) => `${(ma / 1000).toFixed(1)} A`;

const TONES = {
  plain: 'text-text-secondary',
  warn: 'text-[rgb(var(--status-warn))]',
  error: 'text-[rgb(var(--status-error))]',
  ok: 'text-[rgb(var(--status-ok))]',
};

export function StatusNote({ tone = 'plain', title, children }: {
  tone?: keyof typeof TONES;
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <span className={`shrink-0 text-ui-sm ${TONES[tone]}`} title={title}>
      {children}
    </span>
  );
}

/** Estimated draw with every LED on, against the tighter of board and battery. */
function usePower() {
  const { stats, battery: { maxDischargeA } } = useSaberPower();
  const battery = maxDischargeA * 1000;
  return { draw: stats.colorMA, limit: Math.min(BOARD_MAX_MA, battery), limitedBy: battery < BOARD_MAX_MA ? 'battery' : 'board' };
}

/** The open design was changed and matches none of the saved blades. */
function useUnsavedChanges(): boolean {
  const changed = useHistoryStore((s) => s.past.length > 1);
  const config = useWholeDesign();
  const saved = useUserPresetStore((s) => s.presets);
  return useMemo(() => {
    if (!changed) return false;
    const current = JSON.stringify(config);
    return !saved.some((p) => JSON.stringify(p.config) === current);
  }, [changed, config, saved]);
}

/** What the open design is called. */
export function DesignTitle({ className = 'min-w-0 max-w-[280px]' }: { className?: string }) {
  const name = useBladeStore((s) => s.config.name);
  return <span className={`${className} truncate text-ui-sm text-text-primary`} title={name || undefined}>{name || 'My blade'}</span>;
}

/** What the design is called, whether it fits the saber, and anything that needs attention. */
export function DesignStatus({ named = true, scroll = false }: { named?: boolean; scroll?: boolean }) {
  const unsaved = useUnsavedChanges();
  const { draw, limit, limitedBy } = usePower();
  return (
    <>
      {named && <DesignTitle className={scroll ? 'max-w-[40vw] shrink-0' : undefined} />}
      <FitsYourSaber short />
      {unsaved && (
        <StatusNote title="This browser remembers the open design. Press Save to keep it under My blades.">
          Not saved yet
        </StatusNote>
      )}
      {draw > limit && (
        <StatusNote
          tone="warn"
          title={`An estimate with every LED lit. Your ${limitedBy} allows ${amps(limit)}. A lower brightness or fewer LEDs brings it down.`}
        >
          Too much power: {amps(draw)} of {amps(limit)}
        </StatusNote>
      )}
    </>
  );
}

// ─── Connection-display helper ──────────────────────────────────────────────
//
// Pure function mapping the global `webusbStore` status (six-state enum)
// into the StatusBar's three-channel render: a `StatusSignal` variant,
// a display string, and a color class. Lives outside the component so
// TypeScript can exhaustively check the union and the test file can
// import it directly.

interface ConnDisplay {
  status: WebUSBConnectionStatus;
  variant: StatusVariant;
  text: string;
  colorClass: string;
}

/** Truncate an arbitrary device name to fit alongside CONN. */
function truncateDeviceName(name: string, max = 24): string {
  if (name.length <= max) return name;
  return name.slice(0, max - 1) + '…';
}

function getConnectionDisplay(
  status: WebUSBConnectionStatus,
  deviceName: string | null,
): ConnDisplay {
  switch (status) {
    case 'connecting':
      return {
        status,
        variant: 'alert',
        text: 'Connecting…',
        colorClass: 'text-[rgb(var(--status-warn))]',
      };
    case 'connected': {
      const suffix = deviceName ? ` · ${truncateDeviceName(deviceName)}` : '';
      return {
        status,
        variant: 'success',
        text: `Connected${suffix}`,
        colorClass: 'text-[rgb(var(--status-ok))]',
      };
    }
    case 'flashing':
      return {
        status,
        variant: 'alert',
        text: 'Flashing…',
        colorClass: 'text-[rgb(var(--status-warn))]',
      };
    case 'verifying':
      return {
        status,
        variant: 'alert',
        text: 'Verifying…',
        colorClass: 'text-[rgb(var(--status-warn))]',
      };
    case 'error':
      return {
        status,
        variant: 'error',
        text: 'Problem with the USB connection',
        colorClass: 'text-[rgb(var(--status-error))]',
      };
    case 'idle':
    default:
      return {
        status,
        variant: 'alert',
        text: 'Not connected',
        colorClass: 'text-[rgb(var(--status-warn))]',
      };
  }
}

// Exported for the unit tests in `apps/web/tests/webusbStore.test.ts`.
export { getConnectionDisplay as getStatusBarConnectionDisplay };

// ─── Component ───────────────────────────────────────────────────────────────

/** `scroll` is the phone version: taller, and wide content scrolls sideways. */
export type StatusBarMode = 'default' | 'scroll';

/**
 * The bar under the phone and tablet editors. It names the design and the
 * board; everything else shows up only when there is something to report.
 */
export function StatusBar({ mode = 'default' }: { mode?: StatusBarMode } = {}) {
  const { boardId } = useBoardProfile();
  const status = useWebusbStore((s) => s.status);
  const conn = getConnectionDisplay(status, useWebusbStore((s) => s.deviceName));
  const { tier, usageFraction } = useStorageBudget();
  const scroll = mode === 'scroll';
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Status bar"
      className={`shrink-0 border-b border-border-subtle bg-bg-secondary flex items-center gap-4 whitespace-nowrap select-none px-3 ${
        scroll ? 'mobile-statusbar-scroll overflow-x-auto overflow-y-hidden' : 'overflow-hidden'
      }`}
      style={{
        height: scroll ? 'var(--statusbar-h, 36px)' : '2rem',
        // The faded edge hints that there is more to scroll to.
        maskImage: scroll ? 'linear-gradient(to right, black calc(100% - 24px), transparent)' : undefined,
      }}
    >
      <DesignStatus scroll={scroll} />
      {status !== 'idle' && <span className={`shrink-0 text-ui-sm ${conn.colorClass}`}>{conn.text}</span>}
      {tier !== 'ok' && (
        <StatusNote tone={tier === 'error' ? 'error' : 'warn'}>
          SD card {Math.round(usageFraction * 100)}% full
        </StatusNote>
      )}
      <div className="ml-auto shrink-0" data-statusbar-board>
        <BoardPicker variant="inline" selectedBoardId={boardId} onSelect={pickBoard} />
      </div>
    </div>
  );
}
