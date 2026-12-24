import QRCode from 'qrcode';

/** The white edge phones need around a code, in squares. */
const EDGE = 4;
/** With more squares than this across, a phone can't tell them apart on a screen. */
const MOST_SQUARES = 129;

export interface QrCode {
  canvas: HTMLCanvasElement;
  /** How many squares across, white edge included. */
  squares: number;
}

/**
 * A link as a QR code, black on white, or null when the link is too long for
 * one a phone can read. `room` is how many pixels across there are: each square
 * gets as many whole pixels as fit, and with fewer than two there is no code.
 */
export function qrCode(link: string, room = Infinity): QrCode | null {
  let modules: ReturnType<typeof QRCode.create>['modules'];
  try {
    modules = QRCode.create(link, { errorCorrectionLevel: 'L' }).modules;
  } catch {
    return null;
  }
  const squares = modules.size + EDGE * 2;
  const pixels = Math.min(8, Math.floor(room / squares));
  if (modules.size > MOST_SQUARES || pixels < 2) return null;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = squares * pixels;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000000';
  for (let row = 0; row < modules.size; row++) {
    for (let column = 0; column < modules.size; column++) {
      if (modules.get(row, column)) ctx.fillRect((column + EDGE) * pixels, (row + EDGE) * pixels, pixels, pixels);
    }
  }
  return { canvas, squares };
}
