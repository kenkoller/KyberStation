import { useEffect, useState } from 'react';
import type { BladeConfig, BladeTopology } from '@kyberstation/engine';
import { playMinute, type BatteryEstimate } from '@/lib/batteryEstimate';

/** Time the page may spend on it before letting the blade draw again. */
const SLICE_MS = 6;

/** Plays the typical minute in the background, again whenever the design changes. */
export function useBatteryEstimate(config: BladeConfig, topology: BladeTopology): BatteryEstimate | null {
  const [estimate, setEstimate] = useState<BatteryEstimate | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let minute: ReturnType<typeof playMinute> | undefined;
    const slice = () => {
      minute ??= playMinute(config, topology);
      const until = performance.now() + SLICE_MS;
      do {
        const step = minute.next();
        if (step.done) {
          setEstimate(step.value);
          return;
        }
      } while (performance.now() < until);
      timer = setTimeout(slice, 10);
    };
    // Wait for a slider to come to rest.
    timer = setTimeout(slice, 300);
    return () => clearTimeout(timer);
  }, [config, topology]);
  return estimate;
}
