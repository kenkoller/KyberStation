'use client';

// ─── The left end of the bottom bar: your saber, and the list for it ───
//
// It stays on every page. The card's free space and the USB connection show
// when they matter.

import { useBreakpoint } from '@/hooks/useBreakpoint';
import { AddToQueueButton } from '@/components/editor/AddToQueueButton';
import { SaberListButton } from '@/components/shared/SaberListButton';
import { SaberProfileSwitcher } from '@/components/editor/SaberProfileSwitcher';
import {
  useStorageBudget,
  type StorageTier,
  STORAGE_WARN_FRACTION,
  STORAGE_ERROR_FRACTION,
} from '@/lib/storageBudget';
import { useWebusbStore, type WebUSBConnectionStatus } from '@/stores/webusbStore';
import { formatBytes } from '@kyberstation/engine';

// ─── Tier → CSS color token mapping ──────────────────────────────────────────
//
// Pure function so the regression test can verify the mapping without
// a DOM. Follows the six-status-color family (§6 UX_NORTH_STAR).

export function tierColor(tier: StorageTier): string {
  switch (tier) {
    case 'error':
      return 'rgb(var(--status-error) / 1)';
    case 'warn':
      return 'rgb(var(--status-warn) / 1)';
    case 'ok':
    default:
      return 'rgb(var(--status-ok) / 1)';
  }
}

/** Threshold boundaries exported so tests can verify the classification. */
export const STORAGE_TIER_BOUNDARIES = {
  warn: STORAGE_WARN_FRACTION,
  error: STORAGE_ERROR_FRACTION,
} as const;

// ─── Segment primitives ──────────────────────────────────────────────────────

interface SegmentWrapperProps {
  children: React.ReactNode;
  /** Optional ARIA label for the segment region. */
  ariaLabel?: string;
  className?: string;
}

function SegmentWrapper({ children, ariaLabel, className = '' }: SegmentWrapperProps) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`flex items-center gap-1.5 px-3 h-full ${className}`}
    >
      {children}
    </div>
  );
}

// ─── STORAGE segment ─────────────────────────────────────────────────────────

function StorageSegment({ compact }: { compact: boolean }) {
  const { budget, tier, usageFraction } = useStorageBudget();
  if (tier === 'ok') return null;
  const color = tierColor(tier);
  const usedLabel = formatBytes(budget.totalBytes);
  const capLabel = formatBytes(budget.cardSizeBytes);
  const percentLabel = `${Math.round(usageFraction * 100)}%`;

  // Title reads the full context even when the label is compact — screen
  // readers + tooltip hover both get the full story.
  const title = `Your sounds and settings take about ${usedLabel} of the ${capLabel} on the SD card (${percentLabel})`;

  return (
    <SegmentWrapper ariaLabel="Storage usage">
      <span
        aria-hidden="true"
        className="inline-block w-1.5 h-1.5 rounded-full shrink-0"
        style={{
          background: color,
          boxShadow: `0 0 6px ${color.replace(' / 1)', ' / 0.6)')}`,
        }}
      />
      <span
        className="text-text-muted text-ui-xs shrink-0"
      >
        SD card
      </span>
      <span
        className="font-mono tabular-nums text-ui-xs whitespace-nowrap"
        style={{ color }}
        title={title}
      >
        {compact
          ? percentLabel
          : `${usedLabel} / ${capLabel}`}
      </span>
    </SegmentWrapper>
  );
}

// ─── CONN segment (live from webusbStore, mirrors StatusBar CONN) ───────────
//
// Reads from the same global `useWebusbStore` the StatusBar consumes, so
// the rail + the bar are always in sync. FlashPanel is the publisher;
// this surface is purely a read-only mirror.
//
// The ≤16-char `deviceName` budget in compact mode keeps the label from
// shoving the buttons at narrow viewports.

interface ConnDisplay {
  text: string;
  color: string;
}

/** Truncate to fit the compact-mode budget. Pure helper, exported for tests. */
export function compactDeviceName(name: string, max = 16): string {
  if (name.length <= max) return name;
  return name.slice(0, max - 1) + '…';
}

export function deliveryRailConnDisplay(
  status: WebUSBConnectionStatus,
  deviceName: string | null,
  compact: boolean,
): ConnDisplay {
  switch (status) {
    case 'connecting':
      return {
        text: compact ? 'CONN…' : 'CONNECTING…',
        color: 'rgb(var(--status-warn) / 1)',
      };
    case 'connected': {
      if (!deviceName) {
        return { text: 'READY', color: 'rgb(var(--status-ok) / 1)' };
      }
      const name = compact ? compactDeviceName(deviceName) : deviceName;
      return {
        text: compact ? name : `READY · ${name}`,
        color: 'rgb(var(--status-ok) / 1)',
      };
    }
    case 'flashing':
      return {
        text: compact ? 'FLASH…' : 'FLASHING…',
        color: 'rgb(var(--status-warn) / 1)',
      };
    case 'verifying':
      return {
        text: compact ? 'VERIFY…' : 'VERIFYING…',
        color: 'rgb(var(--status-warn) / 1)',
      };
    case 'error':
      return { text: 'ERROR', color: 'rgb(var(--status-error) / 1)' };
    case 'idle':
    default:
      return { text: 'IDLE', color: 'rgb(var(--status-warn) / 1)' };
  }
}

function ConnSegment({ compact }: { compact: boolean }) {
  const status = useWebusbStore((s) => s.status);
  const deviceName = useWebusbStore((s) => s.deviceName);
  if (status === 'idle') return null;
  const { text, color } = deliveryRailConnDisplay(status, deviceName, compact);
  return (
    <SegmentWrapper ariaLabel="WebUSB connection status">
      <span
        aria-hidden="true"
        className="inline-block w-1.5 h-1.5 rounded-full shrink-0"
        style={{
          background: color,
          boxShadow: `0 0 6px ${color.replace(' / 1)', ' / 0.6)')}`,
        }}
      />
      <span className="text-text-muted text-ui-xs shrink-0">
        Saber
      </span>
      <span
        className="font-mono tabular-nums text-ui-xs whitespace-nowrap"
        style={{ color }}
        title={deviceName ?? undefined}
      >
        {text}
      </span>
    </SegmentWrapper>
  );
}

// ─── Main DeliveryRail ───────────────────────────────────────────────────────

export function DeliveryRail() {
  // Observe viewport — below the desktop breakpoint (1024px) the rail
  // should compact labels to short forms (per §10 responsive table).
  // `useBreakpoint()` returns { breakpoint, isMobile, isTablet, isWide };
  // anything tablet or below collapses labels.
  const { breakpoint } = useBreakpoint();
  const compact = breakpoint === 'phone' || breakpoint === 'tablet';

  return (
    <section
      role="region"
      aria-label="Your saber"
      className="flex h-full shrink-0 items-center"
    >
      <SegmentWrapper ariaLabel="Active saber profile">
        <SaberProfileSwitcher variant="compact" glyph="🗡" />
        <AddToQueueButton />
        <SaberListButton className="inline-flex min-h-7 items-center whitespace-nowrap rounded-interactive border border-border-subtle px-2.5 text-ui-xs text-text-secondary hover:border-border-light hover:text-text-primary" />
      </SegmentWrapper>

      {/* Shown when the card is filling up. */}
      <StorageSegment compact={compact} />

      {/* Shown while a saber is connected. */}
      <ConnSegment compact={compact} />
    </section>
  );
}
