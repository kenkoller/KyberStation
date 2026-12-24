'use client';
import { useState } from 'react';
import { designOfBlade, ownLook, phasesOf, shareLook, swapLooks, wholeDesign, withLook } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import { lazyPart } from '@/components/shared/lazyPart';
import { useBlades } from '@/lib/blades';
import { useBladeStore } from '@/stores/bladeStore';
import { Button } from './parts';

const BladeLookList = lazyPart(async () => (await import('./BladeLookList')).BladeLookList, { name: 'the looks' });

const inText = (name: string) => name.charAt(0).toLowerCase() + name.slice(1);

/** Where the look of one of the other blades comes from. `blade` counts from the main one, which is 0. */
export function BladeLookTools({ blade, onDone }: { blade: number; onDone?: () => void }) {
  const { names, count } = useBlades();
  const config = useBladeStore((s) => s.config);
  const setConfig = useBladeStore((s) => s.setConfig);
  const [picking, setPicking] = useState(false);
  const set = (next: BladeConfig) => {
    setConfig(next);
    setPicking(false);
    onDone?.();
  };

  const has = (b: number) => Boolean(ownLook(config, b)?.look);
  const own = has(blade);
  const phases = phasesOf(wholeDesign(config)).phases.length > 1;
  // Two blades that both follow the main one have nothing to trade.
  const partners = names.flatMap((name, b) => (b !== blade && (own || has(b)) ? [{ name, b }] : []));
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {own
          ? <Button help="blade-same" onClick={() => set(withLook(config, blade, count, null))}>Same as the main blade</Button>
          : <Button help="blade-own" onClick={() => set(withLook(config, blade, count, designOfBlade(config, blade)))}>Own look, from the main blade</Button>}
        <Button help="blade-pick" pressed={picking} onClick={() => setPicking(!picking)}>Pick another look</Button>
        {partners.map(({ name, b }) => (
          <Button key={b} help="blade-swap" disabled={b === 0 && phases} onClick={() => set(swapLooks(config, blade, b, count))}>
            Swap with {b === 0 ? 'the main blade' : inText(name)}
          </Button>
        ))}
        {own && count > 1 && <Button help="blade-both" onClick={() => set(shareLook(config, blade, count))}>Use it on both side blades</Button>}
      </div>
      {phases && partners.some(({ b }) => b === 0) && (
        <p className="text-ui-xs text-text-secondary">Only the main blade can have phases, so its look can’t be swapped until it has one look again.</p>
      )}
      {picking && <BladeLookList onPick={(look) => set(withLook(config, blade, count, look))} />}
    </div>
  );
}
