import { useMemo } from 'react';
import { litPartOf } from '@kyberstation/codegen';
import { resolveBattery, oldBattery, type Battery } from '@/lib/batteryTypes';
import { computePowerDraw, type PowerDrawStats } from '@/lib/powerDraw';
import { allLeds, lightsOf, type LightCount } from '@/lib/saberSetup';
import { useWholeDesign } from '@/lib/blades';
import { useBladeStore } from '@/stores/bladeStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { useUIStore } from '@/stores/uiStore';

export interface SaberPower {
  battery: Battery;
  /** Every light of the saber in use. */
  lights: LightCount;
  /** With all of them lit in the design's color. */
  stats: PowerDrawStats;
}

/** What the saber in use asks of its battery with the open design. Every estimate starts here. */
export function useSaberPower(): SaberPower {
  const saber = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const topology = useBladeStore((s) => s.topology);
  const config = useWholeDesign();
  const { baseColor, ledCount, stripType } = config;
  const part = litPartOf(config);
  const brightnessPct = useUIStore((s) => s.brightness);
  const chosen = saber?.battery;
  const battery = useMemo(() => resolveBattery(chosen ?? (saber ? undefined : oldBattery())), [chosen, saber]);
  const lights = useMemo(() => lightsOf(saber, { stripType }), [saber, stripType]);
  const stats = useMemo(
    () => computePowerDraw({ ledCount, stripType, baseColor, brightnessPct, allLeds: allLeds(topology, lights, part), capacityMah: battery.capacityMah }),
    [ledCount, stripType, baseColor, brightnessPct, topology, lights, part, battery.capacityMah],
  );
  return { battery, lights, stats };
}
