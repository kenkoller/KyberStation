'use client';

import { useUIStore } from '@/stores/uiStore';

/**
 * Says when the blade preview is only an approximation because the current
 * ProffieOS style uses something the preview can't run.
 */
export function PreviewErrorNotice() {
  const error = useUIStore((s) => s.previewError);
  if (!error) return null;
  return (
    <p
      role="status"
      className="shrink-0 px-2 py-1 text-ui-xs border-b border-border-subtle"
      style={{ color: 'rgb(var(--status-warn))' }}
      title={error}
    >
      The preview can&apos;t show this style exactly, so this is an approximation. Your code is
      unchanged.
    </p>
  );
}
