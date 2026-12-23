'use client';

// ─── SavePresetButton — v1 user-preset save ──────────────────────────────
//
// Renders a compact "Save" button for the action bar. It opens the shared
// save panel (SaveDialog), which names the design and stores it.

import { useState } from 'react';
import { SaveDialog } from '@/components/simple/SaveDialog';

export function SavePresetButton(): JSX.Element {
  const [saving, setSaving] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setSaving(true)}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-ui-xs font-mono uppercase tracking-wider transition-all border border-accent-border/50 text-accent bg-accent-dim/20 hover:border-accent hover:bg-accent-dim/40 disabled:opacity-50"
        title="Save current design as a preset"
        aria-label="Save current design as a preset"
        data-testid="save-preset-button"
      >
        <span aria-hidden="true">★</span>
        <span>Save</span>
      </button>
      {saving && <SaveDialog onClose={() => setSaving(false)} />}
    </>
  );
}
