import type { BladeConfig } from '@kyberstation/engine';
import { deliveryLabel } from '@/lib/deliveryLabel';

/** How this blade can get onto a saber. */
export function DeliveryBadge({ config }: { config: BladeConfig }): JSX.Element {
  const { label, detail } = deliveryLabel(config);
  return (
    <span
      title={detail}
      className="inline-block whitespace-nowrap rounded border border-border-light px-1.5 py-0.5 text-ui-xs text-text-secondary"
    >
      {label}
    </span>
  );
}
