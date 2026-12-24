'use client';
import type { KeyboardEvent, ReactNode } from 'react';
import { OptionList } from '@/components/shared/OptionList';

const SIDEWAYS: Record<string, string> = { ArrowRight: 'ArrowDown', ArrowLeft: 'ArrowUp' };

/** Pictures to pick one from. All four arrow keys walk through them. */
export function PictureList<T extends { id: string; label: string }>({ name, items, chosen, onPick, picture, wide = false }: {
  name: string;
  items: readonly T[];
  chosen: string;
  onPick: (id: string) => void;
  picture: (item: T) => ReactNode;
  wide?: boolean;
}) {
  const sideways = (e: KeyboardEvent<HTMLUListElement>) => {
    const key = SIDEWAYS[e.key];
    if (!key) return;
    e.preventDefault();
    e.target.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  };
  return (
    <OptionList aria-label={name} onKeyDown={sideways}
      className={`grid gap-1.5 ${wide ? 'grid-cols-[repeat(auto-fill,minmax(150px,1fr))]' : 'grid-cols-[repeat(auto-fill,minmax(116px,1fr))]'}`}>
      {items.map((item) => (
        <li key={item.id} role="option" aria-selected={item.id === chosen} tabIndex={-1}
          onClick={() => onPick(item.id)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            onPick(item.id);
          }}
          className={`flex cursor-pointer flex-col justify-end gap-1.5 rounded border p-2 text-ui-xs outline-none transition-colors focus-visible:border-accent ${
            item.id === chosen ? 'border-accent bg-accent-dim/20 text-text-primary' : 'border-border-subtle bg-bg-deep text-text-secondary hover:border-border-light'}`}>
          <span className="flex min-h-[44px] flex-1 items-center justify-center">{picture(item)}</span>
          <span className="text-center leading-tight">{item.label}</span>
        </li>
      ))}
    </OptionList>
  );
}
