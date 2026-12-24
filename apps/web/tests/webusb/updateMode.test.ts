import { afterEach, describe, expect, it, vi } from 'vitest';
import { canSwitchToUpdateMode, switchToUpdateMode } from '@/lib/webusb';

function fakeSerial() {
  const sent: Uint8Array[] = [];
  const port = {
    open: vi.fn(async () => {}),
    close: vi.fn(async () => {
      throw new DOMException('The device has been lost.', 'NetworkError');
    }),
    writable: new WritableStream<Uint8Array>({ write: (chunk) => void sent.push(chunk) }),
  };
  const requestPort = vi.fn(async (_options: { filters: { usbVendorId: number }[] }) => port);
  vi.stubGlobal('navigator', { serial: { requestPort } });
  return { sent, port, requestPort };
}

afterEach(() => vi.unstubAllGlobals());

describe('switchToUpdateMode', () => {
  it('sends the ProffieOS command, and is fine with the saber vanishing', async () => {
    const { sent, port, requestPort } = fakeSerial();
    expect(canSwitchToUpdateMode()).toBe(true);
    await switchToUpdateMode();
    // Exactly what scripts/hardware-test/proffie-serial.sh sends: ProffieOS compares the whole word.
    expect(new TextDecoder().decode(sent[0])).toBe('RebootDFU\r\n');
    expect(sent).toHaveLength(1);
    expect(port.close).toHaveBeenCalled();
    // Only Proffieboards are listed (0x1209 in the Arduino core's boards.txt).
    expect(requestPort.mock.calls[0]![0]).toEqual({ filters: [{ usbVendorId: 0x1209 }] });
  });

  it('is not offered where the browser has no serial ports', async () => {
    vi.stubGlobal('navigator', {});
    expect(canSwitchToUpdateMode()).toBe(false);
    await expect(switchToUpdateMode()).rejects.toThrow();
  });
});
