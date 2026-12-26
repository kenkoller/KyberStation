'use client';

// ─── New live slider: pick a source, a slider and how strongly it moves ───

import { useState } from 'react';
import type { BindingCombinator, SerializedBinding } from '@kyberstation/engine';
import { useBladeStore } from '@/stores/bladeStore';
import { getParameter } from '@/lib/parameterGroups';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import { canBoardModulate } from '@/lib/boardProfiles';
import { fromSourceKey, newBindingId, sourceName } from '@/lib/routing';
import { AmountField, CombineField, SourceField, TargetField } from './RouteFields';

export function AddBindingForm({ onAdded }: { onAdded?: (id: string) => void }) {
  const boardId = useBoardProfile().boardId;
  const addBinding = useBladeStore((s) => s.addBinding);
  const [sourceKey, setSourceKey] = useState('swing');
  const [target, setTarget] = useState('shimmer');
  const [combinator, setCombinator] = useState<BindingCombinator>('add');
  const [amount, setAmount] = useState(0.6);

  if (!canBoardModulate(boardId)) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { source, triggerEvent } = fromSourceKey(sourceKey);
    const binding: SerializedBinding = {
      id: newBindingId(),
      source,
      expression: null,
      target,
      combinator,
      amount,
      bypassed: false,
      label: `${sourceName(sourceKey)} → ${getParameter(target)?.displayName ?? target}`,
      ...(triggerEvent ? { triggerEvent } : {}),
    };
    addBinding(binding);
    onAdded?.(binding.id);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 p-3 rounded border border-border-subtle bg-bg-deep/40"
      aria-label="New live slider"
      data-help="route-new"
    >
      <SourceField id="binding-source" value={sourceKey} onChange={setSourceKey} />
      <TargetField id="binding-target" value={target} onChange={setTarget} />
      <CombineField id="binding-combinator" value={combinator} onChange={setCombinator} />
      <AmountField id="binding-amount" value={amount} onChange={setAmount} />
      <button
        type="submit"
        className="w-full min-h-[32px] phone:min-h-[44px] rounded bg-accent/10 hover:bg-accent/20 text-accent border border-accent/40 hover:border-accent transition-colors text-ui-xs"
      >
        Add it
      </button>
    </form>
  );
}
