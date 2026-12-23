'use client';

import { useState } from 'react';
import { useModalDialog } from '@/hooks/useModalDialog';
import { toast } from '@/lib/toastManager';
import { useBladeStore } from '@/stores/bladeStore';
import { useUserPresetStore } from '@/stores/userPresetStore';
import styles from './SimpleEditor.module.css';

/** Names the open design and keeps it under "My blades". */
export function SaveDialog({ onClose }: { onClose: () => void }) {
  const { dialogRef } = useModalDialog<HTMLDivElement>({ isOpen: true, onClose });
  const [name, setName] = useState(() => useBladeStore.getState().config.name ?? 'My blade');
  const saved = useUserPresetStore((s) => s.presets);
  const wanted = name.trim();
  const same = saved.find((p) => p.name.toLowerCase() === wanted.toLowerCase());

  const save = (replace: boolean) => {
    if (!wanted) return;
    const { config, updateConfig } = useBladeStore.getState();
    const { savePreset, updatePreset } = useUserPresetStore.getState();
    const design = { ...config, name: wanted };
    if (config.name !== wanted) updateConfig({ name: wanted });
    const onSaved = () => toast.success(`"${wanted}" is saved under My blades`);
    if (replace && same) updatePreset(same.id, { name: wanted, config: design }, { onSaved });
    else savePreset(wanted, design, { onSaved });
    onClose();
  };

  return (
    <div className={styles.backdrop} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="save-blade" className={styles.dialog}>
        <h2 id="save-blade">Save this blade</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save(Boolean(same));
          }}
        >
          <label>
            Name
            <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onFocus={(e) => e.target.select()} />
          </label>
          <p>
            {same
              ? `You already have a blade called "${same.name}".`
              : 'It is kept in this browser, under My blades. A shared link works on other devices.'}
          </p>
          <div className={styles.buttons}>
            <button type="button" onClick={onClose}>
              Cancel
            </button>
            {same && (
              <button type="button" onClick={() => save(false)}>
                Keep both
              </button>
            )}
            <button type="submit" className={styles.go} disabled={!wanted}>
              {same ? 'Replace it' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
