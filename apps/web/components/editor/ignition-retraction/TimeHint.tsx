import type { TransitionStyle } from '@/lib/transitionCatalogs';
import { Button } from '../composition/parts';

/** Offers more time to an animation that would be over before you see it. */
export function TimeHint({ style, ms, onUse }: { style: TransitionStyle | undefined; ms: number; onUse: (ms: number) => void }) {
  if (!style?.goodMs || ms >= style.goodMs * 0.7) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-ui-sm text-text-secondary">
      <span>{style.label} needs time to show. About {(style.goodMs / 1000).toFixed(1)} s works well.</span>
      <Button onClick={() => onUse(style.goodMs!)}>Use {style.goodMs} ms</Button>
    </div>
  );
}
