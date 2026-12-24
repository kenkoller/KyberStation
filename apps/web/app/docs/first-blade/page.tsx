import Link from 'next/link';
import { Guide, GuideNote, GuidePicture, GuideSection } from '@/components/guides/Guide';
import { ISSUES_URL } from '@/components/guides/guides';
import { pageMetadata } from '@/lib/marketing/pageMetadata';

export const metadata = pageMetadata({
  title: 'Your first blade',
  description:
    'A 5 minute guide to KyberStation: pick a lightsaber blade, swing it, change its color, then save and share it. You don’t need a saber.',
  path: '/docs/first-blade',
});

/** Links in the text, tall enough to tap. */
const LINK = 'inline-flex min-h-6 items-center';

export default function FirstBladePage() {
  return (
    <Guide
      slug="first-blade"
      intro={
        <p>
          KyberStation is a free web app for designing lightsaber blades. You see the blade on your screen and try it
          there, so you don’t need a saber. There is nothing to install and no account to make.
        </p>
      }
    >
      <GuideSection id="pick" title="1. Pick a blade">
        <p>
          <Link className={LINK} href="/editor">Open the editor</Link>. A blade is already lit. Below it, under{' '}
          <strong>Pick a look</strong>, choose one you like. We picked <strong>Mace Windu</strong>.
        </p>
        <GuidePicture
          src="/guides/first-blade/pick.webp"
          alt="The editor with a purple blade. Under it are a row of buttons, five tabs, cards for Yoda, Vader, Mace Windu and Rey, and a button to browse all blades. Mace Windu is chosen."
          width={1776}
          height={1380}
        />
        <p>
          Scroll the cards to see more. On a phone, the tabs are at the bottom of the screen, and this one is called{' '}
          <strong>Look</strong>.
        </p>
        <p>
          Want more to choose from? Press <strong>Browse all blades</strong> under <strong>Gallery</strong>. Search or
          filter, and select a blade to try it right away. The list stays open for the next one, and{' '}
          <strong>Undo</strong> brings back the one before. The <Link className={LINK} href="/gallery">gallery page</Link>{' '}
          tells you more about each blade.
        </p>
        <p>
          Not sure what something does? Press <strong>Help</strong> at the top, or the H key, and point at it. On a
          phone, tap it. While Help is on, the first press explains and the second one uses it. Escape, or{' '}
          <strong>Leave Help</strong>, brings you back.
        </p>
      </GuideSection>

      <GuideSection id="ignite" title="2. Ignite it">
        <p>
          Press <strong>Turn off</strong>, then <strong>Ignite</strong>, and watch the blade come on. To hear it too,
          press <strong>Sound off</strong> above the blade and choose the folder of a sound font from your computer.
          KyberStation comes without sounds, and the files stay with you.
        </p>
        <GuidePicture
          src="/guides/first-blade/ignite.webp"
          alt="The purple blade partly lit, growing out of the hilt."
          width={1776}
          height={720}
        />
        <p>
          The <strong>On and off</strong> tab has other ways for the blade to turn on and to go out, each with three speeds.
        </p>
      </GuideSection>

      <GuideSection id="move" title="3. Swing it and hit it">
        <p>Drag the blade to swing it, or use the buttons under it:</p>
        <ul>
          <li>
            <strong>Swing</strong>, <strong>Tilt</strong> and <strong>Twist</strong> move the blade.
          </li>
          <li>
            <strong>Clash</strong> is a hit from another blade. Look for a quick flash.
          </li>
          <li>
            <strong>Blast</strong> is a blaster shot stopped by the blade.
          </li>
          <li>
            <strong>Hold for lockup</strong> is two blades pressed together. Keep the button pressed.
          </li>
        </ul>
        <GuidePicture
          src="/guides/first-blade/clash.webp"
          alt="The whole blade flashing white after a press on Clash."
          width={1776}
          height={720}
          caption="A clash. The flash is very short."
        />
        <p>
          The looks under <strong>Reacts to you</strong> do more. Pick <strong>Duality</strong> and press{' '}
          <strong>Tilt</strong>: the blade turns blue as it points up.
        </p>
      </GuideSection>

      <GuideSection id="color" title="4. Change the color">
        <p>
          Open the <strong>Color</strong> tab and choose a color, or use <strong>Any color</strong> to mix your own. If
          you don’t like it, press <strong>Undo</strong>. A few looks bring their own colors, and the tab tells you so.
        </p>
        <GuidePicture
          src="/guides/first-blade/color.webp"
          alt="The Color tab with ten round color buttons. Teal is chosen, and the blade above is teal."
          width={1776}
          height={1040}
        />
      </GuideSection>

      <GuideSection id="save" title="5. Save it">
        <p>
          Press <strong>Save</strong> at the top, type a name, and press <strong>Save</strong> again. Your blade now
          appears first under <strong>Pick a look</strong>, and in the Gallery under <strong>My blades</strong>.
        </p>
        <GuideNote>
          <p>
            <strong>Saved blades stay in this browser, on this device.</strong> If you clear the browser’s data, they are
            gone. To keep a backup, open the <Link className={LINK} href="/gallery">Gallery</Link> and press <strong>Export all</strong>{' '}
            next to <strong>My blades</strong>. You get one file with all your saved blades. <strong>Import</strong> brings
            them back, on another computer too.
          </p>
        </GuideNote>
        <GuidePicture
          src="/guides/first-blade/yours.webp"
          alt="The My blades shelf in the Gallery with one saved blade called My first blade, and the buttons Export all and Import."
          width={1776}
          height={700}
        />
        <p>Select a blade under My blades to open it in the editor again.</p>
      </GuideSection>

      <GuideSection id="share" title="6. Share it">
        <p>
          In the editor, press <strong>Share</strong>, then <strong>Copy link</strong>, and paste it into a message to a
          friend. The link opens your blade in their browser, where they can try it and change it. Your own blade stays
          the same. <strong>Save as file</strong> and <strong>QR code</strong> are there too.
        </p>
        <p>
          To post your blade, choose <strong>Picture or GIF</strong> at the top of that window. You pick what moves, the
          shape and the background. A phone that scans the square code on the picture opens the blade.
        </p>
        <p>
          Did someone send you a blade? A link opens by itself. For a file, press <strong>Share</strong>, then{' '}
          <strong>Open a file</strong>. Press <strong>Save</strong> to keep it in My blades, or <strong>Undo</strong> to
          go back to your own.
        </p>
        <p>
          If you change your blade later, copy a new link. The old link still shows the old blade.
        </p>
        <p>
          That’s your first blade. If something here was unclear, please{' '}
          <a className={LINK} href={ISSUES_URL}>tell us on GitHub</a>.
        </p>
      </GuideSection>
    </Guide>
  );
}
