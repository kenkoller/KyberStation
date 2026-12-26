'use client';

// ─── SavePresetButton — v1 user-preset save ──────────────────────────────
//
// Renders a compact "Save" button for the action bar. It opens the shared
// save panel (SaveDialog), which names the design and stores it.

import { useState } from 'react';
import { SaveDialog } from '@/components/simple/SaveDialog';

export function SavePresetButton({ phone = false }: { /** The word alone, large enough for a thumb. */ phone?: boolean }): JSX.Element {
  const [saving, setSaving] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setSaving(true)}
        className={`inline-flex shrink-0 items-center justify-center gap-1 rounded border border-accent-border bg-accent-dim text-accent transition-colors hover:border-accent ${phone ? 'h-11 min-w-[44px] px-1.5 text-ui-sm' : 'h-10 px-2.5 text-ui-xs desktop:h-7'}`}
        title="Keep this blade in My blades"
        aria-label="Save this design"
        data-testid="save-preset-button"
      >
        {!phone && <span aria-hidden="true">★</span>}
        Save
      </button>
      {saving && <SaveDialog onClose={() => setSaving(false)} />}
    </>
  );
}
