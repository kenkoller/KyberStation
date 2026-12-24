'use client';

/**
 * DeliveryRail — persistent 50px bottom bar surfacing the ship-now
 * affordances on every tab.
 *
 * Spec: `docs/UI_OVERHAUL_v2_PROPOSAL.md` §7.
 *
 * Segments (left → right):
 *   [🗡 PROFILE ▾]  [EXPORT ▸]  [FLASH ▸]
 *   plus the card's free space and the USB connection, when they matter
 *
 * Mounts between the PerformanceBar (section 5b) and the DataTicker
 * (section 6) in WorkbenchLayout. Always visible regardless of tab —
 * per the proposal §7 "the core message is 'you can ship this at any
 * time'". PerformanceBar tab-gating (§13 / OV5) happens above; this
 * rail stays put.
 *
 * Responsive:
 *   - Desktop: full labels.
 *   - Tablet: glyphs + short labels, storage collapses to tier dot + %.
 *   - Mobile: icon-only.
 */

import { useState } from 'react';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { AddToQueueButton } from '@/components/editor/AddToQueueButton';
import { SaberProfileSwitcher } from '@/components/editor/SaberProfileSwitcher';
import { useOpened } from '@/components/shared/lazyPart';
import { CardWriterModal, FlashPanelModal } from '@/components/shared/lazyParts';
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
        className="font-mono uppercase tracking-[0.08em] text-text-muted text-ui-xs shrink-0"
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

// ─── EXPORT / FLASH action segments ──────────────────────────────────────────

interface ActionSegmentProps {
  label: string;
  shortLabel: string;
  glyph: string;
  onClick: () => void;
  ariaLabel: string;
  title: string;
  compact: boolean;
  /** Visual accent — EXPORT uses accent, FLASH uses status-warn (danger). */
  accent?: 'accent' | 'warn';
}

function ActionSegment({
  label,
  shortLabel,
  glyph,
  onClick,
  ariaLabel,
  title,
  compact,
  accent = 'accent',
}: ActionSegmentProps) {
  const textColor =
    accent === 'warn'
      ? 'rgb(var(--status-warn) / 1)'
      : 'rgb(var(--accent) / 1)';
  const borderColor =
    accent === 'warn'
      ? 'rgb(var(--status-warn) / 0.35)'
      : 'rgb(var(--accent) / 0.35)';
  const hoverBg =
    accent === 'warn'
      ? 'rgb(var(--status-warn) / 0.10)'
      : 'rgb(var(--accent) / 0.10)';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      title={title}
      className="flex items-center gap-1.5 px-3 h-8 rounded-chrome font-mono uppercase tracking-[0.08em] text-ui-xs transition-colors shrink-0"
      style={{
        color: textColor,
        border: `1px solid ${borderColor}`,
        background: 'rgb(var(--bg-deep) / 0.4)',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = hoverBg;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'rgb(var(--bg-deep) / 0.4)';
      }}
    >
      <span aria-hidden="true">{glyph}</span>
      <span>{compact ? shortLabel : label}</span>
      <span aria-hidden="true" className="text-text-muted">
        ▸
      </span>
    </button>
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
      <span className="font-mono uppercase tracking-[0.08em] text-text-muted text-ui-xs shrink-0">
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

/**
 * Persistent bottom rail. Mounted once in WorkbenchLayout section 5c,
 * between PerformanceBar (5b) and DataTicker (6). Rail height = 50px.
 *
 * The modals live inside this component's state so the rail is
 * self-contained — WorkbenchLayout doesn't need to know which modal is
 * open. Both modals portal-mount to document.body.
 */
export function DeliveryRail() {
  const [exportOpen, setExportOpen] = useState(false);
  const [flashOpen, setFlashOpen] = useState(false);
  const exportOpened = useOpened(exportOpen);
  const flashOpened = useOpened(flashOpen);

  // Observe viewport — below the desktop breakpoint (1024px) the rail
  // should compact labels to short forms (per §10 responsive table).
  // `useBreakpoint()` returns { breakpoint, isMobile, isTablet, isWide };
  // anything tablet or below collapses labels.
  const { breakpoint } = useBreakpoint();
  const compact = breakpoint === 'phone' || breakpoint === 'tablet';

  return (
    <>
      <section
        role="region"
        aria-label="Delivery rail"
        className="shrink-0 border-t border-border-subtle bg-bg-secondary/60 flex items-center"
        style={{ height: 50 }}
      >
        {/* PROFILE — left-most. Wraps SaberProfileSwitcher in compact mode
            so the dropdown opens upward (dropdown would otherwise collide
            with the rail's own 50px height). */}
        <SegmentWrapper ariaLabel="Active saber profile">
          <SaberProfileSwitcher variant="compact" glyph="🗡" />
          <AddToQueueButton />
        </SegmentWrapper>

        {/* Shown when the card is filling up. */}
        <StorageSegment compact={compact} />

        {/* EXPORT — asks which saber, then shows the way to it. */}
        <div className="flex items-center h-full px-2">
          <ActionSegment
            label="Export"
            shortLabel="EXP"
            glyph="⬇"
            onClick={() => setExportOpen(true)}
            ariaLabel="Export: put it on my saber"
            title="Choose which saber you have, and see how your design gets onto it"
            compact={compact}
            accent="accent"
          />
        </div>

        {/* FLASH — opens FlashPanel modal. */}
        <div className="flex items-center h-full px-2">
          <ActionSegment
            label="Flash"
            shortLabel="FLS"
            glyph="⚡"
            onClick={() => setFlashOpen(true)}
            ariaLabel="Flash: write new software to a Proffieboard"
            title="Write new software to a Proffieboard over USB, from this browser. Nobody has confirmed this way on a real saber yet."
            compact={compact}
            accent="warn"
          />
        </div>

        {/* Flex spacer — pushes CONN to the right. */}
        <div className="flex-1" />

        {/* Shown while a saber is connected. */}
        <ConnSegment compact={compact} />
      </section>

      {exportOpened && <CardWriterModal isOpen={exportOpen} onClose={() => setExportOpen(false)} />}
      {flashOpened && (
        <FlashPanelModal
          isOpen={flashOpen}
          onClose={() => setFlashOpen(false)}
          onOpenCardWriter={() => {
            setFlashOpen(false);
            setExportOpen(true);
          }}
        />
      )}
    </>
  );
}
