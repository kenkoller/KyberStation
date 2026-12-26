import { afterEach, describe, expect, it, vi } from 'vitest';
import { SILENCE } from '@/lib/install/saberTalk';
import { canSwitchToUpdateMode, switchToUpdateMode } from '@/lib/webusb';
import { SWITCH } from '@/lib/webusb/updateMode';
import { PretendSaber, SIGNAL } from '../install/pretendSaber';

Object.assign(SILENCE, { answered: 1, unanswered: 5 });
Object.assign(SWITCH, { signalMs: 1, goneMs: 1, helloMs: 40 });

afterEach(() => vi.unstubAllGlobals());

describe('switchToUpdateMode', () => {
  it('gives the board its signal, and is fine with the saber vanishing', async () => {
    const saber = new PretendSaber('Dec 24 2026 10:00:00');
    const choose = vi.spyOn(saber.navigator.serial, 'requestPort');
    vi.stubGlobal('navigator', saber.navigator);
    expect(canSwitchToUpdateMode()).toBe(true);
    expect(await switchToUpdateMode()).toBe(true);
    expect(saber.mode).toBe('update');
    expect(saber.heard).toEqual([SIGNAL]);
    // Only Proffieboards are listed (0x1209 in the Arduino core's boards.txt).
    expect(choose).toHaveBeenCalledWith({ filters: [{ usbVendorId: 0x1209 }] });
  });

  it('uses the command of ProffieOS when the signal did nothing', async () => {
    const saber = new PretendSaber('Dec 24 2026 10:00:00');
    saber.deaf = 1;
    vi.stubGlobal('navigator', saber.navigator);
    expect(await switchToUpdateMode()).toBe(true);
    expect(saber.mode).toBe('update');
    // Exactly what scripts/hardware-test/proffie-serial.sh sends: ProffieOS compares the whole word.
    expect(saber.heard).toEqual([SIGNAL, 'RebootDFU']);
  });

  it('says so when the saber stays on', async () => {
    const saber = new PretendSaber('Dec 24 2026 10:00:00');
    saber.deaf = 99;
    vi.stubGlobal('navigator', saber.navigator);
    expect(await switchToUpdateMode()).toBe(false);
    expect(saber.heard).toEqual([SIGNAL, 'RebootDFU', 'RebootDFU']);
  });

  it('is not offered where the browser has no serial ports', async () => {
    vi.stubGlobal('navigator', {});
    expect(canSwitchToUpdateMode()).toBe(false);
    await expect(switchToUpdateMode()).rejects.toThrow();
  });
});
