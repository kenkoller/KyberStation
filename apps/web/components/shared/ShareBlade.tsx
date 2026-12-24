'use client';

import { useEffect, useRef, useState } from 'react';
import { downloadConfigAsFile } from '@/lib/bladeConfigIO';
import { downloadQR, generateQRDataUrl } from '@/lib/qrCode';
import { openBladeFile } from '@/lib/sentBlade';
import { copyShareLink, preloadShareLink, shareLink, ShareLinkLoadError, ShareLinkTooLongError } from '@/lib/shareLink';
import { toast } from '@/lib/toastManager';
import { useBladeStore } from '@/stores/bladeStore';

const BUTTON =
  'min-h-[36px] rounded-interactive border border-border-light px-3 text-ui-sm text-text-primary transition-colors hover:bg-bg-surface';
const MAIN = 'min-h-[36px] rounded-interactive border border-accent-border bg-accent-dim px-3 text-ui-sm text-accent transition-colors hover:bg-accent/20';

function sayWhy(error: unknown): void {
  toast.error(
    error instanceof ShareLinkTooLongError
      ? 'This blade holds too much code for a link. Save it as a file and send that.'
      : error instanceof ShareLinkLoadError
        ? "Couldn't make the link. Check your connection, or reload the page."
        : "Couldn't make the link.",
  );
}

/** Send the open blade as a link, a QR code or a file, and open one someone sent. */
export function ShareBlade({ onOpened }: { onOpened?: () => void }) {
  const config = useBladeStore((s) => s.config);
  const [qr, setQr] = useState<string | null>(null);
  const [canSend, setCanSend] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    preloadShareLink();
    setCanSend(typeof navigator.share === 'function');
  }, []);
  useEffect(() => setQr(null), [config]);

  const name = config.name || 'My blade';

  const copy = async () => {
    try {
      if ((await copyShareLink(config)) === 'copied') toast.success('Link copied. Anyone who opens it sees this blade');
    } catch (error) {
      sayWhy(error);
    }
  };
  const send = async () => {
    let url: string;
    try {
      url = await shareLink(config);
    } catch (error) {
      sayWhy(error);
      return;
    }
    // Rejects when they change their mind, which needs no message.
    await navigator.share({ title: name, url }).catch(() => {});
  };
  const showQr = async () => {
    try {
      // Fixed colors, whatever the theme: phones read these best.
      setQr(generateQRDataUrl(await shareLink(config), { size: 256, fgColor: '#ffffff', bgColor: '#0a0a10' }));
    } catch (error) {
      if (error instanceof ShareLinkLoadError) sayWhy(error);
      else toast.error('This blade holds too much for a QR code. Copy the link, or save it as a file.');
    }
  };
  const saveQr = () => void shareLink(config).then((url) => downloadQR(url, name.replace(/\s+/g, '_')), sayWhy);

  return (
    <div className="space-y-3">
      <p className="text-ui-sm text-text-secondary">
        The link holds the whole design. Whoever opens it gets a copy to change, and yours stays as it is. Nothing is
        uploaded.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={MAIN} data-help="share-link" onClick={copy}>Copy link</button>
        {canSend && <button type="button" className={BUTTON} data-help="share-send" onClick={send}>Send link</button>}
        <button type="button" className={BUTTON} data-help="share-qr" aria-expanded={qr !== null} onClick={() => (qr ? setQr(null) : void showQr())}>
          QR code
        </button>
        <button
          type="button"
          className={BUTTON}
          data-help="share-file"
          onClick={() => {
            downloadConfigAsFile(config);
            toast.success(`Saved "${name}" as a file. Look in your downloads`);
          }}
        >
          Save as file
        </button>
      </div>
      {qr && (
        <div className="flex flex-wrap items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="QR code of this design" className="h-40 w-40 rounded" />
          <div className="max-w-[220px] space-y-2">
            <p className="text-ui-sm text-text-secondary">Scan it with a phone to open the blade there.</p>
            <button type="button" className={BUTTON} onClick={saveQr}>Save the picture</button>
          </div>
        </div>
      )}

      <div className="space-y-2 border-t border-border-subtle pt-3">
        <h3 className="text-ui-md font-semibold text-text-primary">Got a blade from someone?</h3>
        <p className="text-ui-sm text-text-secondary">
          A link opens by itself. For a file, press Open a file. It takes the place of the blade you have open, and Undo
          brings yours back. A file with several blades adds them to My blades.
        </p>
        <button type="button" className={BUTTON} data-help="open-file" onClick={() => fileRef.current?.click()}>Open a file</button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          aria-label="Blade file"
          data-help="open-file"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void openBladeFile(file).then(onOpened);
          }}
        />
      </div>
    </div>
  );
}
