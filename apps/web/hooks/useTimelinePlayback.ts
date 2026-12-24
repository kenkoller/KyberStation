'use client';

import { useEffect, useRef, useCallback } from 'react';
import { useTimelineStore } from '@/stores/timelineStore';
import { useBladeStore } from '@/stores/bladeStore';
import { useActiveEffectsStore } from '@/stores/activeEffectsStore';
import { SUSTAINED_EFFECT_IDS } from '@/lib/keyboardShortcuts';
import type { TimelineEvent } from '@/stores/timelineStore';

/** A clash event's strength slider, 0 to 1, as g: 2 is a tap, 16 the hardest the saber can measure. */
export function clashStrengthG(intensity: number): number {
  return 2 + Math.max(0, Math.min(1, intensity)) * 14;
}

/**
 * Orchestrates timeline playback by advancing currentTime each frame
 * and triggering effects when the playhead crosses an event's startTime.
 * Effects that are held (lockup, drag, melt, lightning) end after the event's
 * duration, or when playback stops or starts over.
 */
export function useTimelinePlayback(
  toggle: () => void,
  triggerEffect: (type: string, params?: { strength?: number }) => void,
  releaseEffect: (type: string) => void,
) {
  const animRef = useRef<number | null>(null);
  const prevTs = useRef<number | null>(null);
  /** Set of event IDs already fired during this playback pass */
  const firedRef = useRef<Set<string>>(new Set());
  /** Held effects in progress, by event id */
  const heldRef = useRef<Map<string, string>>(new Map());

  const isPlaying = useTimelineStore((s) => s.isPlaying);
  const loop = useTimelineStore((s) => s.loop);
  const duration = useTimelineStore((s) => s.duration);
  const playbackSpeed = useTimelineStore((s) => s.playbackSpeed);
  const events = useTimelineStore((s) => s.events);
  const setCurrentTime = useTimelineStore((s) => s.setCurrentTime);
  const setPlaying = useTimelineStore((s) => s.setPlaying);

  // Stable ref for events so the tick callback always sees the latest
  const eventsRef = useRef(events);
  eventsRef.current = events;

  const fireEvent = useCallback(
    (event: TimelineEvent) => {
      const isOn = useBladeStore.getState().isOn;
      if (event.type === 'ignite' || event.type === 'retract') {
        if (isOn === (event.type === 'retract')) toggle();
        return;
      }
      // Only trigger blade effects when the blade is on
      if (!isOn) return;
      triggerEffect(event.type, event.type === 'clash' ? { strength: clashStrengthG(event.intensity) } : undefined);
      if (SUSTAINED_EFFECT_IDS.has(event.type)) {
        heldRef.current.set(event.id, event.type);
        useActiveEffectsStore.getState().setActive(event.type, true);
      }
    },
    [toggle, triggerEffect],
  );

  const release = useCallback(
    (id: string) => {
      const type = heldRef.current.get(id);
      if (type === undefined) return;
      heldRef.current.delete(id);
      // Another event may still hold the same effect.
      if ([...heldRef.current.values()].includes(type)) return;
      releaseEffect(type);
      useActiveEffectsStore.getState().setActive(type, false);
    },
    [releaseEffect],
  );
  const releaseRef = useRef(release);
  releaseRef.current = release;
  const releaseAll = useCallback(() => {
    for (const id of [...heldRef.current.keys()]) releaseRef.current(id);
  }, []);

  const tick = useCallback(
    (ts: number) => {
      if (prevTs.current === null) {
        prevTs.current = ts;
        animRef.current = requestAnimationFrame(tick);
        return;
      }

      const dt = ((ts - prevTs.current) / 1000) * playbackSpeed;
      prevTs.current = ts;

      const store = useTimelineStore.getState();
      let nextTime = store.currentTime + dt;

      // Check events that fall in the window [currentTime, nextTime]
      const currentEvents = eventsRef.current;
      for (const event of currentEvents) {
        if (!firedRef.current.has(event.id) && event.startTime >= store.currentTime && event.startTime < nextTime) {
          fireEvent(event);
          firedRef.current.add(event.id);
        }
        if (nextTime >= event.startTime + event.eventDuration) release(event.id);
      }
      // An event deleted while it was held.
      for (const id of [...heldRef.current.keys()]) {
        if (!currentEvents.some((e) => e.id === id)) release(id);
      }

      // Handle end of timeline
      if (nextTime >= duration) {
        if (loop) {
          // Wrap around: fire any events between currentTime and duration,
          // then reset fired set and fire events from 0 to remainder
          const remainder = nextTime - duration;
          firedRef.current.clear();
          releaseAll();

          for (const event of currentEvents) {
            if (event.startTime < remainder) {
              fireEvent(event);
              firedRef.current.add(event.id);
            }
          }

          nextTime = remainder;
        } else {
          nextTime = duration;
          setPlaying(false);
        }
      }

      setCurrentTime(nextTime);
      animRef.current = requestAnimationFrame(tick);
    },
    [playbackSpeed, duration, loop, fireEvent, release, releaseAll, setCurrentTime, setPlaying],
  );

  useEffect(() => {
    if (isPlaying) {
      prevTs.current = null;
      firedRef.current.clear();
      animRef.current = requestAnimationFrame(tick);
    } else {
      if (animRef.current !== null) {
        cancelAnimationFrame(animRef.current);
        animRef.current = null;
      }
      releaseAll();
    }
    return () => {
      if (animRef.current !== null) {
        cancelAnimationFrame(animRef.current);
        animRef.current = null;
      }
    };
  }, [isPlaying, tick, releaseAll]);

  useEffect(() => releaseAll, [releaseAll]);
}
