'use client';

import { useMemo, type ReactNode } from 'react';
import { StorageBudgetPanel } from '@/components/editor/StorageBudgetPanel';
import { useBatteryEstimate } from '@/hooks/useBatteryEstimate';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import { TYPICAL_MINUTE, hoursFrom } from '@/lib/batteryEstimate';
import { BATTERIES, exceedsBatteryMargin, resolveBattery } from '@/lib/batteryTypes';
import { sentence } from '@/lib/composition';
import { costOfDesigns, costOfPart, firmwareSpace, kilobytes, routesOf, withoutLayer, withoutReaction, withoutRoute } from '@/lib/firmwareCost';
import { BATTERY_DERATING, BOARD_IDLE_MA, BOARD_MAX_MA, MA_PER_CHANNEL } from '@/lib/powerDraw';
import { getParameter } from '@/lib/parameterGroups';
import { phaseTabs, removePhase } from '@/lib/phases';
import { driverName } from '@/lib/routing';
import { queuedDesigns } from '@/lib/saberPaths';
import { useBladeStore } from '@/stores/bladeStore';
import { usePresetListStore } from '@/stores/presetListStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { useUIStore } from '@/stores/uiStore';
import { getBladeStyle } from '../blade-style/styleCatalog';

/** Firmware space, battery and SD card, before you build anything. */
export function CostPage() {
  return (
    <div className="space-y-6">
      <FirmwareSpace />
      <Battery />
      <StorageBudgetPanel />
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3" aria-label={title}>
      <h3 className="text-ui-base font-semibold text-text-primary">{title}</h3>
      {children}
    </section>
  );
}

const NONE: NonNullable<ReturnType<typeof queuedDesigns>> = [];

/** Rows of a name, a number and a bar, the biggest first. */
function Rows({ label, rows }: { label: string; rows: Array<{ name: string; value: number; text: string }> }) {
  const most = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul aria-label={label} className="space-y-1">
      {rows.map((row, i) => (
        <li key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(40px,30%)_auto] items-center gap-3 text-ui-sm">
          <span className="min-w-0 break-words text-text-primary">{row.name}</span>
          <span aria-hidden className="h-1.5 rounded-full bg-bg-deep">
            <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(2, (Math.max(0, row.value) / most) * 100)}%` }} />
          </span>
          <span className="w-16 text-right font-mono tabular-nums text-text-secondary">{row.text}</span>
        </li>
      ))}
    </ul>
  );
}

function FirmwareSpace() {
  const config = useBladeStore((s) => s.config);
  const presetList = usePresetListStore((s) => s.entries);
  const editMode = useUIStore((s) => s.editMode);
  const profile = useSaberProfileStore((s) => s.getActiveProfile());
  const { boardId } = useBoardProfile();

  const hardwareProfileId = profile?.hardwareProfileId;
  const screen = profile?.hasScreen;
  const boardName = profile?.boardType ?? (boardId === 'proffie-v2.2' ? 'Proffie V2' : undefined);
  const queued = useMemo(() => queuedDesigns(profile, presetList), [profile, presetList]);
  const listed = queued !== null;
  const entries = queued ?? NONE;
  const space = useMemo(
    () => firmwareSpace(listed ? entries.map((e) => e.config) : [config], config, { hardwareProfileId, boardName, screen }, editMode),
    [listed, entries, config, hardwareProfileId, boardName, screen, editMode],
  );
  const parts = useMemo(() => {
    if (config.importedRawCode) return [];
    const layers = config.layers ?? [];
    const reactions = config.reactions ?? [];
    const routes = routesOf(config);
    const bare = { ...config, layers: undefined, reactions: undefined, modulation: undefined, phases: undefined };
    return [
      { name: `${getBladeStyle(config.style)?.label ?? config.style}, with its clashes and ignition`, value: costOfDesigns([bare], editMode) },
      ...phaseTabs(config).flatMap((phase, i) => (phase.current ? [] : [{ name: `Phase: ${phase.name}`, value: costOfPart(config, removePhase(config, i), editMode) }])),
      ...layers.map((l) => ({ name: `Layer: ${l.kind === 'style' ? getBladeStyle(l.style ?? 'stable')?.label ?? l.style : 'color'}`, value: costOfPart(config, withoutLayer(config, l.id), editMode) })),
      ...reactions.map((r) => ({ name: `Reaction: ${sentence(r)}`, value: costOfPart(config, withoutReaction(config, r.id), editMode) })),
      ...routes.map((b) => ({ name: `Route: ${driverName(b)} to ${getParameter(b.target)?.displayName ?? b.target}`, value: costOfPart(config, withoutRoute(config, b.id), editMode) })),
    ].map((row) => ({ ...row, text: kilobytes(row.value) }));
  }, [config, editMode]);

  if (!boardId.startsWith('proffie')) {
    return (
      <Section title="Firmware space">
        <p className="text-ui-sm text-text-secondary">Your board has fixed software, so designs take no firmware space on it.</p>
      </Section>
    );
  }

  const total = space.base + space.styles;
  const share = (total / space.limit) * 100;
  const own = costOfDesigns([config], editMode);
  const left = space.limit - total;
  return (
    <Section title="Firmware space">
      <p className="text-ui-sm text-text-primary">
        {listed ? `Your preset list of ${entries.length}` : 'This design'} makes a firmware of about{' '}
        <strong className="font-mono">{kilobytes(total)}</strong>, give or take {kilobytes(space.margin)}. The board has room for{' '}
        <span className="font-mono">{kilobytes(space.limit)}</span>.
      </p>
      <div role="meter" aria-label="Firmware space used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(share))}
        aria-valuetext={`${Math.round(share)}%`} className="flex h-3 overflow-hidden rounded-full bg-bg-deep border border-border-subtle">
        <span className="h-full bg-text-muted" style={{ width: `${(space.base / space.limit) * 100}%` }} />
        <span className="h-full" style={{ width: `${(space.styles / space.limit) * 100}%`, background: `rgb(var(${space.verdict === 'fits' ? '--accent' : space.verdict === 'close' ? '--status-warn' : '--status-error'}))` }} />
      </div>
      <p className="text-ui-sm text-text-secondary">
        ProffieOS with your prop file takes <span className="font-mono">{kilobytes(space.base)}</span> of it, your {listed ? 'designs' : 'design'}{' '}
        <span className="font-mono">{kilobytes(space.styles)}</span>.{' '}
        {space.verdict === 'over' ? 'This is too much: take designs out, or simplify the biggest ones.'
          : space.verdict === 'close' ? 'This is too close to call. Leave something out, or try it and see.'
          : `About ${Math.max(0, Math.floor((left - space.margin) / Math.max(1500, listed ? space.styles / entries.length : own)))} more like ${listed ? 'these' : 'it'} would fit.`}
      </p>
      {listed && (
        <>
          <h4 className="text-ui-sm text-text-secondary">What each preset adds</h4>
          <Rows label="Presets by firmware space" rows={entries.map((e, i) => ({ name: e.presetName, value: space.each[i]!, text: kilobytes(space.each[i]!) })).sort((a, b) => b.value - a.value)} />
          <p className="text-ui-xs text-text-muted">Presets share code, so these add up to less than the total.</p>
        </>
      )}
      <h4 className="text-ui-sm text-text-secondary">In this design, about {kilobytes(own)} on its own</h4>
      {parts.length > 0
        ? <Rows label="Parts of this design by firmware space" rows={parts.sort((a, b) => b.value - a.value)} />
        : <p className="text-ui-sm text-text-secondary">It runs on its own code, so there are no separate parts to list.</p>}
      <p className="text-ui-xs text-text-muted">
        An estimate from real builds of ProffieOS 7.12. Nine of ten builds we checked it on were within the margin. Only firmware you build yourself uses this space: presets on the SD card take none.
      </p>
    </Section>
  );
}

const hours = (h: number) => (h < 1 ? `${Math.round(h * 60)} minutes` : `${h.toFixed(1)} hours`);
const amps = (ma: number) => `${(ma / 1000).toFixed(1)} A`;

function Battery() {
  const config = useBladeStore((s) => s.config);
  const topology = useBladeStore((s) => s.topology);
  const batteryId = useUIStore((s) => s.batteryId);
  const customBattery = useUIStore((s) => s.customBattery);
  const setBatteryId = useUIStore((s) => s.setBatteryId);
  const estimate = useBatteryEstimate(config, topology);
  const battery = resolveBattery(batteryId, customBattery);
  const minute = TYPICAL_MINUTE.map((m) => `${m.label} (${m.share} s)`).join(', ');

  return (
    <Section title="Battery">
      <label className="flex flex-wrap items-center gap-2 text-ui-sm text-text-secondary">
        Battery
        <select value={batteryId} onChange={(e) => setBatteryId(e.target.value)}
          className="min-h-[28px] min-w-0 max-w-full rounded border border-border-light bg-bg-deep px-2 text-ui-sm text-text-primary">
          {BATTERIES.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
          <option value="custom">Your own, set on the Hardware page</option>
        </select>
      </label>
      {!estimate ? <p className="text-ui-sm text-text-secondary">Playing a typical minute…</p> : (
        <>
          <p className="text-ui-sm text-text-primary">
            About <strong className="font-mono">{hours(hoursFrom(battery.capacityMah, estimate.averageMa))}</strong> with the blade lit. It draws{' '}
            <span className="font-mono">{amps(estimate.averageMa)}</span> on average and up to <span className="font-mono">{amps(estimate.peakMa)}</span> for a moment ({estimate.peakAt}).
          </p>
          <Rows label="Current through the minute" rows={estimate.moments.map((m) => ({ name: m.label[0]!.toUpperCase() + m.label.slice(1), value: m.ma, text: amps(m.ma) }))} />
          {estimate.overBoard && (
            <p className="text-ui-sm" style={{ color: 'rgb(var(--status-warn))' }}>
              The peak is above the {BOARD_MAX_MA / 1000} A the board is meant for. Short flashes are common on sabers, but a blade that stays this bright runs hot.
            </p>
          )}
          {exceedsBatteryMargin(estimate.peakMa / 1000, battery.maxDischargeA) && (
            <p className="text-ui-sm" style={{ color: 'rgb(var(--status-error))' }}>
              The peak is close to or above the {battery.maxDischargeA} A this battery can give.
            </p>
          )}
        </>
      )}
      <p className="text-ui-xs text-text-muted">
        Counted from the lights in the preview over one minute: {minute}. Assumes {MA_PER_CHANNEL} mA for each color of an LED at full
        brightness, {BOARD_IDLE_MA} mA for the board, and {BATTERY_DERATING * 100}% of the battery’s rated capacity. Many LEDs draw less, and the
        speaker is not counted, so treat it as a guide.
      </p>
    </Section>
  );
}
