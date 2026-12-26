import Link from 'next/link';
import { Guide, GuideNote, GuidePicture, GuideSection } from '@/components/guides/Guide';
import { FLASH_GUIDE_URL, ISSUES_URL, PROFFIEBOARD_SETUP_URL, guideHref } from '@/components/guides/guides';
import { pageMetadata } from '@/lib/marketing/pageMetadata';

export const metadata = pageMetadata({
  title: 'Put it on your saber',
  description:
    'Find out which saber you have, put your blade on it with one button or by way of the SD card, step by step, and fix common problems.',
  path: '/docs/on-your-saber',
});

/** A link inside a sentence, tall enough to tap. */
function TextLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-block">
      {children}
    </a>
  );
}

export default function OnYourSaberGuide() {
  return (
    <Guide
      slug="on-your-saber"
      intro={
        <p>
          You have a blade you like on the screen. This guide helps you get it onto a real saber. You don’t need to
          program, but how easy it is depends on the saber you own.
        </p>
      }
    >
      <GuideSection id="your-own" title="Make a blade your own">
        <p>
          Open the editor in <strong>Simple</strong> and choose a blade under <strong>Pick a look</strong>. Then change
          it:
        </p>
        <ul>
          <li>
            <strong>Color</strong> sets the blade color. Some blades also have a shimmer, a small movement in the light.
          </li>
          <li>
            <strong>On and off</strong> sets how the blade turns on and goes out, and how fast.
          </li>
          <li>
            <strong>Save</strong> keeps the blade in this browser.
          </li>
        </ul>
        <GuidePicture
          src="/guides/on-your-saber/color.webp"
          alt="The simple editor with a teal blade. The Color tab is open, with ten colors, an Any color box, and three shimmer choices: Still, Gentle and Lively."
          width={1560}
          height={1256}
        />
      </GuideSection>

      <GuideSection id="reacts" title="How blades react">
        <p>
          A saber feels when it moves and when it is hit. Try this with the buttons under the blade. <strong>Clash</strong>{' '}
          is one hit, <strong>Blast</strong> is a blocked shot, and a lockup is two blades pressed together.
        </p>
        <p>
          Under <strong>How it reacts</strong> you choose what a swing and a clash look like: a trail of light, for
          example, or a blade that cracks where it is hit. The
          blades on the <strong>Reacts to you</strong> shelf go further. Battle Scars, for example, keeps a glowing mark
          after each hit.
        </p>
        <GuidePicture
          src="/guides/on-your-saber/reacts.webp"
          alt="The Battle Scars blade: purple, with four glowing orange marks where it was hit. Below it are the buttons Turn off, Pause, Play all, Swing, Tilt, Twist, Clash and Blast."
          width={1560}
          height={800}
          caption="Battle Scars after four clashes."
        />
      </GuideSection>

      <GuideSection id="which-saber" title="Which saber do I have?">
        <p>
          Inside the handle is a small computer called the <strong>board</strong>. It controls the light and sound, and
          it decides what you can do here. Look at the shop page where you bought the saber. The board’s name is often
          next to the word “board” or “core”. Then choose your saber in the editor, under{' '}
          <strong>Put it on my saber</strong>:
        </p>
        <ul>
          <li>
            <strong>89sabers V3.9-BT.</strong> Over USB, straight from the app, or by way of the SD card. Both worked on
            the one we tested.
          </li>
          <li>
            <strong>89sabers V3.9</strong> (without BT). Over USB. Our software worked on the one we tested, but we
            haven’t put it on from the app yet.
          </li>
          <li>
            <strong>A plain Proffieboard V3.</strong> Over USB. The software builds without errors, but nobody has
            confirmed it on a real saber yet. It is not for the older V2.
          </li>
          <li>
            <strong>A Proffie saber from another shop.</strong> Each shop wires its sabers differently, so you need the
            shop’s own settings file, <code>config.h</code>. You paste it in <strong>Advanced</strong>, under{' '}
            <strong>Put it on my saber</strong>. Then it goes over USB too. This is untested.
          </li>
          <li>
            <strong>Xenopixel V3.</strong> You can download files for the SD card. The blade color and speeds carry over.
            Looks and ignitions become the closest ones Xenopixel has, and the clash, lockup and blast colors are left
            out. We haven’t tried the files on a real saber, so copy the whole card to your computer first.
          </li>
          <li>
            <strong>CFX or Golden Harvest.</strong> We can’t make files these sabers read. In <strong>Advanced</strong>,
            under <strong>Put it on my saber</strong>, you can download your colors and timings as notes, and enter them in the app
            that came with your saber.
          </li>
        </ul>
        <p>Still not sure? Ask the shop before you change anything.</p>
      </GuideSection>

      <GuideSection id="card-or-firmware" title="SD card or new software?">
        <p>
          These are the two ways to change a Proffie saber. The <strong>SD card</strong> is the small memory card in the
          saber. It holds the sounds and, on some sabers, the list of presets. A <strong>preset</strong> is one blade
          with its sounds. The <strong>software</strong>, also called firmware, runs on the board and draws the blade.
        </p>
        <h3>New software carries the whole blade</h3>
        <p>
          Everything in your design goes along: the interactive blades, the swing reactions, every ignition. The app makes
          the software and puts it on your saber over the USB cable. It replaces the software and the presets your saber has
          now, and the first time the app keeps a copy of them for you.
        </p>
        <h3>The SD card leaves the rest of your saber as it is</h3>
        <p>
          Your saber keeps its own software and its other presets. Plain, gradient, fire and unstable blades should come
          out close to what you see, though we haven’t compared each one on a real saber. Some details are left out, such
          as shimmer, swing reactions and special ignitions. The interactive blades, like Battle Scars, keep only their
          colors.
        </p>
        <p>
          We have tested this only on the 89sabers V3.9-BT. Another Proffie saber needs software that reads presets from
          the card, and not every shop turns that on.
        </p>
        <GuidePicture
          src="/guides/on-your-saber/choose-saber.webp"
          alt="The Put it on my saber tab for the 89sabers V3.9-BT. It says that your blade goes over the USB cable with everything in it, and that this was tested on a real one. Below is a large button, Connect my saber."
          width={1800}
          height={660}
          caption="The way over USB. The one with the SD card is further down on the same page."
        />
      </GuideSection>

      <GuideSection id="one-button" title="Over USB, step by step">
        <p>
          For sabers with a Proffieboard V3. You need Chrome or Edge on a computer, and a USB cable that carries data. Many
          only charge. It takes a minute or two, and there is nothing to install on a Mac. Windows needs a driver once: run
          proffie-dfu-setup from the{' '}
          <TextLink href={PROFFIEBOARD_SETUP_URL}>Proffieboard setup page</TextLink> before you start.
        </p>
        <ol>
          <li>
            Open your blade. Do you want more than one? Open each of them and press <strong>Add to saber</strong>. The whole
            list then goes on together.
          </li>
          <li>
            Go to <strong>Put it on my saber</strong> and choose your saber.
          </li>
          <li>
            Plug the saber into the computer and turn its power on, as you always do. Don’t put it in DFU mode. Press{' '}
            <strong>Connect my saber</strong> and pick it in the window that opens.
          </li>
          <li>Choose which sounds on your card belong to each preset, and how hard you want to tap for a clash.</li>
          <li>
            Press the big button. Your browser now builds the software by itself. The first time, it downloads about 25 MB
            for that.
          </li>
          <li>
            The app switches your saber to update mode. The first time, your browser asks once more: press{' '}
            <strong>Choose STM32 BOOTLOADER</strong>, pick that name in the window and press <strong>Connect</strong>. It is
            your saber, under the name it has in update mode.
          </li>
          <li>
            Leave the cable in until the app says that your saber has your presets. Then unplug it and press the ignite
            button.
          </li>
        </ol>
        <p>
          In between, your saber goes dark and silent. That is normal. The first time, the app may ask you to eject the
          saber’s card. Do that on the computer, and leave the card in the saber.
        </p>
        <p>
          <strong>Spoken names go along.</strong> If your list has them, they go to the card over the cable. The first time,
          the saber starts before they are on it, and may say “font directory not found” once. After that it says the name
          of your preset.
        </p>
        <h3>Your saber keeps its card to itself</h3>
        <p>
          Many sabers open their card as a drive each time you plug them in, and wait until you eject it. With the software
          from the app that no longer happens. To copy sounds to the card, connect your saber and press{' '}
          <strong>Open its card on this computer</strong>. Eject the drive when you are done, and the saber has its card back.
        </p>
        <p>
          <strong>To go back:</strong> connect your saber again, open <strong>More</strong> and press{' '}
          <strong>Put the old software back</strong>. The copy is kept in this browser and is also in your downloads. Keep that
          file: it is the only sure way back to what the shop put on your saber.
        </p>
        <p>
          <strong>Use one tab.</strong> Only one page at a time can talk to your saber. Close other KyberStation tabs, and
          programs like Arduino, before you start.
        </p>
        <GuideNote>
          <p>
            <strong>What we have tried.</strong> In December 2026 the app put 19 presets on our 89sabers V3.9-BT, twice, from
            Chrome on a Mac. The browser built the software, and the whole way took under a minute. The spoken names reached
            its card, and the card opened on the computer. Putting the old software back worked the day before. We haven’t
            tried another saber, a computer with Windows or Linux, or the V3.9-BT’s phone app afterwards.
          </p>
        </GuideNote>
        <h3>Do I need DFU mode?</h3>
        <p>
          Not with a saber that works. DFU mode, or update mode, is how the board takes in new software, and the app switches
          your saber to it when it is time. Your saber is dark then, and starts by itself when it is done. If you switch it
          yourself before you connect it, the app can’t find it in the first list. The two small buttons on the board are for
          a saber that doesn’t start any more.{' '}
          <Link href={guideHref('update-mode')}>Update mode (DFU), step by step</Link> shows where they are and what can go
          wrong, also on Windows. For the SD card you don’t need it.
        </p>
        <h3>If you would rather build it yourself</h3>
        <p>
          Or if you have the older Proffieboard V2: the app gives you the settings file, <code>config.h</code>. You build the
          software on your computer and put it on the saber with typed commands. The{' '}
          <TextLink href={FLASH_GUIDE_URL}>Flash Guide</TextLink> shows each step. Make a backup first, as it says. This has
          worked on both of our sabers.
        </p>
      </GuideSection>

      <GuideSection id="sd-card" title="Put it on the SD card, step by step">
        <p>
          You need Chrome or Edge on a computer, and a way to read the card. These steps are for the 89sabers V3.9-BT.
        </p>
        <ol>
          <li>Turn the saber off, take out the SD card and put it in your computer.</li>
          <li>Copy everything on the card to a folder on your computer. This is your backup.</li>
          <li>
            In the editor, open your blade. Go to <strong>Put it on my saber</strong>, choose{' '}
            <strong>89sabers V3.9-BT</strong> and press <strong>Open the SD card</strong>.
          </li>
          <li>
            Press <strong>Open card</strong> and choose the card itself, not a folder on it. If the browser asks, allow it
            to change files. You now see the presets on your card.
          </li>
          <li>
            Press <strong>Use design</strong> next to a preset to give it your blade. It keeps its name and sounds. Or
            press <strong>Add it as a new preset</strong> to put your blade at the end of the list.
          </li>
          <li>Change names and sounds if you like. The arrows change the order.</li>
          <li>
            Press <strong>Save deck to card</strong> and wait for the message that starts with “Saved”. Your changes are
            on the card only after that.
          </li>
          <li>Eject the card, put it back and turn the saber on.</li>
        </ol>
        <GuidePicture
          src="/guides/on-your-saber/sd-card.webp"
          alt="The Copy to your SD card window. It lists four short steps, with an Open card button below them."
          width={1520}
          height={774}
        />
        <p>
          To add another blade, close the window, open that blade and do the same again. Everything else in your deck stays
          as it was.
        </p>
      </GuideSection>

      <GuideSection id="sounds" title="Sounds">
        <p>
          A <strong>sound font</strong> is a folder with all the sounds for one saber: the hum, the swings, the clashes.
          KyberStation doesn’t put a sound font on your saber. What you hear in the editor is only a preview. Two things do
          go on the card: the swing settings in Advanced, and spoken names, see below.
        </p>
        <ul>
          <li>
            <strong>On the SD card:</strong> the box next to each preset’s name lists the folders on your card. Choose the
            sound font you want. A new preset starts with the sounds of the first preset. To use a new font, one made for
            Proffie, copy its folder to the top level of the card before you press <strong>Open card</strong>.
          </li>
          <li>
            <strong>With new software:</strong> once your saber is connected, choose for each preset one of the folders on its
            card. To add a sound font, copy its folder to the top level of the card. A saber with software from the app
            opens its card on the computer when you ask for it, see above.
          </li>
          <li>
            <strong>How the swings sound:</strong> in Advanced, open <strong>Audio</strong>, then{' '}
            <strong>Swing and hum</strong>. Pick Smooth, Snappy or Heavy, or set it yourself. This works with the
            software already on your saber: two small text files go into the font’s folder, and the sounds stay as they
            are.
          </li>
          <li>
            <strong>Spoken names, on Proffie sabers:</strong> your saber can say the name of a preset when you switch to it.
            Open your saber list, tick <strong>Say the name of each preset</strong>, then record each name or choose a sound
            file. Each recording goes on the card in a small folder of its own, with a name that starts with{' '}
            <code>KName</code>. Over USB they go along by themselves. <strong>Write to Card</strong> in Advanced writes them
            too. From a ZIP, copy them yourself, all of them.
            A <code>config.h</code> alone leaves them out. We haven’t tried this on a saber from the app yet.
          </li>
        </ul>
      </GuideSection>

      <GuideSection id="problems" title="If something goes wrong">
        <h3>The sound cuts out</h3>
        <p>
          Try another SD card first. One of our sabers stuttered because its card was too slow. With a different card, the
          same saber played well.
        </p>
        <h3>The saber says “font directory not found” when you switch presets</h3>
        <p>
          That preset looks for a folder that isn’t on the card. Its other sounds still play. If the missing folder starts
          with <code>KName</code>, it holds a spoken name: put your list on the saber again, write to the card again, or copy
          the folder from your ZIP. Otherwise copy the missing sound font to the top level of the card.
        </p>
        <h3>The app says “No preset list found here”</h3>
        <p>
          Choose the top level of the card, not a folder on it. If the card is new, start the saber with it once, then try
          again.
        </p>
        <h3>The blade doesn’t look like your design</h3>
        <p>
          The card can’t carry everything, so a simpler blade is normal. If nothing changed at all, your shop may have
          turned these blade styles off.
        </p>
        <h3>You want your old presets back</h3>
        <p>
          Copy <code>presets.ini</code> and <code>presets.tmp</code> from your backup to the top level of the card. Replace
          both, because the saber can read either one.
        </p>
        <h3>The saber stays dark after new software</h3>
        <p>
          Don’t panic, it isn’t broken. Unplug it, turn its power off and on, and try again. Still dark? Put it in{' '}
          <Link href={guideHref('update-mode')}>update mode</Link> with the two buttons on the board and plug it in. In the
          app, open the line about a dark saber, under <strong>Connect my saber</strong>. Press{' '}
          <strong>It is in update mode</strong>, then <strong>More</strong> and <strong>Put the old software back</strong>. The{' '}
          <TextLink href={FLASH_GUIDE_URL}>Flash Guide</TextLink> shows how to do the same with typed commands.
        </p>
        <p>
          This is a hobby project, and we have tested only two sabers. If something here is wrong, or if it worked on a
          saber we haven’t tested, please <TextLink href={ISSUES_URL}>tell us on GitHub</TextLink>.
        </p>
      </GuideSection>
    </Guide>
  );
}
