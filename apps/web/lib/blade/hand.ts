/**
 * The hand that holds the saber on screen: a drag moves it, and it goes back
 * to rest when you let go. How fast it turns is how hard the blade swings.
 */

export interface Pose {
  /** How far the blade points up, in degrees: 90 is straight up, -90 straight down. */
  tilt: number;
  /** How far it points toward you or away, in degrees. */
  yaw: number;
}

/** What the engine calls a full swing, in degrees a second. The same as in template-eval. */
const FULL_SWING = 500;
const DEGREES_PER_PX = 0.45;
const MOST_YAW = 70;
/** How fast it follows the pointer and how fast it goes back to rest, per second. */
const [FOLLOWS, RETURNS] = [24, 7];

const between = (value: number, most: number) => Math.max(-most, Math.min(most, value));

export class Hand {
  tilt = 0;
  yaw = 0;
  /** 0 to 1. */
  swing = 0;
  private held: { x: number; y: number; pose: Pose } | null = null;
  private to: Pose = { tilt: 0, yaw: 0 };

  /** Still held, or on its way back. */
  get moving(): boolean {
    return this.held !== null || Math.abs(this.tilt) + Math.abs(this.yaw) > 0.5 || this.swing > 0.01;
  }

  take(x: number, y: number): void {
    this.to = { tilt: this.tilt, yaw: this.yaw };
    this.held = { x, y, pose: this.to };
  }

  /** The pointer is here now, in CSS pixels. */
  move(x: number, y: number): void {
    if (!this.held) return;
    const { pose } = this.held;
    this.to = {
      tilt: between(pose.tilt + (this.held.y - y) * DEGREES_PER_PX, 90),
      yaw: between(pose.yaw + (x - this.held.x) * DEGREES_PER_PX, MOST_YAW),
    };
  }

  letGo(): void {
    this.held = null;
    this.to = { tilt: 0, yaw: 0 };
  }

  /** `ms` later. */
  update(ms: number): void {
    const seconds = Math.min(ms, 50) / 1000;
    if (seconds <= 0) return;
    const share = 1 - Math.exp(-seconds * (this.held ? FOLLOWS : RETURNS));
    const [tilt, yaw] = [(this.to.tilt - this.tilt) * share, (this.to.yaw - this.yaw) * share];
    this.tilt += tilt;
    this.yaw += yaw;
    this.swing = Math.min(1, Math.hypot(tilt, yaw) / seconds / FULL_SWING);
    if (!this.moving) this.tilt = this.yaw = this.swing = 0;
  }
}
