import { useEffect, useState } from 'react';
import { useHelpStore } from '@/stores/helpStore';
import styles from './SimpleEditor.module.css';

/** Tells a first-time visitor that Help exists. Once: it isn't there on the next visit. */
export function HelpHint() {
  const [show, setShow] = useState(() => !useHelpStore.getState().hinted);
  const helping = useHelpStore((s) => s.on);
  useEffect(() => useHelpStore.getState().setHinted(), []);
  // Whoever has used it needs no hint.
  useEffect(() => {
    if (helping) setShow(false);
  }, [helping]);

  if (!show) return null;
  return (
    <span className={styles.newHere} role="note">
      New here? Help shows what everything is for.
      <button type="button" aria-label="Hide this hint" onClick={() => setShow(false)}>
        ×
      </button>
    </span>
  );
}
