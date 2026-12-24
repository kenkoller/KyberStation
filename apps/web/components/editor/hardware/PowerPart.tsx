'use client';

import { RadialGauge } from '@/components/shared/RadialGauge';
import { StatusSignal } from '@/components/shared/StatusSignal';
import { useSaberPower } from '@/hooks/useSaberPower';
import { exceedsBatteryMargin } from '@/lib/batteryTypes';
import { BOARD_IDLE_MA, BOARD_MAX_MA, classifyHeadroom, headroomLabel, HEADROOM_THRESHOLDS } from '@/lib/powerDraw';
import { useUIStore } from '@/stores/uiStore';
import { EstimateAssumptions } from './BatteryPicker';
import { Field, Part, Problem } from './parts';

const BOARD_AMPS = BOARD_MAX_MA / 1000;

function Fact({ label, value, testId }: { label: string; value: string; testId?: string }) {
  return (
    <div className="rounded-panel border border-border-subtle bg-bg-surface p-2">
      <div className="text-ui-xs text-text-muted">{label}</div>
      <div className="font-mono text-ui-sm tabular-nums text-text-secondary" data-testid={testId}>{value}</div>
    </div>
  );
}

const time = (minutes: number) => (minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`);

/** What the whole saber draws with the open design, and how long the battery lasts. */
export function PowerPart() {
  const { stats, battery } = useSaberPower();
  const brightness = useUIStore((s) => s.brightness);
  const setBrightness = useUIStore((s) => s.setBrightness);
  const peak = stats.peakMA / 1000;
  const colors = stats.colorMA - BOARD_IDLE_MA;
  const headroom = headroomLabel(stats);

  return (
    <Part title="Power" testId="hw-power" help="An estimate for the open design on your saber. It counts every strip in every blade, and the crystal chamber.">
      <Field label="Brightness" help="Brightness of the preview, and part of this estimate. It is not exported: your saber runs at full brightness.">
        {(id) => (
          <span className="flex items-center gap-2">
            <input id={id} type="range" min={0} max={100} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="h-6 flex-1 accent-accent" data-testid="hw-brightness" />
            <span className="w-10 text-right font-mono text-ui-xs tabular-nums text-text-secondary">{brightness}%</span>
          </span>
        )}
      </Field>

      <div className="flex items-center gap-4 rounded-panel border border-border-subtle bg-bg-surface p-3" data-testid="hw-power-readout">
        <RadialGauge
          value={stats.colorMA / 1000}
          max={BOARD_AMPS}
          unit="A"
          label="THIS COLOR"
          tiers={{ warn: BOARD_AMPS * HEADROOM_THRESHOLDS.warn, critical: BOARD_AMPS * HEADROOM_THRESHOLDS.critical }}
          glyphPairing
          size={120}
          pulseOnThresholdCrossing
        />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-mono text-lg font-bold tabular-nums text-text-primary" data-testid="hw-peak-amps">{peak.toFixed(1)} A</span>
            <span className="text-ui-xs text-text-muted">with every LED white</span>
          </p>
          <p className="text-ui-xs text-text-muted">{BOARD_AMPS.toFixed(1)} A is what we count with for the board</p>
          <div data-testid="hw-headroom-signal">
            <StatusSignal variant={classifyHeadroom(stats)} size="sm" label={headroom}>{headroom}</StatusSignal>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Fact label="LEDs in all" value={stats.totalLEDs.toLocaleString('en-US')} testId="hw-all-leds" />
        <Fact label="Running time, about" value={time(stats.runtimeMinutes)} testId="hw-runtime" />
        <Fact label="This color, on average" value={`${stats.avgMA.toLocaleString('en-US')} mA`} />
        <Fact label="With every LED white" value={`${stats.peakMA.toLocaleString('en-US')} mA`} />
      </div>

      <div className="space-y-1.5 rounded-panel border border-border-subtle bg-bg-surface p-3">
        <div className="text-ui-xs text-text-muted">Red, green and blue</div>
        {([['R', stats.rMA, '#ef4444'], ['G', stats.gMA, '#22c55e'], ['B', stats.bMA, '#3b82f6']] as const).map(([name, ma, color]) => (
          <div key={name} className="flex items-center gap-2">
            <span className="w-4 font-mono text-ui-xs" style={{ color }}>{name}</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-bg-deep">
              <div className="h-full rounded-full opacity-70" style={{ width: `${colors > 0 ? Math.min(100, (ma / colors) * 100) : 0}%`, background: color }} />
            </div>
            <span className="w-16 text-right font-mono text-ui-xs tabular-nums text-text-muted">{ma} mA</span>
          </div>
        ))}
      </div>

      {exceedsBatteryMargin(peak, battery.maxDischargeA) && (
        <Problem testId="hw-battery-warning">
          At its brightest your saber asks for {peak.toFixed(1)} A. The battery ({battery.label}) is made for up to {battery.maxDischargeA} A.
          Use one that can give more, or keep long full-white flashes out of the design.
        </Problem>
      )}
      {stats.overLimit && (
        <Problem testId="hw-overlimit-warning" tone="warn">
          All LEDs in full white would take {peak.toFixed(1)} A, more than the {BOARD_AMPS} A we warn at. Short flashes are common on sabers. Long ones run hot.
        </Problem>
      )}
      {stats.runtimeMinutes < 30 && !stats.overLimit && (
        <Problem tone="warn">This battery lasts less than about 30 minutes. A bigger one or a darker color helps.</Problem>
      )}
      <p className="text-ui-xs text-text-muted" data-testid="hw-assumptions">
        <EstimateAssumptions /> The average takes a blade that is as bright as this about 60% of the time.
      </p>
    </Part>
  );
}
