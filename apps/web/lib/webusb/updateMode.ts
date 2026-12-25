import { chooseSaber, getSerial, type SerialPort } from './serial';

/**
 * Switches a working saber to update mode (the chip's built-in bootloader,
 * "DFU mode") without touching the board: ProffieOS restarts into it when it
 * gets `RebootDFU` over USB. Every ProffieOS 7 build for these boards has the
 * command (ProffieOS.ino). It is what `proffie-serial.sh RebootDFU` sends.
 *
 * A saber that doesn't start, or has other software, won't answer. Those need
 * the BOOT and RESET buttons.
 */

export function canSwitchToUpdateMode(): boolean {
  return getSerial() !== undefined;
}

/**
 * Asks which saber, then tells it to restart in update mode. Must be called
 * from a click. Rejects with a `NotFoundError` DOMException when nothing was
 * chosen.
 */
export async function switchToUpdateMode(): Promise<void> {
  await restartInUpdateMode(await chooseSaber());
}

/** Resolves once the command is sent; the saber then disappears and comes back as "STM32 BOOTLOADER". */
export async function restartInUpdateMode(port: SerialPort): Promise<void> {
  await port.open({ baudRate: 115200 });
  try {
    const writer = port.writable!.getWriter();
    await writer.write(new TextEncoder().encode('RebootDFU\r\n'));
    writer.releaseLock();
  } finally {
    // The port is often gone by now, because the saber restarted.
    await port.close().catch(() => undefined);
  }
}
