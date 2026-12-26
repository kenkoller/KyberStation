import Link from 'next/link';
import { Guide, GuideNote, GuidePicture, GuideSection } from '@/components/guides/Guide';
import { pageMetadata } from '@/lib/marketing/pageMetadata';

export const metadata = pageMetadata({
  title: 'How do I…?',
  description:
    'Short steps for the Advanced editor: a blade that changes after five hits, a second style on top, light painting, your own ignition, sliders the saber moves, and how swings sound.',
  path: '/docs/how-to',
});

/** Links in the text, tall enough to tap. */
const LINK = 'inline-flex min-h-6 items-center';

export default function HowToPage() {
  return (
    <Guide
      slug="how-to"
      intro={
        <>
          <p>
            Everything here is in the <strong>Advanced</strong> editor. Press <strong>Advanced</strong> at the top right.
            The pages are in the list on the left. On a phone, the button at the top left opens that list.
          </p>
          <p className="mt-3">
            Not sure what a button does? Rest the mouse on it, or press and hold it on a phone. Many settings also have a{' '}
            <strong>?</strong> next to them.
          </p>
          <div className="mt-4">
            <GuideNote>
              <p>
                <strong>Your saber needs new firmware for this.</strong> Only the sounds work without it. Presets
                on the SD card can’t hold the rest. Phases, reactions, layers and live sliders are new. They work on our saber in three blades, Hit Points,
                Collider and Gravitas, and we check the rest against ProffieOS on a computer. Nobody has tried the looks of
                effects and your own ignitions on a real saber yet.
              </p>
            </GuideNote>
          </div>
        </>
      }
    >
      <GuideSection id="phases" title="Make the blade change after five hits">
        <p>One preset can hold several looks, called phases. The saber goes from one to the next by itself.</p>
        <ol>
          <li>
            Open <strong>Phases</strong>, under Design, and press <strong>Add a second phase</strong>. Your blade is now the
            first phase. The second one has another color, and you are editing it.
          </li>
          <li>
            Give the second phase the look you want: its style, its color, its effects. The bar at the top of each page
            shows which phase you are editing. Click the other one to go back to it.
          </li>
          <li>
            Go back to <strong>Phases</strong>. Under <strong>Next phase when</strong>, choose{' '}
            <strong>it has been hit a few times</strong>, and set <strong>Every</strong> to 5.
          </li>
          <li>
            With the blade on, press <strong>Clash</strong> above the blade five times.
          </li>
        </ol>
        <GuidePicture
          src="/guides/how-to/phases.webp"
          alt="The Phases page with two phases. Under it, Next phase when is set to: it has been hit a few times, and Every to 5 hits."
          width={1902}
          height={750}
        />
        <p>
          <strong>Blend over</strong> sets how slowly one phase turns into the next. After the last phase comes the first
          again. In a hurry? Among the examples, <strong>Anger rises</strong> is a ready-made set of three. It puts a new
          blade in place of yours.
        </p>
        <p>
          <strong>Would you rather switch with a button?</strong> Keep <strong>you use color change on the hilt</strong>.
          The page then says which buttons to press on your saber.
        </p>
      </GuideSection>

      <GuideSection id="reactions" title="Make the blade answer to something else">
        <p>
          A reaction is a sentence: when this happens, do that. For example: when you hold still, freeze over.
        </p>
        <ol>
          <li>
            Open <strong>Reactions</strong>, under Reactivity. The examples show what is possible: press a picture to see
            it move, and <strong>Add</strong> to put it on your blade. For your own, press{' '}
            <strong>Add a reaction</strong>.
          </li>
          <li>
            Choose what sets it off under <strong>When</strong>, and what the blade does under <strong>Then</strong>. The
            sentence at the top changes with you.
          </li>
          <li>
            <strong>Only while</strong> adds a condition, such as: only while it points down.
          </li>
          <li>
            Press <strong>Try it</strong>.
          </li>
        </ol>
        <GuidePicture
          src="/guides/how-to/reaction.webp"
          alt="The Reactions page with one reaction. The sentence reads: when it has been hit 3 times, send out a wave at the hilt. Below it are the choices for When, Only while and Then."
          width={1902}
          height={1000}
        />
        <p>A saber can’t feel where it was hit. A burn or a crack lands in a new spot each time, or in the place you set.</p>
      </GuideSection>

      <GuideSection id="layers" title="Put a second style on the blade">
        <p>Say you want flames near the tip of a calm blade.</p>
        <ol>
          <li>
            Open <strong>Layers</strong>, under Design, and press <strong>Add a style</strong>.
          </li>
          <li>
            Under <strong>Style</strong>, choose <strong>Fire</strong>.
          </li>
          <li>
            <strong>Starts at</strong> and <strong>Ends at</strong> say where it goes: 0% is the hilt, 100% is the tip.{' '}
            <strong>Soft edges</strong> lets it run into the rest of the blade.
          </li>
          <li>
            <strong>Movement</strong> can make it drift, follow the tilt of the blade, or ride to the tip on a swing.
          </li>
        </ol>
        <p>
          The top of the list covers what is below it. Clashes and other effects always stay on top. To mix a second
          style through the whole blade, use <strong>Blend &amp; Layer</strong> on the <strong>Fine tuning</strong> page.
        </p>
      </GuideSection>

      <GuideSection id="in-the-air" title="Light painting: write a word in the air">
        <p>
          The blade writes a word or a picture while you swing it. To the eye it is only a flicker. A photo with a{' '}
          <strong>long exposure</strong>, taken in a <strong>dark place</strong>, shows it whole. So you need a camera that
          can keep looking for a second or two, or a phone with a mode or an app for light trails.
        </p>
        <ol>
          <li>
            Open <strong>Blade Style</strong> and choose <strong>Light Painting</strong>. In Simple, the looks under{' '}
            <strong>Light painting</strong> are the same thing.
          </li>
          <li>
            Type your text. Or press <strong>A picture</strong> and choose one of yours: simple shapes with strong colors
            work best.
          </li>
          <li>
            Choose its colors: one color, two, a rainbow, or the light of another style, such as fire.
          </li>
          <li>
            The picture shows what the photo will look like. <strong>Swing it</strong> plays the swing.
          </li>
        </ol>
        <GuidePicture
          src="/guides/how-to/in-the-air.webp"
          alt="Light Painting on the Blade Style page. A photo shows YODA in green letters along the arc of a swing. Below it are the text, the letters and the colors."
          width={1342}
          height={1072}
        />
        <p>To take the photo:</p>
        <ol>
          <li>
            Put the camera on something firm. Start with <strong>2 seconds, ISO 100 and f/8</strong>, and focus by hand on
            where you stand.
          </li>
          <li>
            Face the camera. Turn the saber on, lean it out to your right and hold it still for a moment. The blade stays
            dark.
          </li>
          <li>
            Start the exposure and press the <strong>blast button</strong> on your saber, the one that blocks shots. Swing
            over to your left in one smooth move of about half a second, with your hands in one place, and stop. Only this
            one swing paints. For the next photo, press the button again.
          </li>
          <li>
            Too bright? Use f/11 or f/16. Too dark? Use ISO 200 or 400. If the word reads backwards, turn on{' '}
            <strong>Mirror</strong>.
          </li>
        </ol>
        <p>
          <strong>Want it over your usual blade?</strong> Open <strong>Layers</strong> and press <strong>Add light painting</strong>.
          The word then lies on top of your style, on the next swing after a blast. Each word or picture takes room of its own on the saber,
          and the page says how much. This is new: our own 89sabers V3.9-BT has written its first words, pictures have not been tried yet.
        </p>
      </GuideSection>

      <GuideSection id="blades" title="Give each blade of my saber its own look">
        <p>
          The second blade of a staff and the side blades of a crossguard follow the main blade until you change them.
          Each can have its own style, colors, ignition, retraction and effects.
        </p>
        <ol>
          <li>
            Open <strong>Hardware</strong>, under Your saber, and pick <strong>Staff</strong> or <strong>Crossguard</strong>{' '}
            as the shape.
          </li>
          <li>
            Go to <strong>Blade Style</strong>. A bar at the top now shows your blades. Press the one you want to change.
          </li>
          <li>
            Change what you like, on any page under Design and Reactivity. The preview shows every blade at once.
          </li>
          <li>
            Press <strong>Main blade</strong> in the bar when you are done with the other one.
          </li>
        </ol>
        <p>
          <strong>Look of this blade</strong>, in the same bar, copies the main blade&apos;s look, takes one from your own
          blades or the gallery, swaps two blades, or makes the blade follow the main one again. The Hardware page sets
          when each blade lights up: together, a moment later, or when the main blade is out.
        </p>
        <p>
          Phases belong to the main blade. A blade with a look of its own keeps it in every phase. Blades that are soldered
          to the same data wire can only show the same, and the Hardware page tells you when that is so.
        </p>
      </GuideSection>

      <GuideSection id="colors" title="Use two colors on one blade">
        <p>There are three ways, from simple to free:</p>
        <ul>
          <li>
            <strong>A tip in another color.</strong> Open <strong>Fine tuning</strong>, under Design, and find{' '}
            <strong>Tip &amp; Emitter</strong>. Pick a <strong>Tip Color</strong>,
            then set how long and how soft it is.
          </li>
          <li>
            <strong>A color that fades into another.</strong> Open <strong>Color</strong>, under Design, and press{' '}
            <strong>Use Gradient</strong> at the bottom. Then choose the colors along the blade.
          </li>
          <li>
            <strong>A band anywhere.</strong> Open <strong>Layers</strong> and press <strong>Add a color</strong>.
          </li>
        </ul>
        <p>
          The tabs <strong>Clash</strong>, <strong>Lockup</strong> and <strong>Blast</strong> on the Color page change
          the colors of the effects.
        </p>
      </GuideSection>

      <GuideSection id="clash" title="Change how a clash looks">
        <ol>
          <li>
            Open <strong>Combat Effects</strong>, under Design, and choose <strong>Clash</strong> in the list.
          </li>
          <li>
            Press <strong>Try it</strong> next to a look, such as <strong>Fracture</strong> or{' '}
            <strong>Shockwave</strong>. That picks it and plays it.
          </li>
          <li>Change its sliders below the looks.</li>
        </ol>
        <p>
          Blasts, stabs, lockups, drags, melts, lightning, Force and swings work the same way. <strong>Plain</strong>{' '}
          brings back the simple version.
        </p>
      </GuideSection>

      <GuideSection id="ignition" title="Build my own ignition">
        <ol>
          <li>
            Open <strong>Ignition &amp; Retraction</strong>, under Design, and choose <strong>Build Your Own</strong> at the
            top of the list.
          </li>
          <li>
            You get a timeline with three steps. Drag a step to move it. Drag its ends to make it longer.
          </li>
          <li>
            Add more under <strong>Add a step</strong>, such as a wave, sparks or a pause. Or start from a ready-made one,
            like <strong>False start</strong>.
          </li>
          <li>
            Set the <strong>Ignition time</strong>, then press <strong>Play ignition</strong>.
          </li>
        </ol>
        <GuidePicture
          src="/guides/how-to/ignition.webp"
          alt="Build Your Own on the Ignition and Retraction page: a timeline with a charging glow, a wipe and a color flash, and buttons to add more steps."
          width={1902}
          height={1000}
        />
        <p>
          The tab <strong>Retraction</strong> does the same for turning off. Some of the older ignitions in the list say{' '}
          <strong>Simpler on the saber</strong>, because ProffieOS can’t draw them the way the preview does. What you build
          yourself runs as the same code in both.
        </p>
      </GuideSection>

      <GuideSection id="match-sound" title="Make the ignition as long as its sound">
        <ol>
          <li>
            Open <strong>Ignition &amp; Retraction</strong> and scroll down to <strong>As long as the sound</strong>.
          </li>
          <li>
            Tick <strong>Ignition</strong>. Retraction, blasts and clashes can follow their sounds too.
          </li>
        </ol>
        <p>
          Your saber measures the sound it plays, so this fits every sound font. To see the real length in the preview,
          open that font on the <strong>Audio</strong> page first.
        </p>
      </GuideSection>

      <GuideSection id="routing" title="Let tilt or sound move a slider">
        <p>
          A live slider listens to something the saber feels, and moves by itself while the blade is on.
        </p>
        <ol>
          <li>
            Open <strong>Live sliders</strong>, under Reactivity.
          </li>
          <li>
            Press <strong>Add</strong> on a ready-made one. <strong>Raise to glow</strong> makes the hilt glow as you raise
            the blade.
          </li>
          <li>
            Or press <strong>New live slider</strong>: choose a <strong>Source</strong>, such as Angle, Twist or Sound, then
            a <strong>Slider</strong>, and press <strong>Add it</strong>.
          </li>
          <li>
            Try it on the page <strong>Try it by hand</strong>. It has sliders for swing, angle and twist.
          </li>
        </ol>
        <p>
          Nothing to see? Raise the <strong>Amount</strong>. The{' '}
          <Link className={LINK} href="/docs/advanced#layers-and-routing">next guide</Link> explains the rest, with the
          code.
        </p>
      </GuideSection>

      <GuideSection id="swings" title="Change how the swings sound">
        <p>
          This one works with the software already on your Proffie saber. Two small text files go into the sound font’s
          folder. The sounds stay as they are.
        </p>
        <ol>
          <li>
            Open <strong>Audio</strong>, under Your saber. On the tab <strong>Sounds</strong>, open the folder of the sound font
            that is on your saber.
          </li>
          <li>
            On the tab <strong>Swing and hum</strong>, pick <strong>Smooth</strong>, <strong>Snappy</strong> or{' '}
            <strong>Heavy</strong>. Or set each slider yourself.
          </li>
          <li>
            Turn the sound on at the top, light the blade and press <strong>Swing once</strong>.
          </li>
          <li>
            Write it to the card: open <strong>Put it on my saber</strong>, then <strong>SD card and files</strong>.
          </li>
        </ol>
        <p>
          Your presets have to use this font, so the files know where to go. The page tells you when none does.
        </p>
      </GuideSection>

      <GuideSection id="own-sounds" title="Use another sound for an effect">
        <p>This one works with the software already on your Proffie saber too.</p>
        <ol>
          <li>
            Open <strong>Audio</strong>, under Your saber. On the tab <strong>Sounds</strong>, open the folder of the sound font
            that is on your saber.
          </li>
          <li>
            Find the effect, such as <strong>Clash</strong>, and press <strong>Use another sound</strong>. Pick one of the
            font’s other sounds, or a file on your computer.
          </li>
          <li>
            Press <strong>Hear it</strong>.
          </li>
          <li>
            Write it to the card: open <strong>Put it on my saber</strong>, then <strong>SD card and files</strong>. The files it replaces
            are first copied to a backup folder on the card.
          </li>
        </ol>
      </GuideSection>

      <GuideSection id="buttons" title="Choose what the buttons do">
        <ol>
          <li>
            Open <strong>Buttons &amp; Gestures</strong>, under Your saber.
          </li>
          <li>
            The first choice is the prop file. It is the part of ProffieOS that listens to your buttons. Keep the one marked{' '}
            <strong>Usual</strong> if you are not sure.
          </li>
          <li>
            The table shows what each press does. Choose <strong>1 button</strong> or <strong>2 buttons</strong> to match
            your hilt.
          </li>
          <li>
            Below it, turn on what you like, such as <strong>Twist On</strong>.
          </li>
        </ol>
        <p>This counts for the whole saber, not for one preset.</p>
      </GuideSection>

      <GuideSection id="phone" title="Swing my phone like a saber">
        <ol>
          <li>
            Open your design on the phone. On your computer, press <strong>Share</strong>. It has a link you can send to
            it, and a <strong>QR code</strong> to scan.
          </li>
          <li>
            On the phone, in <strong>Simple</strong>, press <strong>Use this phone as the hilt</strong>. In Advanced, open
            fullscreen and press <strong>Use as hilt</strong>.
          </li>
          <li>
            Press <strong>Start</strong>. If the phone asks, allow it to use the motion sensors.
          </li>
        </ol>
        <p>
          <strong>The blade doesn’t move?</strong> Your browser keeps the motion sensors back. Brave does that until you tap
          the icon next to the web address and allow them for this site. If you opened the link inside another app, such as
          Reddit, open it in Chrome or Safari itself.
        </p>
        <p>
          Hold the phone upright: the blade comes out of the top. You see all of it, with its tip and the top of the hilt,
          drawn thicker than it is so it shows on a small screen. Tap the screen to block a shot, and keep pressing for a
          lockup. Keep a firm grip, and don’t hit anything with it.
        </p>
      </GuideSection>

      <GuideSection id="sabers" title="Keep my sabers apart">
        <p>
          Each saber has its own board, LED count and list of presets. The files you export are made for the saber you are
          working on.
        </p>
        <ol>
          <li>
            Open <strong>My sabers</strong>, under Your saber, and press <strong>New Saber</strong>. Give it a name, choose
            its board and press <strong>Create</strong>.
          </li>
          <li>
            Open a design you want on it and press <strong>Add the open design</strong>.{' '}
            <strong>Add to saber</strong>, at the bottom of the editor, does the same from any page.
          </li>
          <li>Drag the presets into the order you want. The saber plays them in that order.</li>
        </ol>
        <p>
          The button with the name of your saber, at the bottom left of the editor, switches between them.
        </p>
      </GuideSection>

      <GuideSection id="hilt" title="Build a hilt that looks like mine">
        <p>
          The hilt is a picture for the preview. Your saber gets none of it, so try anything you like.
        </p>
        <ol>
          <li>
            Open <strong>Hilt</strong>, under Your saber. The buttons above the pictures show one kind of hilt, such as curved
            ones. Pick the hilt that comes closest to yours, and press{' '}
            <strong>Change this hilt</strong>. You get a copy to work on.
          </li>
          <li>
            Open a part in the list to swap it for another one, or give it a finish of its own. The arrows move a part closer
            to the blade or further away.
          </li>
          <li>
            Choose the metal, the colors and the size on the right. <strong>Add a crystal chamber</strong> puts in a
            window with a crystal that glows.
          </li>
          <li>
            Press <strong>3D</strong> to see it from every side. Drag it to turn it, or use the arrow keys.
          </li>
          <li>Give it a name. It is saved as you go.</li>
        </ol>
        <p>
          The hilt belongs to the saber you are working on, and each saber can have its own. When you save a saber as a file,
          its hilt goes along.
        </p>
      </GuideSection>

      <GuideSection id="fits" title="Check that it fits on my saber">
        <p>
          Open <strong>Put it on my saber</strong>, then <strong>What it costs</strong>. The bar shows how much of the board’s memory your
          presets take, and what each one adds. Below it is how long the battery lasts with this blade.
        </p>
        <p>
          Too big? Take out a phase or a layer, or use the same style in several presets, because they share its code. These
          are estimates, and the page says how far off they can be.
        </p>
        <p>
          All set? <Link className={LINK} href="/docs/on-your-saber">Put it on your saber</Link>.
        </p>
      </GuideSection>
    </Guide>
  );
}
