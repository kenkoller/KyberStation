/** Reads the colors of LEDs one by one: the engine's `LEDArray`, or bytes through `ledBufferFrom()`. */
export interface LedBufferLike {
  getR(i: number): number;
  getG(i: number): number;
  getB(i: number): number;
  count: number;
}
