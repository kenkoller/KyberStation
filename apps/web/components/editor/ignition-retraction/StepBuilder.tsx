'use client';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { IGNITION_STEPS, MAX_STEPS, readSoundMatch, SHORTEST_SOUND_MS } from '@kyberstation/codegen';
import {
  backwards, moved, newStep, startsAt, stepName, stepsFrom, stepsOf, STEP_STARTERS, STEPS_KEY, takes,
  type Direction, type FullStep,
} from '@/lib/ignitionSteps';
import { newId } from '@/lib/composition';
import { toHex } from '@/lib/simple/design';
import { soundLengths } from '@/lib/soundLengths';
import { useAudioFontStore } from '@/stores/audioFontStore';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';
import { Button, changeItem, Pick, PickColor, Slide } from '../composition/parts';

const PLACES = [
  { id: 'hilt', label: 'From the hilt' }, { id: 'tip', label: 'From the tip' },
  { id: 'center', label: 'From the middle' }, { id: 'ends', label: 'From both ends' },
] as const;
const PACES = [
  { id: 'even', label: 'Even' }, { id: 'faster', label: 'Faster and faster' }, { id: 'slower', label: 'Slower and slower' },
] as const;
const TICKS = [0, 25, 50, 75, 100];

interface BarProps {
  step: FullStep;
  open: boolean;
  onOpen: () => void;
  change: (c: Partial<FullStep>) => void;
  ms: number;
}

/** A step on the timeline: drag it to move, drag an end to resize, or use the arrow keys. */
function Bar({ step, open, onOpen, change, ms }: BarProps) {
  const lane = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; before: FullStep; end: 'move' | 'start' | 'length' } | null>(null);

  const grab = (end: 'move' | 'start' | 'length') => (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, before: step, end };
    onOpen();
  };
  const pull = (e: PointerEvent<HTMLElement>) => {
    const width = lane.current?.getBoundingClientRect().width;
    if (!drag.current || !width) return;
    const { x, before, end } = drag.current;
    const by = Math.round(((e.clientX - x) / width) * 100);
    change(end === 'move' ? moved(before, before.start + by)
      : end === 'start' ? startsAt(before, before.start + by) : takes(before, before.length + by));
  };
  const drop = () => { drag.current = null; };
  const onKeyDown = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    change(e.shiftKey ? takes(step, step.length + by) : moved(step, step.start + by));
  };
  const handlers = { onPointerMove: pull, onPointerUp: drop, onPointerCancel: drop };
  const info = IGNITION_STEPS.find((s) => s.id === step.kind)!;
  const time = (percent: number) => Math.round((percent / 100) * ms);
  const end = 'absolute inset-y-0 z-10 w-3 cursor-ew-resize touch-none after:absolute after:inset-y-1.5 after:left-1 after:w-1 after:rounded after:bg-text-secondary';

  return (
    <div ref={lane} className="relative h-8 rounded bg-bg-deep">
      <button type="button" aria-expanded={open} onClick={onOpen} onKeyDown={onKeyDown} onPointerDown={grab('move')} {...handlers}
        aria-label={`${stepName(step)}, starts at ${time(step.start)} ms, takes ${time(step.length)} ms`}
        aria-describedby="step-keys"
        className={`absolute inset-y-0 min-w-[24px] cursor-grab touch-none rounded border active:cursor-grabbing ${
          open ? 'border-accent bg-accent-dim' : info.lights ? 'border-border-light bg-bg-surface' : 'border-dashed border-border-light bg-bg-surface'}`}
        style={{ left: `min(${step.start}%, calc(100% - 24px))`, width: `${step.length}%` }}>
        {info.color && (
          <span aria-hidden className="mx-auto block h-3 w-3 rounded-full border border-border-light" style={{ backgroundColor: toHex(step.color) }} />
        )}
      </button>
      {open && (
        <>
          <span aria-hidden data-testid="step-start" className={end} style={{ left: `calc(${step.start}% - 12px)` }} onPointerDown={grab('start')} {...handlers} />
          <span aria-hidden data-testid="step-end" className={end} style={{ left: `calc(${step.start + step.length}%)` }} onPointerDown={grab('length')} {...handlers} />
        </>
      )}
    </div>
  );
}

function Settings({ step, change, ms, retracts }: { step: FullStep; change: (c: Partial<FullStep>) => void; ms: number; retracts: boolean }) {
  const info = IGNITION_STEPS.find((s) => s.id === step.kind)!;
  const toMs = (percent: number) => Math.round((percent / 100) * ms);
  const toPercent = (value: number) => (value / ms) * 100;
  return (
    <>
      <Pick label="What" help={`Wipe, Fade and Slide ${retracts ? 'put the blade out' : 'light the blade'}. The others only decorate it, so you need at least one of those three.`} value={step.kind} options={IGNITION_STEPS} onPick={(kind) => change({ kind })} />
      <Slide label="Starts at" help={`When this step begins, counted from the moment you turn the blade ${retracts ? 'off' : 'on'}.`} unit=" ms" max={ms} step={10} value={toMs(step.start)} onChange={(v) => change(moved(step, toPercent(v)))} />
      <Slide label="Takes" help="How long this step lasts. It can't last longer than the time you set at the top of the page." unit=" ms" max={ms} step={10} value={toMs(step.length)} onChange={(v) => change(takes(step, toPercent(v)))} />
      {info.from && <Pick label="Where" help={null} value={step.from} options={PLACES} onPick={(from) => change({ from })} />}
      {info.pace && <Pick label="Pace" help="Even keeps one speed. Faster and faster starts slowly, slower and slower brakes toward the end." value={step.pace} options={PACES} onPick={(pace) => change({ pace })} />}
      {info.to && <Slide label={retracts ? 'Pulls back to' : 'Reaches'}
        help={`How far the light ${retracts ? 'pulls back' : 'gets'} in this step. 0% is the hilt, 100% is the tip. A later step can take it further.`} value={step.to} onChange={(to) => change({ to })} />}
      {info.color && <PickColor value={step.color} onPick={(color) => change({ color })} />}
    </>
  );
}

/** Your own ignition or retraction: steps on a timeline. */
export function StepBuilder({ direction }: { direction: Direction }) {
  const key = STEPS_KEY[direction];
  const other = direction === 'ignition' ? 'retraction' : 'ignition';
  const config = useBladeStore((s) => s.config);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const playTransition = useBladeStore((s) => s.playTransition);
  const replay = useBladeStore((s) => s.replay);
  const timeScale = useUIStore((s) => s.timeScale);
  const sound = soundLengths(useAudioFontStore((s) => s.buffers))[direction] ?? 0;
  const [open, setOpen] = useState<string | null>(null);

  const steps = stepsOf(config[key]);
  const theirs = stepsOf(config[STEPS_KEY[other]]);
  const matched = readSoundMatch(config as Parameters<typeof readSoundMatch>[0])[direction] && sound >= SHORTEST_SOUND_MS;
  const ms = Math.round(matched ? sound : direction === 'ignition' ? config.ignitionMs : config.retractionMs);
  const set = (next: FullStep[]) => updateConfig({ [key]: next });
  const room = MAX_STEPS - steps.length;
  const add = (step: FullStep) => { set([...steps, step]); setOpen(step.id); };
  const chosen = steps.find((s) => s.id === open);
  const change = (id: string) => (c: Partial<FullStep>) => set(changeItem(steps, id, c));

  // Shows each change on the blade, once the hand rests.
  const now = JSON.stringify(steps);
  const shown = useRef(now);
  useEffect(() => {
    if (shown.current === now) return undefined;
    const later = setTimeout(() => { shown.current = now; playTransition(direction); }, 350);
    return () => clearTimeout(later);
  }, [now, direction, playTransition]);

  return (
    <section aria-labelledby="steps" className="space-y-3 rounded-panel border border-border-subtle bg-bg-surface p-3">
      <h4 id="steps" className="text-ui-sm font-semibold text-text-primary">Your steps</h4>
      <p id="step-keys" className="text-ui-sm text-text-secondary">
        Drag a step to move it and drag its ends to make it longer. Or use the arrow keys, with Shift for the length.
        Steps can overlap. Those with a solid edge {direction === 'ignition' ? 'light the blade' : 'put the blade out'}, the dashed ones only decorate.
      </p>
      {steps.length === 0 && <p className="text-ui-sm text-text-primary">There are no steps yet. Until you add one, the blade uses a plain wipe.</p>}
      {steps.length > 0 && (
        <div>
          <ul className="space-y-1" aria-label="Steps">
            {steps.map((step) => (
              <li key={step.id} className="sm:flex sm:items-center sm:gap-3">
                <span aria-hidden className={`block w-36 shrink-0 truncate text-ui-sm ${open === step.id ? 'text-accent' : 'text-text-secondary'}`}>{stepName(step)}</span>
                <div className="min-w-0 flex-1">
                  <Bar step={step} open={open === step.id} onOpen={() => setOpen(step.id)} change={change(step.id)} ms={ms} />
                </div>
              </li>
            ))}
          </ul>
          <div aria-hidden className="relative mt-1 h-5 border-t border-border-light font-mono text-ui-xs text-text-secondary sm:ml-[156px]">
            {TICKS.map((t) => (
              <span key={t} className="absolute whitespace-nowrap" style={{ left: `${t}%`, transform: `translateX(-${t}%)` }}>
                {Math.round((t / 100) * ms)}{t === 100 ? ' ms' : ''}
              </span>
            ))}
            {replay?.what === direction && (
              <span key={replay.count} data-testid="playhead" className="kb-playhead absolute -top-1 h-2 w-full"
                style={{ animationDuration: `${ms / timeScale}ms` }}><span className="block h-2 w-0.5 bg-accent" /></span>
            )}
          </div>
        </div>
      )}
      {chosen && (
        <div className="space-y-2 rounded border border-accent p-3 [&_input[type=range]]:min-w-0" role="group" aria-label={`Settings: ${stepName(chosen)}`}>
          <Settings step={chosen} change={change(chosen.id)} ms={ms} retracts={direction === 'retraction'} />
          <div className="flex flex-wrap gap-2">
            <Button disabled={room < 1} onClick={() => add({ ...chosen, id: newId() })}>Duplicate</Button>
            <Button onClick={() => { set(changeItem(steps, chosen.id, null)); setOpen(null); }}>Remove</Button>
          </div>
        </div>
      )}
      <div role="group" aria-label="Add a step" className="space-y-2">
        <h5 className="text-ui-sm font-semibold text-text-primary">Add a step</h5>
        <div className="flex flex-wrap gap-2">
          {IGNITION_STEPS.map((s) => (
            <Button key={s.id} disabled={room < 1} onClick={() => add(newStep(s.id, direction))}>{s.label}</Button>
          ))}
        </div>
        {room < 1 && <p className="text-ui-sm text-text-secondary">{MAX_STEPS} steps is the most it can hold.</p>}
      </div>
      <div role="group" aria-label="Start from one of these" className="space-y-2">
        <h5 className="text-ui-sm font-semibold text-text-primary">Start from one of these</h5>
        <p className="text-ui-sm text-text-secondary">It replaces your steps and sets the time. Undo brings them back.</p>
        <div className="flex flex-wrap gap-2">
          {STEP_STARTERS[direction].map((s) => (
            <Button key={s.name} title={s.about}
              onClick={() => { updateConfig({ [key]: stepsFrom(s.steps), [`${direction}Ms`]: s.ms }); setOpen(null); }}>{s.name}</Button>
          ))}
          {theirs.length > 0 && (
            <Button title={`Uses your ${other} steps in reverse.`}
              onClick={() => { updateConfig({ [key]: backwards(theirs, other), [`${direction}Ms`]: config[`${other}Ms`] }); setOpen(null); }}>
              Your {other}, backwards
            </Button>
          )}
        </div>
      </div>
      <p className="text-ui-xs text-text-secondary">The preview runs the code your saber gets. Your own steps have not been tried on a real saber yet.</p>
    </section>
  );
}
