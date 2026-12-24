/**
 * Switches a working saber to update mode (the chip's built-in bootloader,
 * "DFU mode") without touching the board: ProffieOS restarts into it when it
 * gets `RebootDFU` over USB. Every ProffieOS 7 build for these boards has the
 * command (ProffieOS.ino). It is what `proffie-serial.sh RebootDFU` sends.
 *
 * A saber that doesn't start, or has other software, won't answer. Those need
 * the BOOT and RESET buttons.
 */

/** The part of the Web Serial API used here; TypeScript's DOM types leave it out. */
interface SerialPort {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  readonly writable: WritableStream<Uint8Array> | null;
}

interface Serial {
  requestPort(options: { filters: { usbVendorId: number }[] }): Promise<SerialPort>;
}

/** A running Proffieboard. In update mode it shows the chip maker's id instead. */
const PROFFIEBOARD_VENDOR_ID = 0x1209;

function getSerial(): Serial | undefined {
  if (typeof navigator === 'undefined') return undefined;
  return (navigator as unknown as { serial?: Serial }).serial;
}

export function canSwitchToUpdateMode(): boolean {
  return getSerial() !== undefined;
}

/**
 * Asks which saber, then tells it to restart in update mode. Must be called
 * from a click. Resolves once the command is sent; the saber then disappears
 * and comes back as "STM32 BOOTLOADER". Rejects with a `NotFoundError`
 * DOMException when nothing was chosen.
 */
export async function switchToUpdateMode(): Promise<void> {
  const serial = getSerial();
  if (!serial) throw new Error("This browser can't send commands to a saber.");
  const port = await serial.requestPort({ filters: [{ usbVendorId: PROFFIEBOARD_VENDOR_ID }] });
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
