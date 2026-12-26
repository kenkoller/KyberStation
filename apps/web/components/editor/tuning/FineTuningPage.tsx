'use client';

import { useState } from 'react';
import { useBladeStore } from '@/stores/bladeStore';
import { changedParams, resetParams, TUNING_GROUPS, type ParamGroup } from '@/lib/quickSliders';
import { GrayNote, ParamControl } from './ParamControl';

const ALL = TUNING_GROUPS.flatMap((g) => g.params);
const button = 'min-h-[24px] text-ui-xs text-text-muted underline underline-offset-2 transition-colors hover:text-text-primary';

function Group({ group }: { group: ParamGroup }) {
  const changed = useBladeStore((s) => changedParams(group.params, s.config));
  const updateConfig = useBladeStore((s) => s.updateConfig);
  return (
    <section aria-label={group.label} className="rounded-panel border border-border-subtle bg-bg-surface/60 p-3">
      <div className="flex min-h-[24px] items-baseline justify-between gap-2">
        <h3 className="text-ui-sm font-semibold text-text-primary">{group.label}</h3>
        {changed > 0 && (
          <button type="button" className={button} data-help="reset-sliders" onClick={() => updateConfig(resetParams(group.params))}>
            Reset {changed}
          </button>
        )}
      </div>
      <p className="mb-2 text-ui-xs text-text-muted">{group.description}</p>
      <div className="space-y-2">
        {group.params.map((param) => <ParamControl key={param.key} param={param} />)}
      </div>
    </section>
  );
}

/** Groups with a slider in use, then the others. */
const inUseFirst = () => {
  const { config } = useBladeStore.getState();
  const used = (g: ParamGroup) => changedParams(g.params, config) > 0;
  return [...TUNING_GROUPS.filter(used), ...TUNING_GROUPS.filter((g) => !used(g))];
};

/** Every slider that works with any style, side by side. */
export function FineTuningPage() {
  const changed = useBladeStore((s) => changedParams(ALL, s.config));
  const updateConfig = useBladeStore((s) => s.updateConfig);
  // Settled when the page opens: nothing moves while someone drags a slider.
  const [groups] = useState(inUseFirst);
  return (
    <div data-testid="fine-tuning">
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(330px,100%),1fr))]">
        {groups.map((group) => <Group key={group.id} group={group} />)}
      </div>
      <div className="mt-3"><GrayNote params={ALL} /></div>
      {changed > 0 && (
        <button type="button" className={`${button} mt-1`} data-help="reset-sliders" onClick={() => updateConfig(resetParams(ALL))}>
          Reset all {changed} you changed
        </button>
      )}
    </div>
  );
}
