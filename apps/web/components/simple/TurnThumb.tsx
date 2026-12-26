'use client';

import { memo, useEffect, useRef, useState } from 'react';
import type { LEDArray, RGB } from '@kyberstation/engine';
import { useDrawTurn } from '@/components/gallery/useDrawTurn';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useSeen } from '@/hooks/useSeen';
import { BladeLight } from '@/lib/blade/light';
import { PICTURE_HEIGHT as HEIGHT, PICTURE_WIDTH as WIDTH } from '@/lib/blade/picture';
import { FILM_STEP_MS, filmOf, type Film, type Turn } from '@/lib/simple/film';
import { useBladeLookStore } from '@/stores/bladeLookStore';
import styles from './SimpleEditor.module.css';

/** So many of a group play at a time, one after the other. */
const AT_ONCE = 2;
const PAUSE_MS = 500;

/** The pictures in view that wait for their turn, and how many play, per group. */
const groups: Record<Turn, { waiting: Set<() => void>; playing: number }> = {
  ignition: { waiting: new Set(), playing: 0 },
  retraction: { waiting: new Set(), playing: 0 },
};

function callNext(turn: Turn) {
  const group = groups[turn];
  while (group.playing < AT_ONCE && group.waiting.size > 0) {
    const [next] = group.waiting;
    group.waiting.delete(next);
    group.playing++;
    next();
  }
}

function useDrawing(film: Film | null) {
  const ref = useRef<HTMLCanvasElement>(null);
  const light = useRef<BladeLight | null>(null);
  const look = useBladeLookStore((s) => s.look);
  const draw = (leds: LEDArray) => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    (light.current ??= new BladeLight()).draw(ctx, leds, {
      look, startX: 26, length: 268, centerY: HEIGHT / 2, radius: 4, width: WIDTH, height: HEIGHT, fadeAtEdges: true,
    });
  };
  const latest = useRef(draw);
  latest.current = draw;
  useEffect(() => {
    if (film) latest.current(film.still);
  }, [film, look]);
  return { ref, latest };
}

/**
 * A small blade that lights up or goes out in its own way. Still, it shows the
 * moment that says most. The ones in view take turns, and `pointed` plays at once.
 */
export const TurnThumb = memo(function TurnThumb({ turn, id, color, pointed }: { turn: Turn; id: string; color: RGB; pointed: boolean }) {
  const { r, g, b } = color;
  const [film, setFilm] = useState<Film | null>(null);
  const { ref, latest } = useDrawing(film);
  const { inView } = useSeen(ref, '0px');
  const mayDraw = useDrawTurn(inView);
  const reduced = useReducedMotion();
  const [called, setCalled] = useState(false);

  useEffect(() => {
    if (mayDraw) setFilm(filmOf(turn, id, { r, g, b }));
  }, [mayDraw, turn, id, r, g, b]);

  // Waits for its turn while it can be seen.
  useEffect(() => {
    if (!film || !inView || reduced || called) return;
    const { waiting } = groups[turn];
    const start = () => setCalled(true);
    const timer = setTimeout(() => {
      waiting.add(start);
      callNext(turn);
    }, PAUSE_MS);
    return () => {
      clearTimeout(timer);
      waiting.delete(start);
    };
  }, [film, inView, reduced, called, turn]);

  useEffect(() => {
    if (!called) return;
    return () => {
      groups[turn].playing--;
      // Later, or it calls one that is about to go away together with this one.
      setTimeout(() => callNext(turn), 0);
    };
  }, [called, turn]);

  const plays = film !== null && inView && !reduced && (called || pointed);
  useEffect(() => {
    if (called && (!inView || reduced)) setCalled(false);
    if (!plays || !film) return;
    let raf = 0;
    let shown = -1;
    const start = performance.now();
    const tick = (now: number) => {
      const at = Math.floor((now - start) / FILM_STEP_MS);
      if (at >= film.pictures.length && !pointed) {
        setCalled(false);
        return;
      }
      if (at !== shown) latest.current(film.pictures[at % film.pictures.length]);
      shown = at;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      latest.current(film.still);
    };
  }, [plays, film, pointed, called, inView, reduced, latest]);

  return <canvas ref={ref} width={WIDTH} height={HEIGHT} className={styles.thumb} aria-hidden="true" />;
});
