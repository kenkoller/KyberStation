'use client';
import { useState } from 'react';
import { ownLook, wholeDesign, designOfBlade } from '@kyberstation/codegen';
import { goToBlade, useBlades } from '@/lib/blades';
import { phaseTabs } from '@/lib/phases';
import { toHex } from '@/lib/simple/design';
import { useBladeStore } from '@/stores/bladeStore';
import { BladeLookTools } from './BladeLookTools';

/** Which blade the controls work on. Nothing for a saber whose blades can't look different. */
export function BladeBar() {
  const { names, edited } = useBlades();
  const config = useBladeStore((s) => s.config);
  const [open, setOpen] = useState(false);
  if (names.length === 0) return null;
  const own = Boolean(ownLook(config, edited)?.look);
  const phases = phaseTabs(wholeDesign(config)).length > 0;
  return (
    <div className="shrink-0 border-b border-border-subtle px-4 py-1.5">
      <div role="group" aria-label="Blade to edit" data-help="blade-to-edit" className="flex flex-wrap items-center gap-2">
        <span className="text-ui-xs text-text-secondary">You are editing</span>
        {names.map((name, blade) => (
          <button key={name} type="button" aria-pressed={blade === edited} onClick={() => goToBlade(blade)}
            className={`flex min-h-[28px] items-center gap-2 rounded border px-2.5 text-ui-sm ${blade === edited ? 'border-accent text-accent' : 'border-border-subtle text-text-primary hover:border-accent'}`}>
            <span aria-hidden className="h-3 w-3 shrink-0 rounded-full border border-border-light" style={{ backgroundColor: toHex(designOfBlade(config, blade).baseColor) }} />
            {name}
          </button>
        ))}
        {edited > 0 && (
          <button type="button" aria-expanded={open} data-help="blade-look" onClick={() => setOpen(!open)}
            className="min-h-[28px] px-1 text-ui-sm text-text-primary underline hover:text-accent">
            {open ? 'Close' : 'Look of this blade'}
          </button>
        )}
      </div>
      {edited > 0 && (
        <p className="mt-1 text-ui-xs text-text-secondary">
          {own
            ? `It has a look of its own${phases ? ', and keeps it in every phase of the main blade' : ''}.`
            : `It looks like the main blade${phases ? ' in every phase' : ''}. Once you change something here, it has a look of its own${phases ? ' and no phases' : ''}.`}
        </p>
      )}
      {edited > 0 && open && <div className="mt-2 pb-1"><BladeLookTools blade={edited} onDone={() => setOpen(false)} /></div>}
    </div>
  );
}
