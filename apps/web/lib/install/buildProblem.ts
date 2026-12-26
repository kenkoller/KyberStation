export type BuildTrouble =
  /** Nobody there, or the download didn't come through. */
  | 'unreachable'
  | 'busy'
  | 'too-slow'
  /** More presets than fit on the board. */
  | 'too-big'
  /** Something in the file that the builder doesn't take. */
  | 'not-allowed'
  | 'compile'
  /** The browser has less free memory than building takes. */
  | 'no-memory'
  | 'broken';

export class BuildProblem extends Error {
  constructor(readonly trouble: BuildTrouble, readonly lines: readonly string[] = []) {
    super(trouble);
    this.name = 'BuildProblem';
  }
}
