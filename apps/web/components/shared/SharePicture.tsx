'use client';

import { useDeferredValue, useEffect, useState } from 'react';
import { useWholeDesign } from '@/lib/blades';
import type { GifVariant } from '@/lib/sharePack/cardSnapshot';
import { shareLink } from '@/lib/shareLink';
import { toast } from '@/lib/toastManager';

type Shows = 'still' | GifVariant;

const SHOWS: ReadonlyArray<{ id: Shows; label: string }> = [
  { id: 'still', label: 'Nothing, a picture' },
  { id: 'idle', label: 'The blade, lit' },
  { id: 'ignition', label: 'It turns on and off' },
  { id: 'swing-response', label: 'A swing' },
  { id: 'blast-deflect', label: 'A blocked shot' },
  { id: 'stab-tip-flash', label: 'A stab' },
];
const SHAPES = [
  { id: 'default', label: 'Wide' },
  { id: 'instagram', label: 'Square' },
  { id: 'story', label: 'Tall, for stories' },
] as const;
const BACKGROUNDS = [
  { id: 'default', label: 'Deep space' },
  { id: 'space', label: 'Black' },
  { id: 'jedi', label: 'Jedi' },
  { id: 'imperial', label: 'Imperial' },
  { id: 'light', label: 'Light' },
] as const;

const BUTTON = 'min-h-[36px] rounded-interactive border px-3 text-ui-sm transition-colors disabled:opacity-50';
const PLAIN = `${BUTTON} border-border-light text-text-primary hover:bg-bg-surface`;
const MAIN = `${BUTTON} border-accent-border bg-accent-dim text-accent hover:bg-accent/20`;

/** The open blade with its name and settings, as a picture or a GIF to post. What is shown is the file itself. */
export function SharePicture() {
  const config = useDeferredValue(useWholeDesign());
  const [shows, setShows] = useState<Shows>('still');
  const [shape, setShape] = useState<string>('default');
  const [background, setBackground] = useState<string>('default');
  const [made, setMade] = useState<{ file: File; url: string; code: boolean } | null>(null);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [canSend, setCanSend] = useState(false);

  useEffect(() => {
    let wanted = true;
    setBusy(true);
    setFailed(false);
    // A short wait, so going through the choices doesn't draw each one.
    const timer = setTimeout(async () => {
      try {
        const { getLayout, getTheme, renderCardGif, renderCardSnapshot } = await import('@/lib/sharePack/cardSnapshot');
        const { qrCode } = await import('@/lib/qrCode');
        const layout = getLayout(shape);
        // GIFs are too small to scan.
        const link = shows === 'still' ? await shareLink(config).catch(() => null) : null;
        const code = link ? qrCode(link, layout.codeSize)?.canvas : undefined;
        if (!wanted) return;
        const card = { config, presetName: config.name, layout, theme: getTheme(background), code };
        const blob = shows === 'still' ? await renderCardSnapshot(card) : await renderCardGif({ ...card, variant: shows });
        if (!wanted) return;
        const name = (config.name || 'blade').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'blade';
        const file = new File([blob], `${name}.${shows === 'still' ? 'png' : 'gif'}`, { type: blob.type });
        setMade({ file, url: URL.createObjectURL(file), code: !!code });
        setCanSend(navigator.canShare?.({ files: [file] }) ?? false);
      } catch (error) {
        console.warn('[share] picture failed:', error);
        if (wanted) setFailed(true);
      }
      if (wanted) setBusy(false);
    }, 200);
    return () => {
      wanted = false;
      clearTimeout(timer);
    };
  }, [config, shows, shape, background]);
  useEffect(() => (made ? () => URL.revokeObjectURL(made.url) : undefined), [made]);

  const save = () => {
    if (!made) return;
    const a = document.createElement('a');
    a.href = made.url;
    a.download = made.file.name;
    a.click();
    toast.success('Saved. Look in your downloads');
  };

  return (
    <div className="space-y-3">
      <div className="relative flex min-h-[180px] items-center justify-center overflow-hidden rounded border border-border-subtle bg-bg-deep" aria-busy={busy}>
        {made && !failed && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={made.url} alt="Your blade with its name and settings" className={`max-h-[46vh] w-auto max-w-full transition-opacity ${busy ? 'opacity-40' : ''}`} />
        )}
        {(busy || failed) && (
          <p role="status" className="absolute rounded bg-bg-deep/80 px-3 py-1 text-ui-sm text-text-primary">
            {failed ? "Couldn't make the picture. Reload the page and try again." : shows === 'still' ? 'Making the picture…' : 'Making the GIF, a few seconds…'}
          </p>
        )}
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <Choice label="What moves" help="share-picture-moves" value={shows} options={SHOWS} onChange={(v) => setShows(v as Shows)} />
        <Choice label="Shape" help="share-picture-shape" value={shape} options={SHAPES} onChange={setShape} />
        <Choice label="Background" help="share-picture-background" value={background} options={BACKGROUNDS} onChange={setBackground} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={MAIN} data-help="share-picture-save" disabled={busy || failed} onClick={save}>
          {shows === 'still' ? 'Save the picture' : 'Save the GIF'}
        </button>
        {canSend && made && (
          <button type="button" className={PLAIN} data-help="share-picture-send" disabled={busy || failed} onClick={() => void navigator.share({ files: [made.file] }).catch(() => {})}>
            Send it
          </button>
        )}
      </div>
      <p className="text-ui-xs text-text-muted">
        {made?.code
          ? 'A phone that scans the square code opens this blade in KyberStation.'
          : made?.file.type === 'image/gif'
            ? 'So others can open this blade too, send the link along with it.'
            : 'This blade holds too much for a square code. Send the link along with the picture.'}{' '}
        It is made on this device, and nothing is uploaded.
      </p>
    </div>
  );
}

function Choice({ label, help, value, options, onChange }: {
  label: string;
  help: string;
  value: string;
  options: ReadonlyArray<{ id: string; label: string }>;
  onChange: (id: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-ui-xs text-text-secondary">
      {label}
      <select
        data-help={help}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-[36px] rounded-interactive border border-border-light bg-bg-surface px-2 text-ui-sm text-text-primary"
      >
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </label>
  );
}
