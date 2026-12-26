import { openTalk } from '@/lib/install/saberTalk';
import { chooseSaber, getSerial, type SerialPort } from './serial';

/**
 * Switches a working saber to update mode (the chip's built-in bootloader,
 * "DFU mode") without touching the board. There are two ways: a signal that the
 * board itself understands, and `RebootDFU`, a command of ProffieOS 7.
 *
 * A saber that doesn't start at all takes neither. It needs the BOOT and RESET
 * buttons.
 */

export function canSwitchToUpdateMode(): boolean {
  return getSerial() !== undefined;
}

/**
 * Asks which saber, then tells it to restart in update mode. Must be called
 * from a click. Rejects with a `NotFoundError` DOMException when nothing was
 * chosen. False when the saber didn't do it.
 */
export async function switchToUpdateMode(): Promise<boolean> {
  return restartInUpdateMode(await chooseSaber());
}

/** In milliseconds. The board waits a quarter of a second itself. The tests are less patient. */
export const SWITCH = { signalMs: 600, goneMs: 400, helloMs: 1500 };

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/**
 * The signal the Arduino program gives before it uploads: 1200 baud, and then
 * "nobody is listening". The board's own code for USB takes it, so it works
 * whatever the software is doing, also on a saber that hangs (tried on one on
 * 2026-12-26). True when the saber went away.
 */
async function giveSignal(port: SerialPort): Promise<boolean> {
  await port.open({ baudRate: 1200 });
  try {
    await port.setSignals?.({ dataTerminalReady: false });
    await sleep(SWITCH.signalMs);
  } catch {
    // It is on its way already.
  } finally {
    await port.close().catch(() => undefined);
  }
  await sleep(SWITCH.goneMs);
  return port.connected === false;
}

/**
 * Switches it and makes sure that it did: the page used to say it once, hang up
 * and ask for a saber in update mode, while the saber had missed it and was
 * still running (seen on 2026-12-26). False when it is still there. When it
 * works, the saber disappears and comes back as "STM32 BOOTLOADER".
 */
export async function restartInUpdateMode(port: SerialPort): Promise<boolean> {
  if (await giveSignal(port)) return true;
  // Either it is still there, or this browser doesn't say so.
  const talk = await openTalk(port).catch(() => null);
  if (!talk) return true;
  try {
    for (let i = 0; i < 2; i++) {
      await talk.tell('RebootDFU');
      if (!(await talk.isThere(SWITCH.helloMs))) return true;
    }
    return false;
  } catch {
    // Nobody there to take the line.
    return true;
  } finally {
    await talk.close();
  }
}
