'use client';
import { goToPhase } from '@kyberstation/codegen';
import { toHex } from '@/lib/ledColor';
import { phaseTabs } from '@/lib/phases';
import { useBladeStore } from '@/stores/bladeStore';

/** Which phase the controls work on. Nothing for a design with one look. */
export function PhaseBar() {
  const config = useBladeStore((s) => s.config);
  const setConfig = useBladeStore((s) => s.setConfig);
  const tabs = phaseTabs(config);
  // Code of one's own drives the blade in every phase.
  if (tabs.length === 0 || config.importedRawCode) return null;
  return (
    <div role="group" aria-label="Phase to edit" data-help="phase-to-edit" className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border-subtle px-4 py-1.5">
      <span className="text-ui-xs text-text-secondary">You are editing</span>
      {tabs.map((t, i) => (
        <button key={t.id} type="button" aria-pressed={t.current} onClick={() => setConfig(goToPhase(config, i) as typeof config)}
          className={`flex min-h-[28px] phone:min-h-[44px] max-w-[160px] items-center gap-2 rounded border px-2.5 text-ui-sm ${t.current ? 'border-accent text-accent' : 'border-border-subtle text-text-primary hover:border-accent'}`}>
          <span aria-hidden className="h-3 w-3 shrink-0 rounded-full border border-border-light" style={{ backgroundColor: toHex(t.color) }} />
          <span className="truncate">{t.name}</span>
        </button>
      ))}
    </div>
  );
}
