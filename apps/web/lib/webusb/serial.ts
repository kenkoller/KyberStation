// The saber while it runs, over Web Serial. In update mode it is another USB
// device, see connect.ts.

/** The part of the Web Serial API used here; TypeScript's DOM types leave it out. */
export interface SerialPort {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  setSignals?(signals: { dataTerminalReady: boolean }): Promise<void>;
  getInfo?(): { usbVendorId?: number };
  /** Newer browsers also list ports that are not plugged in. */
  readonly connected?: boolean;
  readonly readable: ReadableStream<Uint8Array> | null;
  readonly writable: WritableStream<Uint8Array> | null;
}

export interface Serial {
  requestPort(options: { filters: { usbVendorId: number }[] }): Promise<SerialPort>;
  getPorts(): Promise<SerialPort[]>;
  addEventListener(type: 'connect' | 'disconnect', listener: () => void): void;
  removeEventListener(type: 'connect' | 'disconnect', listener: () => void): void;
}

/** A running Proffieboard. In update mode it shows the chip maker's id instead. */
const PROFFIEBOARD_VENDOR_ID = 0x1209;

export function getSerial(): Serial | undefined {
  if (typeof navigator === 'undefined') return undefined;
  return (navigator as unknown as { serial?: Serial }).serial;
}

/**
 * Asks which saber. Must be called from a click. Rejects with a
 * `NotFoundError` DOMException when nothing was chosen.
 */
export async function chooseSaber(): Promise<SerialPort> {
  const serial = getSerial();
  if (!serial) throw new Error("This browser can't send commands to a saber.");
  return serial.requestPort({ filters: [{ usbVendorId: PROFFIEBOARD_VENDOR_ID }] });
}

/** The saber that is plugged in and was chosen here before. Null when there is none, or more than one. */
export async function knownSaberPort(): Promise<SerialPort | null> {
  const ports = (await getSerial()?.getPorts()) ?? [];
  const here = ports.filter((p) => p.connected !== false && p.getInfo?.().usbVendorId === PROFFIEBOARD_VENDOR_ID);
  return here.length === 1 ? here[0]! : null;
}
