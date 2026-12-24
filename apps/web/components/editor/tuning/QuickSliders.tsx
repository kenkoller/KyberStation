'use client';

import { DIRECTION, QUICK_ACCESS } from '@/lib/quickSliders';
import { whatItNeeds } from '@/lib/sliderHelp';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';
import type { BladeConfig as ExportConfig } from '@kyberstation/codegen';
import { GrayNote, ParamControl } from './ParamControl';

/** The few sliders people reach for most, and the way to all of them. */
export function QuickSliders({ onLeave }: { onLeave?: () => void }) {
  // Only shapes Brightness Wave, so it comes with it.
  const waves = useBladeStore((s) => whatItNeeds(s.config as unknown as ExportConfig, DIRECTION.key) === null);
  const setActiveSection = useUIStore((s) => s.setActiveSection);
  return (
    <div className="space-y-2">
      {QUICK_ACCESS.map((param) => <ParamControl key={param.key} param={param} />)}
      {waves && <ParamControl param={DIRECTION} />}
      <GrayNote params={QUICK_ACCESS} />
      <button
        type="button"
        data-help="page:fine-tuning"
        onClick={() => { setActiveSection('fine-tuning'); onLeave?.(); }}
        className="min-h-[28px] text-ui-sm text-accent underline underline-offset-2"
      >
        All sliders
      </button>
    </div>
  );
}
