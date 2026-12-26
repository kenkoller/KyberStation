'use client';

import type { ComponentPropsWithoutRef } from 'react';
import { useOneStop } from '@/hooks/useOneStop';

/**
 * A list to pick one row from. Tab stops at it once, on the chosen row; the
 * arrow keys, Home and End go through the rows. The rows are `role="option"`
 * and choose themselves on Enter or Space.
 */
export function OptionList({ onKeyDown, ...props }: Omit<ComponentPropsWithoutRef<'ul'>, 'role'>) {
  const list = useOneStop<HTMLUListElement>('[role="option"]', '[aria-selected="true"]');
  return <ul {...props} ref={list.ref} role="listbox" onKeyDown={(e) => { onKeyDown?.(e); list.onKeyDown(e); }} />;
}
