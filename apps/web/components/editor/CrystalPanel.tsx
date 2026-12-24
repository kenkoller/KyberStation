'use client';

import { useMemo, useRef } from 'react';
import dynamic from 'next/dynamic';
import { useWholeDesign } from '@/lib/blades';
import { CRYSTAL_FORMS, selectForm, type AnimationTrigger, type CrystalHandle } from '@/lib/crystal';
import { encodeGlyphFromConfig } from '@/lib/sharePack/kyberGlyph';
import { toast } from '@/lib/toastManager';

const KyberCrystal = dynamic(() => import('@/lib/crystal/reactComponent').then((m) => m.KyberCrystal), {
  ssr: false,
  loading: () => <p className="flex h-full items-center justify-center text-ui-sm text-text-muted">Growing the crystal…</p>,
});

const MOVES: ReadonlyArray<{ id: AnimationTrigger; label: string; title: string }> = [
  { id: 'clash', label: 'Hit it', title: 'What it does when blades meet' },
  { id: 'preset-saved', label: 'Save', title: 'What it does when you save a blade' },
  { id: 'first-discovery', label: 'Find it', title: 'What it does the first time it appears' },
  { id: 'attune', label: 'Attune', title: 'What it does when a shared blade opens' },
];
const BUTTON = 'min-h-8 rounded-interactive border border-border-light px-3 text-ui-sm text-text-primary transition-colors hover:border-accent-border';

/** The open design as a kyber crystal in 3D. */
export function CrystalPanel() {
  const config = useWholeDesign();
  const crystal = useRef<CrystalHandle | null>(null);
  const form = selectForm(config);
  const glyph = useMemo(() => {
    try {
      return encodeGlyphFromConfig(config);
    } catch (error) {
      console.warn('[crystal] no code for this design:', error);
      return null;
    }
  }, [config]);

  const savePicture = async () => {
    const blob = await crystal.current?.snapshot(1024);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `crystal-${form}.png`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Saved. Look in your downloads');
  };
  const copyCode = async () => {
    if (!glyph) return;
    try {
      await navigator.clipboard.writeText(glyph);
      toast.success('Kyber Code copied');
    } catch {
      toast.error("Couldn't copy: the browser didn't allow it");
    }
  };

  return (
    <div className="flex flex-wrap items-start gap-5 p-4">
      <div className="aspect-square w-full max-w-[min(420px,40vh)] shrink-0 overflow-hidden rounded-md border border-border-subtle bg-bg-deep">
        <KyberCrystal onReady={(handle) => (crystal.current = handle)} glyph={glyph ?? ''} qrEnabled={false} interactive />
      </div>
      <div className="min-w-[260px] max-w-md flex-1 space-y-4">
        <div>
          <h3 className="text-ui-lg font-semibold text-text-primary">{CRYSTAL_FORMS[form].name}</h3>
          <p className="text-ui-sm text-text-secondary">{CRYSTAL_FORMS[form].description}</p>
          <p className="mt-2 text-ui-xs text-text-muted">Its shape, color and light follow your design. Drag it to turn it.</p>
        </div>
        <div className="space-y-1.5">
          <p className="text-ui-xs text-text-secondary">See it move</p>
          <div className="flex flex-wrap gap-2">
            {MOVES.map(({ id, label, title }) => (
              <button key={id} type="button" className={BUTTON} title={title} onClick={() => crystal.current?.trigger(id)}>{label}</button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-border-subtle pt-4">
          <button type="button" className={BUTTON} data-help="crystal-picture" onClick={savePicture}>Save a picture of it</button>
          {glyph && <button type="button" className={BUTTON} data-help="crystal-code" title={glyph} onClick={copyCode}>Copy its Kyber Code</button>}
        </div>
        <p className="text-ui-xs text-text-muted">For a picture or GIF of your blade, press Share at the top.</p>
      </div>
    </div>
  );
}
