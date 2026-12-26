// ─── Our own templates, for whatever reads style code ────────────────
//
// In the notation of liveCode/signatures.ts, which is generated from ProffieOS
// and so doesn't have these. `saberCode.ts` defines them.

export const AIR_SIGNATURES: Readonly<Record<string, readonly [gives: string, takes: string]>> = {
  AcrossTheAirF: ['function', 'DEGREES:number=, MIRROR:number='],
  AirPicture: ['picture', 'COLUMNS:number, ROWS:number, COLORS:number, ...NUMBERS:number'],
  InTheAirF: ['function', 'PICTURE:picture, DEGREES:number=, FROM:number=, TO:number=, MIRROR:number=, AFTER_BLAST:number='],
  InTheAirL: ['color', 'PICTURE:picture, DEGREES:number=, FROM:number=, TO:number=, MIRROR:number=, AFTER_BLAST:number='],
};

export const AIR_HELP: Readonly<Record<string, string>> = {
  AcrossTheAirF: 'Goes from 0 to 32768 across a swing: the degrees it covers, then 1 to start on the other side.',
  AirPicture: 'The dots of a word or a picture: columns, rows, how many colors, then the colors and dots as numbers.',
  InTheAirF: 'Full strength where a word in the air has a dot: the picture, the degrees of the swing, from and to in percent of the blade, 1 to start on the other side, then 1 to wait for a blast and paint once.',
  InTheAirL: 'A picture in the air in its own colors, see-through around it. Takes what InTheAirF takes.',
};

/** What is wrong with the numbers of an `AirPicture`, given all of them. */
export function pictureProblem(numbers: number[]): string | null {
  const [columns = 0, rows = 0, colors = 0] = numbers;
  if (columns < 1 || columns > 1000 || rows < 1 || rows > 500) return 'A picture needs 1 to 1000 columns and 1 to 500 rows.';
  if (colors < 0 || colors > 15) return 'A picture has 0 to 15 colors.';
  const bits = colors === 0 ? 1 : colors < 4 ? 2 : 4;
  const needed = colors + Math.ceil((columns * rows * bits) / 32);
  const given = numbers.length - 3;
  if (given !== needed) {
    return `A picture of ${columns} by ${rows} with ${colors} color${colors === 1 ? '' : 's'} takes ${needed} numbers after those three, this has ${given}.`;
  }
  return numbers.slice(3).some((n) => n < 0 || n > 0xffffffff) ? 'The numbers of a picture go from 0 to 4294967295.' : null;
}
