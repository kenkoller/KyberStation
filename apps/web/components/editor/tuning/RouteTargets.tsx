'use client';

import { TUNING_GROUPS } from '@/lib/quickSliders';
import { whyNoRoute } from '@/lib/routing';
import { ParamControl } from './ParamControl';

const SLIDERS = [...new Map(TUNING_GROUPS.flatMap((g) => g.params).map((p) => [p.key, p])).values()]
  .filter((p) => p.type === 'slider' && whyNoRoute(p.key) === null);

/** The sliders a source can move. Drop one on its slider, or press the source and then the slider's name. */
export function RouteTargets() {
  return (
    <section aria-label="Sliders" className="border-t border-border-subtle pt-3" data-testid="route-targets">
      <p className="mb-2 text-ui-xs text-text-muted">
        Or drag a source from the list on the left onto a slider here.
      </p>
      <div className="grid gap-x-6 gap-y-2 [grid-template-columns:repeat(auto-fill,minmax(min(330px,100%),1fr))]">
        {SLIDERS.map((param) => <ParamControl key={param.key} param={param} />)}
      </div>
    </section>
  );
}
