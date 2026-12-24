'use client';

import { previewCode } from '@/lib/liveCode';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';

/**
 * Says when the blade preview is only an approximation because the current
 * ProffieOS style uses something the preview can't run.
 */
export function PreviewErrorNotice() {
  const error = useUIStore((s) => s.previewError);
  const code = useBladeStore((s) => s.config.importedRawCode);
  const leftOut = code ? previewCode(code).leftOut : [];
  if (!error && leftOut.length === 0) return null;
  return (
    <p
      role="status"
      className="shrink-0 px-2 py-1 text-ui-xs border-b border-border-subtle"
      style={{ color: 'rgb(var(--status-warn))' }}
      title={error ?? undefined}
    >
      {error
        ? 'The preview can’t show this style exactly, so this is an approximation. Your code is unchanged.'
        : `The preview leaves out ${leftOut.join(', ')}, which it can’t run. Your code is unchanged.`}
    </p>
  );
}
