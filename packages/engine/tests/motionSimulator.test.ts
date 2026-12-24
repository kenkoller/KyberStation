import { describe, expect, it } from 'vitest';
import { MotionSimulator } from '../src/motion/MotionSimulator';

const run = (motion: MotionSimulator, ms: number, dt: number) => { for (let t = 0; t < ms; t += dt) motion.update(dt); };

describe('MotionSimulator', () => {
  it('moves equally fast at every frame rate', () => {
    const after = (dt: number) => {
      const m = new MotionSimulator();
      Object.assign(m, { targetSwing: 1, targetAngle: -1, targetTwist: 1 });
      run(m, 320, dt);
      return [m.swingSpeed, m.bladeAngle, m.twistAngle];
    };
    for (const dt of [4, 8, 32]) after(dt).forEach((v, i) => expect(v).toBeCloseTo(after(16)[i]!, 6));
  });

  it('stops a swing faster than it starts one', () => {
    const m = new MotionSimulator();
    m.targetSwing = 1;
    run(m, 160, 16);
    const started = m.swingSpeed;
    run(m, 2000, 16);
    m.targetSwing = 0;
    run(m, 160, 16);
    expect(m.swingSpeed).toBeLessThan(1 - started);
  });
});
