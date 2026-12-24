'use client';
import { useEffect, useRef, useState } from 'react';
import { MAX_REACTIONS, REACTION_ACTIONS, REACTION_TRIGGERS } from '@kyberstation/codegen';
import type { Reaction } from '@kyberstation/engine';
import { CONDITIONS, STARTERS, infoOf, newId, newReaction, sentence, tryout, type Motion } from '@/lib/composition';
import { useBladeStore } from '@/stores/bladeStore';
import { Button, ItemRow, Pick, PickColor, PickStyle, Slide, changeItem, moveItem } from './parts';

interface Props {
  triggerEffect?: (type: string) => void;
  releaseEffect?: (type: string) => void;
}

/** Sets a trigger off in the preview, then puts the motion back. */
function useTryout({ triggerEffect, releaseEffect }: Props) {
  const undo = useRef<(() => void) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const [note, setNote] = useState<string | null>(null);
  const finish = () => {
    clearTimeout(timer.current);
    undo.current?.();
    undo.current = null;
  };
  useEffect(() => finish, []);

  const setMotion = (motion: Partial<Motion>) => {
    const { motionSim, setMotionSim } = useBladeStore.getState();
    const before = Object.fromEntries(Object.keys(motion).map((k) => [k, motionSim[k as keyof Motion]]));
    setMotionSim(motion);
    return () => setMotionSim(before);
  };

  const play = (r: Reaction) => {
    finish();
    if (!useBladeStore.getState().isOn) return setNote('Turn the blade on first.');
    const how = tryout(r.when, r.amount);
    setNote('note' in how ? how.note : r.when === 'clashes' ? `One hit. It takes ${Math.round(r.amount ?? 3)}.` : null);
    const setup = r.while ? tryout(r.while, r.whileAmount) : null;
    const back: Array<() => void> = [];
    if (setup && 'motion' in setup) back.push(setMotion(setup.motion));
    let ms = setup ? 1500 : 0;
    if ('motion' in how) { back.push(setMotion(how.motion)); ms = Math.max(ms, how.ms); }
    if ('effect' in how) {
      const { effect, holdMs } = how;
      const start = () => {
        triggerEffect?.(effect);
        if (holdMs) back.push(() => releaseEffect?.(effect));
      };
      // The preview's motion glides, so give a condition time to come true.
      if (setup) { const later = setTimeout(start, 700); back.push(() => clearTimeout(later)); } else start();
      ms = Math.max(ms, (holdMs ?? 0) + (setup ? 700 : 0));
    }
    undo.current = () => back.reverse().forEach((f) => f());
    timer.current = setTimeout(finish, ms);
  };
  return { play, note };
}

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
      <Pick label="When" value={r.when} options={REACTION_TRIGGERS} onPick={(id) => change({ when: id, amount: undefined, gradual: undefined })} />
      {when.amount && <Slide {...when.amount} value={r.amount ?? when.amount.default} onChange={(amount) => change({ amount })} />}
      {when.gradual && !wave && !look && (
        <label className="flex min-h-[24px] items-center gap-2 pl-[124px] text-ui-sm text-text-primary">
          <input type="checkbox" checked={r.gradual ?? false} onChange={(e) => change({ gradual: e.target.checked })} />
          The more, the stronger
        </label>
      )}
      <Pick label="Only while" value={r.while ?? ALWAYS}
        options={[{ id: ALWAYS, label: '(always)' }, ...CONDITIONS.filter((c) => c.id !== r.when)]}
        onPick={(id) => change({ while: id === ALWAYS ? undefined : (id as Reaction['when']), whileAmount: undefined })} />
      {gate?.amount && <Slide {...gate.amount} value={r.whileAmount ?? gate.amount.default} onChange={(whileAmount) => change({ whileAmount })} />}
      <Pick label="Then" value={r.do} options={REACTION_ACTIONS} onPick={pickAction} />
      {r.do === 'style' && <PickStyle value={r.style ?? 'aurora'} onPick={(style) => change({ style })} />}
      {action.color && <PickColor value={r.color} onPick={(color) => change({ color })} />}
      {action.place && <Pick label="Where" value={r.place} options={wave ? [{ id: 'all', label: 'From the hilt' }, ...PLACES.slice(1)] : look ? PLACES.slice(1) : PLACES} onPick={(place) => change({ place })} />}
      {action.place && r.place === 'spot' && <Slide label="Place" value={r.at} onChange={(at) => change({ at })} />}
      {action.place && !action.oneSize && (wave || r.place !== 'all') && <Slide label="Size" min={5} value={r.size} onChange={(size) => change({ size })} />}
      {action.strength && <Slide label="Strength" value={r.strength} onChange={(strength) => change({ strength })} />}
      {look ? (
        <Slide label="Length" unit=" ms" min={100} max={8000} step={50} value={r.holdMs + r.fadeMs} onChange={(ms) => change({ holdMs: 0, fadeMs: ms })} />
      ) : (
        <>
          <Slide label={wave ? 'Travel time' : 'Stays'} unit=" ms" min={wave ? 50 : 0} max={5000} step={50} value={r.holdMs} onChange={(holdMs) => change({ holdMs })} />
          <Slide label="Fades over" unit=" ms" min={50} max={5000} step={50} value={r.fadeMs} onChange={(fadeMs) => change({ fadeMs })} />
        </>
      )}
    </>
  );
}

export function ReactionsPanel(props: Props) {
  const reactions = useBladeStore((s) => s.config.reactions) ?? [];
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const [open, setOpen] = useState<string | null>(null);
  const { play, note } = useTryout(props);
  const set = (next: Reaction[]) => updateConfig({ reactions: next });
  const room = MAX_REACTIONS - reactions.length;
  const add = (added: Reaction[]) => { set([...reactions, ...added]); setOpen(added[0]!.id); };

  return (
    <div className="space-y-3">
      <p className="text-ui-sm text-text-secondary">
        Decide what your blade does, and when. It works on top of any style, and the saber does the same as the preview.
      </p>
      <Button onClick={() => add([newReaction()])} disabled={room < 1}>Add a reaction</Button>
      {room < 1 && <p className="text-ui-sm text-text-secondary">{MAX_REACTIONS} reactions is the most a design can hold.</p>}
      <ul className="space-y-1.5" aria-label="Reactions">
        {reactions.map((r, i) => {
          const change = (c: Partial<Reaction>) => set(changeItem(reactions, r.id, c));
          return (
            <ItemRow key={r.id} name={sentence(r)} color={r.do === 'dark' ? null : r.color} shown={!r.off} open={open === r.id}
              onOpen={() => setOpen(open === r.id ? null : r.id)}
              onShown={() => change({ off: !r.off })}
              onUp={i > 0 ? () => set(moveItem(reactions, r.id, -1)) : undefined}
              onDown={i < reactions.length - 1 ? () => set(moveItem(reactions, r.id, 1)) : undefined}
              onCopy={room < 1 ? undefined : () => add([{ ...r, id: newId() }])}
              onRemove={() => set(changeItem(reactions, r.id, null))}
              action={<Button onClick={() => play(r)}>Try it</Button>}>
              <Settings r={r} change={change} />
            </ItemRow>
          );
        })}
      </ul>
      <p role="status" className="min-h-[20px] text-ui-sm text-text-secondary">{note}</p>
      <section aria-labelledby="starters" className="space-y-2">
        <h3 id="starters" className="text-ui-sm font-semibold text-text-primary">Start from one of these</h3>
        <div className="flex flex-wrap gap-2">
          {STARTERS.map((s) => (
            <Button key={s.name} disabled={room < s.reactions.length} onClick={() => add(s.reactions.map(newReaction))}
              title={s.reactions.map((r) => sentence(newReaction(r))).join(' ')}>{s.name}</Button>
          ))}
        </div>
      </section>
    </div>
  );
}
