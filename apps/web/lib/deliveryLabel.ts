import type { BladeConfig } from '@kyberstation/engine';
import { customizedKnobs, getDeliverability, type DesignKnob } from '@/lib/deliverability';

export interface DeliveryLabel {
  label: 'SD card' | 'Needs firmware';
  detail: string;
}

/** What makes a blade itself. Lose one of these and it is a different blade. */
const CHARACTER: ReadonlySet<DesignKnob> = new Set<DesignKnob>(['style', 'swingReaction', 'modulation', 'layers', 'reactions', 'phases']);

const cache = new WeakMap<BladeConfig, DeliveryLabel>();

/** The simplest way to get this blade onto a saber. */
export function deliveryLabel(config: BladeConfig): DeliveryLabel {
  const known = cache.get(config);
  if (known) return known;
  if (config.importedRawCode) {
    const result: DeliveryLabel = { label: 'Needs firmware', detail: 'This blade is written in ProffieOS code. An SD card can’t carry that, so it has to be flashed.' };
    cache.set(config, result);
    return result;
  }
  const { knobs } = getDeliverability(config, 'proffie_runtime', { runtimeUseAdvancedVerb: true });
  const customized = customizedKnobs(config);
  const lost = knobs.some((k) => CHARACTER.has(k.knob) && k.capability === 'dropped-silently' && customized.has(k.knob));
  const exact = knobs.find((k) => k.knob === 'style')?.capability === 'deliverable' && !customized.has('effectLooks');
  const result: DeliveryLabel = lost
    ? { label: 'Needs firmware', detail: 'An SD card keeps only the colors. Flash firmware to get the whole effect.' }
    : config.otherBlades?.own?.some((blade) => blade?.look)
    ? { label: 'Needs firmware', detail: 'An SD card describes one blade. Flash firmware to give the other blades their own look.' }
    : {
        label: 'SD card',
        detail: exact
          ? 'Copy it to the SD card of a saber that supports it.'
          : 'Copy it to the SD card of a saber that supports it. The look is close, not exact.',
      };
  cache.set(config, result);
  return result;
}
