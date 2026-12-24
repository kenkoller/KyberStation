'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { BladeConfig } from '@kyberstation/engine';
import { useModalDialog } from '@/hooks/useModalDialog';
import { remindToBackUp } from '@/lib/backup';
import { bladeThumbnail } from '@/lib/blade/picture';
import { toast } from '@/lib/toastManager';
import { useBladeLookStore } from '@/stores/bladeLookStore';
import { theWholeDesign } from '@/lib/blades';
import { useBladeStore } from '@/stores/bladeStore';
import { linkOpenPreset, useOpenPresetStore } from '@/stores/openPresetStore';
import { uniqueName, useUserPresetStore } from '@/stores/userPresetStore';
import styles from './SaveDialog.module.css';

interface SaveDialogProps {
  onClose: () => void;
  /** Runs once the browser has really stored the blade. */
  onSaved?: () => void;
  /** The sound font to remember with the blade. */
  fontAssociation?: string;
}

const splitTags = (text: string) => [...new Set(text.split(',').map((t) => t.trim()).filter(Boolean))];

/** The one save panel: names the open design and keeps it in this browser. */
export function SaveDialog({ onClose, onSaved, fontAssociation }: SaveDialogProps) {
  const latestClose = useRef(onClose);
  latestClose.current = onClose;
  const close = useCallback(() => latestClose.current(), []);
  const { dialogRef } = useModalDialog<HTMLDivElement>({ isOpen: true, onClose: close });

  const [config] = useState(() => theWholeDesign());
  const saved = useUserPresetStore((s) => s.presets);
  const openId = useOpenPresetStore((s) => s.id);
  const open = saved.find((p) => p.id === openId);

  // Null until typed in, so the open preset's own details fill the form even
  // when the list arrives a moment later.
  const [typedName, setName] = useState<string | null>(null);
  const [typedNotes, setNotes] = useState<string | null>(null);
  const [typedTags, setTags] = useState<string | null>(null);
  const name = typedName ?? open?.name ?? config.name ?? 'My blade';
  const notes = typedNotes ?? open?.description ?? '';
  const tags = typedTags ?? open?.tags?.join(', ') ?? '';

  const look = useBladeLookStore((s) => s.look);
  const thumbnail = useMemo(() => bladeThumbnail(config, look), [config, look]);

  useEffect(() => {
    const { isLoading, hydrate } = useUserPresetStore.getState();
    if (isLoading) void hydrate();
  }, []);

  const wanted = name.trim();
  const same = saved.find((p) => p.id !== open?.id && p.name.toLowerCase() === wanted.toLowerCase());

  /** Save over `target`, or as a new preset when there is none. */
  const save = (target?: { id: string }) => {
    if (!wanted) return;
    const { savePreset, updatePreset, presets } = useUserPresetStore.getState();
    const finalName = target ? wanted : uniqueName(wanted, presets.map((p) => p.name));
    const design: BladeConfig = { ...config, name: finalName };
    const details = {
      description: notes.trim() || undefined,
      tags: splitTags(tags),
      thumbnail,
      ...(fontAssociation ? { fontAssociation } : {}),
    };
    const announce = () => {
      toast.success(`Saved "${finalName}" to My blades`);
      onSaved?.();
      remindToBackUp();
    };
    if (config.name !== finalName) useBladeStore.getState().updateConfig({ name: finalName });
    if (target) {
      updatePreset(target.id, { name: finalName, config: design, ...details }, { onSaved: announce });
      linkOpenPreset(target.id);
    } else {
      linkOpenPreset(savePreset(finalName, design, { ...details, onSaved: announce }));
    }
    onClose();
  };

  const message = open
    ? wanted && wanted !== open.name
      ? `Save changes "${open.name}" and calls it "${wanted}". Save as new leaves it alone and makes a copy.`
      : `Save updates "${open.name}". Save as new leaves it alone and makes a copy.`
    : same
      ? `You already have a blade called "${same.name}".`
      : 'You find it again in My blades, in this browser. For another device, use Share.';

  // In <body>, so a toolbar's own layout can't trap or clip it.
  return createPortal(
    <div className={styles.backdrop} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="save-blade" className={styles.dialog}>
        <h2 id="save-blade">Save this blade</h2>
        {thumbnail && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumbnail} alt="" className={styles.picture} data-testid="save-picture" />
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save(open);
          }}
        >
          <label>
            Name
            <input
              data-autofocus
              data-help="save-name"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              onFocus={(e) => e.target.select()}
            />
          </label>
          <label>
            Notes (optional)
            <textarea data-help="save-notes" value={notes} rows={2} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
          </label>
          <label>
            Tags (optional, separated by commas)
            <input data-help="save-tags" value={tags} maxLength={200} placeholder="dueling, red" onChange={(e) => setTags(e.target.value)} />
          </label>
          <p>{message}</p>
          <div className={styles.buttons}>
            <button type="button" onClick={onClose}>
              Cancel
            </button>
            {open && (
              <button type="button" onClick={() => save()} disabled={!wanted}>
                Save as new
              </button>
            )}
            {!open && same && (
              <button type="button" onClick={() => save(same)}>
                Replace it
              </button>
            )}
            <button type="submit" className={styles.go} disabled={!wanted}>
              {!open && same ? 'Keep both' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
