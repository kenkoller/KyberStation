'use client';
import { useEffect, useState } from 'react';
import { useBladeStore } from '@/stores/bladeStore';
import { decodeConfig } from '@/lib/configUrl';
import { toast } from '@/lib/toastManager';

export function useSharedConfig() {
  const loadPreset = useBladeStore((s) => s.loadPreset);
  const [shareError, setShareError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  // False while a `?s=` link is still being opened, so the editor can wait.
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    let cancelled = false;

    // ── Kyber Glyph handler (`?s=<glyph>`) takes precedence ──
    // True when it loaded a design.
    const openGlyph = async (glyph: string): Promise<boolean> => {
      let kyberGlyph: typeof import('@/lib/sharePack/kyberGlyph');
      try {
        kyberGlyph = await import('@/lib/sharePack/kyberGlyph');
      } catch {
        // `?s=` stays in the address, so a reload tries again.
        if (!cancelled) {
          setShareError("Couldn't open the shared blade. Check your connection and reload the page.");
        }
        return false;
      }
      if (cancelled) return false;
      try {
        const payload = kyberGlyph.decodeGlyph(glyph);
        const blade = payload.blades[0];
        if (blade) {
          loadPreset(blade);
          setLoaded(true);
          // Friendly notification: prefer the encoded publicName, fall
          // back to the first blade's name, then to a generic 'crystal'.
          const label = payload.publicName ?? blade.name ?? 'crystal';
          toast.success(`Loaded ${label}`);
        }
        // Strip `?s=` from URL so reload doesn't re-trigger. Read again here:
        // the page strips its own params while the decoder downloads.
        const params = new URLSearchParams(window.location.search);
        params.delete('s');
        const remaining = params.toString();
        const url = remaining.length > 0
          ? `${window.location.pathname}?${remaining}${window.location.hash}`
          : `${window.location.pathname}${window.location.hash}`;
        window.history.replaceState(null, '', url);
        return true;
      } catch (err) {
        if (err instanceof kyberGlyph.KyberGlyphVersionError) {
          toast.error(
            `Couldn't open this design. It may come from a newer version of KyberStation`,
          );
        } else {
          toast.error(`Couldn't open this design: the link is damaged or cut short`);
        }
        setShareError(err instanceof Error ? err.message : 'Invalid crystal glyph');
        return false;
      }
    };

    // ── Legacy `#<base64>` handler ──
    //
    // Decode-only: the editor used to emit `${origin}/editor#<base64>`
    // share links via the now-removed `encodeConfig` + `buildShareUrl`.
    // This branch keeps decoding alive so old URLs in the wild (Twitter
    // shares, bookmarks, embedded links) still load. New share emission
    // uses Kyber Glyph (`?s=<glyph>`) — see the modern handler above and
    // `apps/web/lib/sharePack/kyberGlyph.ts`.
    const openHash = () => {
      const hash = window.location.hash.slice(1);
      if (!hash || hash.length < 10) return;

      decodeConfig(hash)
        .then((config) => {
          loadPreset(config);
          setLoaded(true);
          // Clear hash from URL without page reload
          window.history.replaceState(null, '', window.location.pathname);
        })
        .catch((err) => {
          setShareError(err instanceof Error ? err.message : 'Invalid share link');
        });
    };

    const glyphParam = new URLSearchParams(window.location.search).get('s');
    if (!glyphParam) {
      openHash();
      setSettled(true);
      return;
    }
    void openGlyph(glyphParam).then((opened) => {
      if (cancelled) return;
      if (!opened) openHash();
      setSettled(true);
    });
    return () => {
      cancelled = true;
    };
  }, [loadPreset]);

  return { shareError, loaded, settled };
}
