'use client';
import { useState } from 'react';
import { MAX_REACTIONS, REACTION_ACTIONS, REACTION_TRIGGERS } from '@kyberstation/codegen';
import type { Reaction } from '@kyberstation/engine';
import { AMOUNT_HELP, CONDITIONS, infoOf, newId, newReaction, sentence } from '@/lib/composition';
import { REACTION_EXAMPLES, type ReactionExample } from '@/lib/examples/reactions';
import { withoutReaction } from '@/lib/firmwareCost';
import { useBladeStore } from '@/stores/bladeStore';
import { nameNextStep } from '@/stores/pendingHistory';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { CostBadge } from '../output/CostBadge';
import { Examples, useFocusNext } from './ExampleCards';
import { Button, ItemRow, Pick, PickColor, PickStyle, Slide, changeItem, moveItem } from './parts';
import { useTryout, type EffectHandlers } from './useTryout';

const PLACES: ReadonlyArray<{ id: Reaction['place']; label: string }> = [
  { id: 'all', label: 'All along the blade' },
  { id: 'spot', label: 'In one place' },
  { id: 'new', label: 'In a new spot each time' },
];
const ALWAYS = 'always';

function Settings({ r, change }: { r: Reaction; change: (c: Partial<Reaction>) => void }) {
  const when = infoOf(r.when);
  const gate = r.while ? infoOf(r.while) : null;
  const action = REACTION_ACTIONS.find((a) => a.id === r.do) ?? REACTION_ACTIONS[0]!;
  const wave = r.do === 'wave';
  const look = action.look === true;
  const pickAction = (id: Reaction['do']) => {
    const starts = REACTION_ACTIONS.find((a) => a.id === id)?.look === true;
    change({ do: id, ...(id === 'style' && !r.style ? { style: 'aurora' } : {}), ...(starts && r.place === 'all' ? { place: 'new' } : {}) });
  };
  return (
    <>
      <Pick label="When" help="What sets it off. Your saber feels hits, swings and how you hold it, and knows which effect you started with a button." value={r.when} options={REACTION_TRIGGERS} onPick={(id) => change({ when: id, amount: undefined, gradual: undefined })} />
      {when.amount && <Slide {...when.amount} help={AMOUNT_HELP[r.when] ?? null} value={r.amount ?? when.amount.default} onChange={(amount) => change({ amount })} />}
      {when.gradual && !wave && !look && (
        <div className="flex items-center gap-1.5 pl-[140px] sm:pl-[156px]">
          <label className="flex min-h-[24px] items-center gap-2 text-ui-sm text-text-primary">
            <input type="checkbox" checked={r.gradual ?? false} onChange={(e) => change({ gradual: e.target.checked })} />
            The more, the stronger
          </label>
          <HelpTooltip about="The more, the stronger" text="On: it grows with the cause, so a faster swing gives a stronger effect. Off: it always comes at full strength." />
        </div>
      )}
      <Pick label="Only while" help="A second condition. For example: the blade is hit, but only while you point it up." value={r.while ?? ALWAYS}
        options={[{ id: ALWAYS, label: '(always)' }, ...CONDITIONS.filter((c) => c.id !== r.when)]}
        onPick={(id) => change({ while: id === ALWAYS ? undefined : (id as Reaction['when']), whileAmount: undefined })} />
      {gate?.amount && <Slide {...gate.amount} help={AMOUNT_HELP[gate.id] ?? null} value={r.whileAmount ?? gate.amount.default} onChange={(whileAmount) => change({ whileAmount })} />}
      <Pick label="Then" help={null} value={r.do} options={REACTION_ACTIONS} onPick={pickAction} />
      {r.do === 'style' && <PickStyle value={r.style ?? 'aurora'} onPick={(style) => change({ style })} />}
      {action.color && <PickColor value={r.color} onPick={(color) => change({ color })} />}
      {action.place && <Pick label="Where" help={null} value={r.place} options={wave ? [{ id: 'all', label: 'From the hilt' }, ...PLACES.slice(1)] : look ? PLACES.slice(1) : PLACES} onPick={(place) => change({ place })} />}
      {action.place && r.place === 'spot' && <Slide label="Place" help="0% is the hilt, 100% is the tip." value={r.at} onChange={(at) => change({ at })} />}
      {action.place && !action.oneSize && (wave || r.place !== 'all') && <Slide label="Size" help={wave ? 'How long the wave is.' : 'How much of the blade it covers.'} min={5} value={r.size} onChange={(size) => change({ size })} />}
      {action.strength && <Slide label="Strength" help="How much of it you see. Lower it to let your blade shine through." value={r.strength} onChange={(strength) => change({ strength })} />}
      {look ? (
        <Slide label="Length" help="How long it plays, from start to end." unit=" ms" min={100} max={8000} step={50} value={r.holdMs + r.fadeMs} onChange={(ms) => change({ holdMs: 0, fadeMs: ms })} />
      ) : (
        <>
          <Slide label={wave ? 'Travel time' : 'Stays'}
            help={wave ? 'How long the wave needs to run along the blade.' : 'How long it stays once the cause is over. After that it fades.'} unit=" ms" min={wave ? 50 : 0} max={5000} step={50} value={r.holdMs} onChange={(holdMs) => change({ holdMs })} />
          <Slide label="Fades over" help={null} unit=" ms" min={50} max={5000} step={50} value={r.fadeMs} onChange={(fadeMs) => change({ fadeMs })} />
        </>
      )}
    </>
  );
}

export function ReactionsPanel(props: EffectHandlers) {
  const reactions = useBladeStore((s) => s.config.reactions) ?? [];
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const [open, setOpen] = useState<string | null>(null);
  const { play, later, note } = useTryout(props);
  const { page, focusNext } = useFocusNext();
  const set = (next: Reaction[]) => updateConfig({ reactions: next });
  const room = MAX_REACTIONS - reactions.length;
  const empty = reactions.length === 0;
  const add = (added: Reaction[]) => {
    set([...reactions, ...added]);
    setOpen(added[0]!.id);
    focusNext('[data-help="item-row"][aria-expanded="true"]');
  };
  const addExample = (example: ReactionExample) => {
    const added = example.make();
    nameNextStep(`Added ${example.name}`);
    add(added);
    later(() => play(added[0]!));
  };
  const own = <Button help="reaction-add" onClick={() => add([newReaction()])} disabled={room < 1}>Add a reaction</Button>;

  return (
    <div ref={page} className="space-y-3">
      {!empty && own}
      {room < 1 && <p className="text-ui-sm text-text-secondary">{MAX_REACTIONS} reactions is the most a design can hold.</p>}
      <ul className="space-y-1.5" aria-label="Reactions" hidden={empty}>
        {reactions.map((r, i) => {
          const change = (c: Partial<Reaction>) => set(changeItem(reactions, r.id, c));
          return (
            <ItemRow key={r.id} name={sentence(r)} color={r.do === 'dark' ? null : r.color} shown={!r.off} open={open === r.id}
              onOpen={() => setOpen(open === r.id ? null : r.id)}
              onShown={() => change({ off: !r.off })}
              onUp={i > 0 ? () => set(moveItem(reactions, r.id, -1)) : undefined}
              onDown={i < reactions.length - 1 ? () => set(moveItem(reactions, r.id, 1)) : undefined}
              onCopy={room < 1 ? undefined : () => add([{ ...r, id: newId() }])}
              onRemove={() => { set(changeItem(reactions, r.id, null)); focusNext('[data-help="reaction-add"]'); }}
              action={<><CostBadge id={r.id} without={withoutReaction} /><Button onClick={() => play(r)}>Try it</Button></>}>
              <Settings r={r} change={change} />
            </ItemRow>
          );
        })}
      </ul>
      {!empty && <p role="status" className="min-h-[20px] text-ui-sm text-text-secondary">{note}</p>}
      <Examples folded={!empty} own={own} examples={REACTION_EXAMPLES} onAdd={addExample}
        whyNot={(example) => (room < example.count ? 'There is no room for it any more.' : null)} />
    </div>
  );
}
