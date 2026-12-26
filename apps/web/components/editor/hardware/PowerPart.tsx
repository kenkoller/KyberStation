'use client';

import { Fold } from '@/components/editor/gestures/Fold';
import { RadialGauge } from '@/components/shared/RadialGauge';
import { StatusSignal, type StatusVariant } from '@/components/shared/StatusSignal';
import { useSaberPower } from '@/hooks/useSaberPower';
import { BOARD_IDLE_MA } from '@/lib/powerDraw';
import { EstimateAssumptions } from './BatteryPicker';
import { Part, Problem } from './parts';
import { powerVerdict, type PowerVerdict } from './powerVerdict';

const SIGN: Readonly<Record<PowerVerdict['level'], StatusVariant>> = { fine: 'success', close: 'warning', over: 'error' };
/** The dial takes its color from the verdict, so the two always agree. */
const TIERS: Readonly<Record<PowerVerdict['level'], { warn: number; critical: number }>> = {
  fine: { warn: Infinity, critical: Infinity },
  close: { warn: 0, critical: Infinity },
  over: { warn: 0, critical: 0 },
};

function Fact({ label, value, testId }: { label: string; value: string; testId?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <dt className="text-ui-sm text-text-secondary">{label}</dt>
      <dd className="shrink-0 font-mono text-ui-sm tabular-nums text-text-primary" data-testid={testId}>{value}</dd>
    </div>
  );
}

const amps = (ma: number) => `${(ma / 1000).toFixed(1)} A`;
const time = (minutes: number) => (minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`);

/** What the whole saber draws with the open design, and how long the battery lasts. */
export function PowerPart() {
  const { stats, battery } = useSaberPower();
  const verdict = powerVerdict(stats, battery);
  const colors = stats.colorMA - BOARD_IDLE_MA;

  return (
    <Part title="Power" testId="hw-power" help="An estimate for the open design on your saber, at full brightness. It counts every strip in every blade, and the crystal chamber.">
      <div className="flex items-center gap-4" data-testid="hw-power-readout">
        <RadialGauge value={stats.colorMA / 1000} max={battery.maxDischargeA} unit="A" tiers={TIERS[verdict.level]} glyphPairing={false} size={112} className="shrink-0" />
        <div className="min-w-0 flex-1 space-y-1">
          <p data-testid="hw-headroom-signal" className="flex items-baseline gap-1.5 text-ui-base font-semibold text-text-primary">
            <span aria-hidden="true"><StatusSignal variant={SIGN[verdict.level]} size="md" compact /></span>
            {verdict.headline}
          </p>
          <p className="text-ui-sm text-text-secondary" data-testid={verdict.level === 'fine' ? undefined : `hw-${verdict.about}-warning`}>{verdict.says}</p>
        </div>
      </div>

      <dl className="divide-y divide-border-subtle">
        <Fact label="In this color, all the time" value={amps(stats.colorMA)} />
        <Fact label="In a flash with every LED white" value={amps(stats.peakMA)} testId="hw-peak-amps" />
        <Fact label="What the battery can give" value={`${battery.maxDischargeA} A`} />
        <Fact label="Running time, about" value={time(stats.runtimeMinutes)} testId="hw-runtime" />
      </dl>
      {stats.runtimeMinutes < 30 && (
        <Problem tone="warn">This battery lasts less than about 30 minutes. A bigger one or a darker color helps.</Problem>
      )}

      <Fold title="How we count" help="power-count">
        <div className="space-y-2 pb-1 pt-2">
          <dl className="divide-y divide-border-subtle">
            <Fact label="LEDs in all" value={stats.totalLEDs.toLocaleString('en-US')} testId="hw-all-leds" />
            <Fact label="On average, for the running time" value={amps(stats.avgMA)} />
          </dl>
          {([['R', stats.rMA, '#ef4444'], ['G', stats.gMA, '#22c55e'], ['B', stats.bMA, '#3b82f6']] as const).map(([name, ma, color]) => (
            <div key={name} className="flex items-center gap-2">
              <span className="w-4 font-mono text-ui-sm" style={{ color }}>{name}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-bg-deep">
                <div className="h-full rounded-full opacity-70" style={{ width: `${colors > 0 ? Math.min(100, (ma / colors) * 100) : 0}%`, background: color }} />
              </div>
              <span className="w-12 text-right font-mono text-ui-sm tabular-nums text-text-secondary">{amps(ma)}</span>
            </div>
          ))}
          <p className="text-ui-xs text-text-secondary" data-testid="hw-assumptions">
            <EstimateAssumptions /> The average takes a blade that is as bright as this about 60% of the time.
          </p>
        </div>
      </Fold>
    </Part>
  );
}
