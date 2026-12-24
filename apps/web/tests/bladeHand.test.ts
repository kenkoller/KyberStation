import { describe, expect, it } from 'vitest';
import { Hand } from '@/lib/blade/hand';

const run = (hand: Hand, ms: number, each?: () => void) => {
  for (let t = 0; t < ms; t += 16) {
    hand.update(16);
    each?.();
  }
};

describe('the hand that swings the saber', () => {
  it('does nothing until it takes hold', () => {
    const hand = new Hand();
    hand.move(300, 40);
    run(hand, 200);
    expect([hand.tilt, hand.yaw, hand.swing, hand.moving]).toEqual([0, 0, 0, false]);
  });

  it('points the blade up when dragged up, no further than straight up', () => {
    const hand = new Hand();
    hand.take(100, 100);
    hand.move(100, 0);
    run(hand, 500);
    expect(hand.tilt).toBeCloseTo(45, 0);
    hand.move(100, -2000);
    run(hand, 1000);
    expect(hand.tilt).toBeCloseTo(90, 0);
  });

  it('swings harder the faster it moves, and not at all while held still', () => {
    const peak = (ms: number) => {
      const hand = new Hand();
      hand.take(0, 0);
      let most = 0;
      let x = 0;
      run(hand, ms, () => {
        hand.move((x += (300 * 16) / ms), 0);
        most = Math.max(most, hand.swing);
      });
      run(hand, 600);
      expect(hand.swing).toBeLessThan(0.02);
      return most;
    };
    expect(peak(150)).toBeGreaterThan(peak(900) * 2);
  });

  it('goes back to rest when let go, and is done then', () => {
    const hand = new Hand();
    hand.take(0, 0);
    hand.move(80, -120);
    run(hand, 300);
    hand.letGo();
    expect(hand.moving).toBe(true);
    run(hand, 2000);
    expect([hand.tilt, hand.yaw, hand.swing, hand.moving]).toEqual([0, 0, 0, false]);
  });
});
