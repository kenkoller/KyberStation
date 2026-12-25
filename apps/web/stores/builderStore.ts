// Whether there is a builder to make software for a saber. The pages that put
// a design on a saber show another way without one.

import { useEffect } from 'react';
import { create } from 'zustand';
import { builderReady } from '@/lib/install/builder';

export const useBuilderStore = create<{ ready: boolean }>(() => ({ ready: false }));

let asked = false;

export function useBuilder(): boolean {
  const ready = useBuilderStore((s) => s.ready);
  useEffect(() => {
    if (asked) return;
    asked = true;
    void builderReady().then((yes) => {
      if (yes) useBuilderStore.setState({ ready: true });
      // It may only be asleep: the next page asks again.
      else asked = false;
    });
  }, []);
  return ready;
}
