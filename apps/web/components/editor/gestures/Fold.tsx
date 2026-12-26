import type { ReactNode } from 'react';
import type { HelpTopicId } from '@/lib/help/topics';

/** The little triangle of something that opens. It points down while that is open. */
export function Triangle({ open }: { /** Left out: that of the `details` around it. */ open?: boolean }) {
  const turned = open === undefined ? 'group-open:rotate-90' : open ? 'rotate-90' : '';
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" aria-hidden="true" className={`shrink-0 text-text-muted transition-transform motion-reduce:transition-none ${turned}`}>
      <path d="M2.5 1v8L8 5z" />
    </svg>
  );
}

export function Fold({ title, framed, help, testId, children }: {
  title: ReactNode;
  /** A box of its own, for a part of the page. Without one it reads as a line below something. */
  framed?: boolean;
  help?: HelpTopicId;
  testId?: string;
  children: ReactNode;
}) {
  return (
    <details data-testid={testId} className={`group ${framed ? 'rounded-panel border border-border-subtle bg-bg-surface' : ''}`}>
      <summary
        data-help={help}
        className={`flex cursor-pointer list-none items-center text-ui-sm [&::-webkit-details-marker]:hidden phone:min-h-[44px] ${
          framed ? 'min-h-[44px] gap-3 px-3 py-2 hover:bg-bg-deep' : 'min-h-[28px] gap-2 text-text-secondary hover:text-text-primary'
        }`}
      >
        <Triangle />
        <span className="min-w-0">{title}</span>
      </summary>
      {children}
    </details>
  );
}
