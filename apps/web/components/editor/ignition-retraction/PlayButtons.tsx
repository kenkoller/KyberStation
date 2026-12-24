'use client';
import { useBladeStore } from '@/stores/bladeStore';
import { playIgnition, playRetraction } from '@/lib/audioEngineSingleton';
import { Button } from '../composition/parts';

/** Turns the blade on or off for a look, with sound, whatever it is doing. */
export function PlayButtons() {
  const play = useBladeStore((s) => s.playTransition);
  return (
    <div className="flex flex-wrap gap-2">
      <Button help="play-ignition" onClick={() => { play('ignition'); playIgnition(); }}><span aria-hidden>▶ </span>Play ignition</Button>
      <Button help="play-retraction" onClick={() => { play('retraction'); playRetraction(); }}><span aria-hidden>▶ </span>Play retraction</Button>
    </div>
  );
}
