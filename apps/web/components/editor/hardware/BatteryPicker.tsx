import { BATTERIES, LEAST_HOLDS, MOST_CELLS, OWN_BATTERY, resolveBattery, USUAL_BATTERY, type SaberBattery } from '@/lib/batteryTypes';
import { BATTERY_DERATING, BOARD_IDLE_MA, MA_PER_CHANNEL } from '@/lib/powerDraw';
import { link, NumberField, PickOne } from './parts';

const HOLDS = [100, 90, 80, 70, 60, 50, LEAST_HOLDS];

/** The battery in a saber: one we know, or the numbers printed on yours. */
export function BatteryPicker({ battery = USUAL_BATTERY, onPick }: { battery?: SaberBattery; onPick: (battery: SaberBattery) => void }) {
  const own = battery.id === OWN_BATTERY;
  const { source, notes, ...all } = resolveBattery(battery);
  const change = (part: Partial<SaberBattery>) => onPick({ ...battery, ...part });
  const pick = (id: string) => {
    const { cells, holds } = battery;
    const last = resolveBattery({ id: battery.id, capacityMah: battery.capacityMah, maxDischargeA: battery.maxDischargeA });
    onPick({ id, cells, holds, ...(id === OWN_BATTERY && { capacityMah: last.capacityMah, maxDischargeA: last.maxDischargeA }) });
  };
  return (
    <div className="space-y-3">
      <PickOne label="Which battery" help="What is in your saber. Only the estimates use it; your saber gets no setting for it." value={battery.id} onPick={pick}>
        {BATTERIES.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
        <option value={OWN_BATTERY}>My own battery (type its numbers)</option>
      </PickOne>
      <div className="grid grid-cols-2 gap-3">
        {own && (
          <>
            <NumberField label="Capacity in mAh" help="Printed on the battery." value={battery.capacityMah} min={100} max={20000} onChange={(n) => change({ capacityMah: n })} testId="hw-battery-mah" />
            <NumberField label="Most amps without a break" help="Shops call it continuous discharge, or CDR. Not the higher number for short bursts." value={battery.maxDischargeA} min={0.5} max={100} step={0.1} onChange={(n) => change({ maxDischargeA: n })} testId="hw-battery-amps" />
          </>
        )}
        <PickOne label="How many of them" help="Batteries side by side (in parallel). Each adds its capacity and its amps." value={battery.cells ?? 1} onPick={(n) => change({ cells: Number(n) })}>
          {Array.from({ length: MOST_CELLS }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
        </PickOne>
        <PickOne label="How much it still holds" help="An old battery holds less than a new one. If your saber used to run for an hour and now runs for 45 minutes, that is about 80%." value={battery.holds ?? 100} onPick={(n) => change({ holds: Number(n) })}>
          {HOLDS.map((h) => <option key={h} value={h}>{h === 100 ? 'As new' : `About ${h}%`}</option>)}
        </PickOne>
      </div>
      <p className="text-ui-xs text-text-muted" data-testid="hw-battery-spec">
        We count with <span className="font-mono">{Math.round(all.capacityMah).toLocaleString('en-US')}</span> mAh and up to <span className="font-mono">{all.maxDischargeA}</span> A.
        {notes && ` ${notes}`}
        {source && <>{' '}<a href={source} target="_blank" rel="noreferrer" className={link}>Where these numbers are from</a></>}
      </p>
    </div>
  );
}

/** What every power estimate takes for granted. */
export function EstimateAssumptions() {
  return (
    <>
      Assumes {MA_PER_CHANNEL} mA for each color of an LED at full brightness, {BOARD_IDLE_MA} mA for the board, and that you use{' '}
      {BATTERY_DERATING * 100}% of what the battery holds. Many LEDs draw less, and the speaker is not counted, so treat it as a guide.
    </>
  );
}
