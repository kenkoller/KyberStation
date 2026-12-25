import Link from 'next/link';
import { Guide, GuideNote, GuidePicture, GuideSection } from '@/components/guides/Guide';
import { FLASH_GUIDE_URL, ISSUES_URL, guideHref } from '@/components/guides/guides';
import { pageMetadata } from '@/lib/marketing/pageMetadata';

export const metadata = pageMetadata({
  title: 'Put it on your saber',
  description:
    'Find out which saber you have, choose between the SD card and new firmware, copy your blade to the card step by step, and fix common problems.',
  path: '/docs/on-your-saber',
});

const CONTENTS = [
  { id: 'your-own', title: 'Make a blade your own' },
  { id: 'reacts', title: 'How blades react' },
  { id: 'which-saber', title: 'Which saber do I have?' },
  { id: 'card-or-firmware', title: 'SD card or firmware?' },
  { id: 'sd-card', title: 'Put it on the SD card, step by step' },
  { id: 'sounds', title: 'Sounds' },
  { id: 'problems', title: 'If something goes wrong' },
];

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
      contents={CONTENTS}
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
            <strong>89sabers V3.9-BT.</strong> Use the SD card. New firmware also worked on the one we tested.
          </li>
          <li>
            <strong>89sabers V3.9</strong> (without BT). Use new firmware. It worked on the one we tested.
          </li>
          <li>
            <strong>A plain Proffieboard V3.</strong> Use new firmware. Our files build without errors, but nobody has
            confirmed them on a real saber yet. They are not for the older V2.
          </li>
          <li>
            <strong>A Proffie saber from another shop.</strong> Each shop wires its sabers differently, so you need the
            shop’s own settings file, <code>config.h</code>. You paste it in <strong>Advanced</strong>, under{' '}
            <strong>Export</strong>. This is untested.
          </li>
          <li>
            <strong>Xenopixel V3.</strong> You can download files for the SD card. The blade color and speeds carry over.
            Looks and ignitions become the closest ones Xenopixel has, and the clash, lockup and blast colors are left
            out. We haven’t tried the files on a real saber, so copy the whole card to your computer first.
          </li>
          <li>
            <strong>CFX or Golden Harvest.</strong> We can’t make files these sabers read. In <strong>Advanced</strong>,
            under <strong>Export</strong>, you can download your colors and timings as notes, and enter them in the app
            that came with your saber.
          </li>
        </ul>
        <p>Still not sure? Ask the shop before you change anything.</p>
      </GuideSection>

      <GuideSection id="card-or-firmware" title="SD card or firmware?">
        <p>
          These are the two ways to change a Proffie saber. The <strong>SD card</strong> is the small memory card in the
          saber. It holds the sounds and, on some sabers, the list of presets. A <strong>preset</strong> is one blade
          with its sounds, and the whole list is called a <strong>deck</strong>. <strong>Firmware</strong> is the
          software inside the board. The app just calls it “software”.
        </p>
        <h3>Choose the SD card if you want the easy way</h3>
        <p>
          Your saber keeps its own firmware and its other presets. Plain, gradient, fire and unstable blades should come
          out close to what you see, though we haven’t compared each one on a real saber. Some details are left out, such
          as shimmer, swing reactions and special ignitions. The interactive blades, like Battle Scars, keep only their
          colors. They won’t react the way they do on the screen.
        </p>
        <p>
          We have tested this only on the 89sabers V3.9-BT. Another Proffie saber needs firmware that reads presets from
          the card, and not every shop turns that on.
        </p>
        <GuidePicture
          src="/guides/on-your-saber/choose-saber.webp"
          alt="The Put it on my saber tab. It lists seven choices, and 89sabers V3.9-BT is chosen. The app suggests copying the blade to the SD card and says: It leaves out: how the blade moves and reacts."
          width={1800}
          height={660}
          caption="The app tells you what the card can’t carry. Here, Battle Scars would no longer keep its marks."
        />
        <h3>Choose firmware if you want the whole blade</h3>
        <p>
          You need new firmware for the interactive blades, and for sabers that can’t read presets from the card. It
          takes more time: you download a settings file, build the firmware on your computer, and copy it to the saber
          over USB. That last step is called <strong>flashing</strong>. You will type some commands. The{' '}
          <TextLink href={FLASH_GUIDE_URL}>Flash Guide</TextLink> shows them step by step. A file you download in Simple
          holds only the blade that is open.
        </p>
        <GuideNote>
          <p>
            <strong>Make a backup first.</strong> New firmware replaces what is on your saber, including the shop’s
            presets. The backup is your way back, and the Flash Guide shows how to make it. Only two sabers have been
            confirmed with our firmware: one 89sabers V3.9 and one V3.9-BT. On the V3.9-BT, we haven’t tested the phone
            app after flashing.
          </p>
        </GuideNote>
        <p>
          The editor can also install the firmware you built, in Chrome or Edge, and it saves a backup first. That worked
          on one of our sabers in April 2026. We have improved it since, and the new version is untested on a saber. The
          Flash Guide’s commands have worked on both of ours.
        </p>
        <h3>Do I need DFU mode?</h3>
        <p>
          Not for the SD card. For firmware, yes: it is how the board takes in new software. A saber that works can usually
          be switched from the computer. For the others there are two small buttons on the board.{' '}
          <Link href={guideHref('update-mode')}>Update mode (DFU), step by step</Link> shows where they are and what can go
          wrong.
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
            <strong>With new firmware:</strong> the app tells you the folder name it expects. Put your sounds in a folder
            with exactly that name, at the top level of the card.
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
            <code>KName</code>. <strong>Write to Card</strong> puts them there. From a ZIP, copy them yourself, all of them.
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
          with <code>KName</code>, it holds a spoken name: write to the card again from KyberStation, or copy the folder from
          your ZIP. Otherwise copy the missing sound font to the top level of the card.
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
        <h3>The saber stays dark after flashing</h3>
        <p>
          Don’t panic, it isn’t broken. Put it in{' '}
          <Link href={guideHref('update-mode')}>update mode</Link> with the two buttons on the board, then put your backup
          back, as shown in the <TextLink href={FLASH_GUIDE_URL}>Flash Guide</TextLink>.
        </p>
        <p>
          This is a hobby project, and we have tested only two sabers. If something here is wrong, or if it worked on a
          saber we haven’t tested, please <TextLink href={ISSUES_URL}>tell us on GitHub</TextLink>.
        </p>
      </GuideSection>
    </Guide>
  );
}
