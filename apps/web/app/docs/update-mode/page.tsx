import type { ReactNode } from 'react';
import { BoardButtons, ButtonOrder } from '@/components/guides/BoardButtons';
import { Guide, GuideNote, GuideSection } from '@/components/guides/Guide';
import { FLASH_GUIDE_URL } from '@/components/guides/guides';
import { pageMetadata } from '@/lib/marketing/pageMetadata';

export const metadata = pageMetadata({
  title: 'Update mode (DFU), step by step',
  description:
    'When a Proffieboard needs update mode (DFU mode), which two buttons to press, how to tell it worked, and what to do when something goes wrong.',
  path: '/docs/update-mode',
});

const CONTENTS = [
  { id: 'needed', title: 'Do I need it?' },
  { id: 'before', title: 'Before you start' },
  { id: 'switch', title: 'First try: let the computer do it' },
  { id: 'buttons', title: 'The two small buttons on the board' },
  { id: 'check', title: 'Did it work?' },
  { id: 'leave', title: 'How to get out again' },
  { id: 'wrong', title: 'What can go wrong' },
  { id: 'never', title: 'What you should never do' },
];

function Out({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

const PROBLEMS: ReadonlyArray<{ see: string; why: string; fix: ReactNode }> = [
  {
    see: 'Nothing shows up on the computer',
    why: 'Most often the cable: many only charge. The USB port on some handles only charges too.',
    fix: 'Try another cable that carries data, then another port. Then try the buttons again.',
  },
  {
    see: 'The saber plays its start sound',
    why: 'It started normally, because BOOT was let go too early.',
    fix: 'Do it again, and let go of BOOT last.',
  },
  {
    see: 'The list in the browser is empty',
    why: 'The saber isn’t in update mode yet. On Windows, a driver may be missing.',
    fix: (
      <>
        Do the steps again. On Windows, run proffie-dfu-setup once, from the{' '}
        <Out href="https://pod.hubbe.net/proffieboard-setup.html">Proffieboard setup page</Out>.
      </>
    ),
  },
  {
    see: 'Arduino shows no port',
    why: 'Normal. A saber in update mode has none.',
    fix: 'Press Upload anyway.',
  },
  {
    see: 'It stops partway, or the cable came out while writing',
    why: 'Half of the new software is on the saber, so it can’t start.',
    fix: 'The saber isn’t broken. Use the two buttons, then write the file again, or your backup.',
  },
  {
    see: 'Everything was written, but the saber stays dark',
    why: 'It didn’t restart by itself, or the file is the wrong one: a .iap file, a file for another board, or settings for another saber.',
    fix: 'Turn off all power, wait a moment and turn it on. Still dark? Use the two buttons and put your backup back.',
  },
  {
    see: 'Sounds are missing afterward, or the card can’t be read',
    why: 'The saber’s card was open on the computer as a drive when it switched.',
    fix: 'Put your copy of the card back. Next time, eject the drive first.',
  },
  {
    see: 'The board gets hot',
    why: 'Something is touching that shouldn’t, a short circuit.',
    fix: 'Unplug it at once and turn off the battery. Don’t go on until you have found the cause.',
  },
];

export default function UpdateModeGuide() {
  return (
    <Guide
      slug="update-mode"
      contents={CONTENTS}
      intro={
        <p>
          Update mode is how a Proffieboard takes in new software over USB. Other pages call it DFU mode, boot mode or the
          bootloader. The saber doesn’t light up or make a sound in it. That is how it should be.
        </p>
      }
    >
      <GuideSection id="needed" title="Do I need it?">
        <ul>
          <li>
            <strong>Copying a blade to the SD card: no.</strong> You only take the card out and put it back.
          </li>
          <li>
            <strong>Putting new software on the saber: yes.</strong> But a saber that works can usually be switched from the
            computer. <strong>Connect my saber</strong> in KyberStation does it by itself when it is time, and so does Arduino
            when you press Upload.
          </li>
          <li>
            <strong>A saber that no longer starts: yes, with the two buttons.</strong> They work even then, because this part
            of the chip can’t be overwritten.
          </li>
        </ul>
      </GuideSection>

      <GuideSection id="before" title="Before you start">
        <ol>
          <li>
            Copy everything on the saber’s SD card to your computer.
          </li>
          <li>
            Use a USB cable that carries data. If your computer can see the saber as a drive or a port, the cable is fine.
          </li>
          <li>
            If the saber’s card shows up as a drive, eject it. Otherwise the files on it can get damaged.
          </li>
          <li>
            Leave the battery as it is. Never put one in or take one out while USB is plugged in: the board isn’t protected
            against a battery the wrong way round while it charges.
          </li>
        </ol>
      </GuideSection>

      <GuideSection id="switch" title="First try: let the computer do it">
        <p>
          This is for a saber that still starts. If you use <strong>Connect my saber</strong>, there is nothing to do: it
          switches the saber when it needs to. To switch it yourself, use Chrome or Edge and open the{' '}
          <strong>Advanced</strong> editor, then <strong>Put it on my saber</strong> and{' '}
          <strong>Install your own file</strong>. Press <strong>Switch the saber to update mode</strong> and choose your
          saber.
        </p>
        <p>
          Both send one word to the saber: <code>RebootDFU</code>. We have used that command many times on both of our
          sabers. KyberStation has sent it to one of them, an 89sabers V3.9-BT, and that worked. You can also type the word
          yourself in Arduino’s Serial Monitor.
        </p>
        <p>Nothing happened? Then use the buttons.</p>
      </GuideSection>

      <GuideSection id="buttons" title="The two small buttons on the board">
        <p>
          They are on the circuit board, not on the outside of the handle. They sit next to each other at the end away from
          the USB plug. On some sabers you have to take the electronics out of the handle to reach them. If you aren’t sure
          how, ask the shop.
        </p>
        <BoardButtons />
        <p>Use something thin that isn’t metal, like a toothpick. Bare metal parts sit right next to the buttons.</p>
        <ol>
          <li>Plug the USB cable in.</li>
          <li>Press BOOT and keep it down.</li>
          <li>Press RESET once and let it go. BOOT is still down.</li>
          <li>Let go of BOOT.</li>
        </ol>
        <ButtonOrder />
        <GuideNote>
          <p>
            The order matters. The board looks at BOOT at the moment RESET comes back up. If BOOT isn’t down then, the saber
            starts normally. That does no harm: do it again.
          </p>
        </GuideNote>
      </GuideSection>

      <GuideSection id="check" title="Did it work?">
        <p>
          The saber is silent, and its buttons do nothing. On the computer, look for a device called STM32 BOOTLOADER:
        </p>
        <ul>
          <li>In Chrome or Edge: press <strong>Connect</strong> on the install page. It is in the list.</li>
          <li>On a Mac: Apple menu, About This Mac, More Info, System Report, USB.</li>
          <li>On Windows: Settings, Bluetooth &amp; devices, Devices.</li>
          <li>
            On Linux: type <code>lsusb</code> and look for <code>0483:df11</code>.
          </li>
        </ul>
        <p>The saber no longer shows up as a drive or a port. That is normal too.</p>
      </GuideSection>

      <GuideSection id="leave" title="How to get out again">
        <p>
          Changed your mind? Press RESET alone, or turn off all power: the battery or power switch, and the USB cable. The
          saber then starts as before. Update mode by itself changes nothing.
        </p>
        <p>After new software is written, the saber should restart by itself. If it doesn’t, turn off all power once.</p>
      </GuideSection>

      <GuideSection id="wrong" title="What can go wrong">
        <p>
          The good news first: a write that fails or stops halfway doesn’t ruin the board. The saber has no working software
          until you write one again, and update mode is always there to do that.
        </p>
        <div className="divide-y divide-border-subtle border-y border-border-subtle">
          {PROBLEMS.map((p) => (
            <div key={p.see} className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[14rem_1fr]">
              <h3 className="!pt-0">{p.see}</h3>
              <div className="space-y-1">
                <p>{p.why}</p>
                <p className="text-text-primary">{p.fix}</p>
              </div>
            </div>
          ))}
        </div>
      </GuideSection>

      <GuideSection id="never" title="What you should never do">
        <ul>
          <li>Press the buttons with metal. A slip can cause a short circuit, and that can kill a board.</li>
          <li>Put in or take out the battery while USB is plugged in.</li>
          <li>
            Write to the part called Option Bytes, whatever a forum post says. Those are the chip’s own settings, and one of
            them can lock it for good. KyberStation and Arduino never touch them.
          </li>
          <li>Install new software without a backup. It is the only sure way back to what the shop put on your saber.</li>
        </ul>
        <p>
          Every command for doing this without the browser is in the <Out href={FLASH_GUIDE_URL}>Flash Guide</Out>.
        </p>
      </GuideSection>
    </Guide>
  );
}
