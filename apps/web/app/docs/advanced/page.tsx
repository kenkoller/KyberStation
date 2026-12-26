import Link from 'next/link';
import type { ReactNode } from 'react';
import { Guide, GuideNote, GuidePicture, GuideSection } from '@/components/guides/Guide';
import { FLASH_GUIDE_URL, ISSUES_URL } from '@/components/guides/guides';
import { pageMetadata } from '@/lib/marketing/pageMetadata';

export const metadata = pageMetadata({
  title: 'Go further',
  description:
    'For people who flash their own Proffieboard: routing, gestures, interactive blades, importing a config, and how the exported ProffieOS code works.',
  path: '/docs/advanced',
});

const CONTENTS = [
  { id: 'editor', title: 'The Advanced editor' },
  { id: 'layers-and-routing', title: 'Layers and routing' },
  { id: 'gestures', title: 'Gestures and buttons' },
  { id: 'interactive', title: 'Interactive blades' },
  { id: 'live-code', title: 'Write the code yourself' },
  { id: 'import', title: 'Import a config you have' },
  { id: 'export', title: 'Export and compile' },
  { id: 'flash', title: 'Back up and flash' },
  { id: 'boards', title: 'What works on which board' },
  { id: 'code', title: 'Read and edit the code' },
];

// The samples below are output of generateStyleCode() and designComment() in
// packages/codegen. `…` marks what was cut.

const LAYER_ORDER = `StylePtr<
  Layers<
    AudioFlicker<…>,  // blade style
    AlphaL<Black, …>, // shimmer
    BlastL<…>,
    SimpleClashL<…>,
    LockupTrL<…>,     // lockup
    …                 // drag and more
    InOutTrL<
      TrWipe<300>,    // ignition
      TrWipeIn<800>   // retraction
    >
  >
>()`;

const ROUTED = `AlphaL<
  Black,
  Scale<
    BrownNoiseF<Int<12000>>,
    Int<0>,
    Scale<
      SwingSpeed<400>,
      Int<3277>,
      Int<22938>
    >
  >
>`;

const FURY = `Layers<
  Rgb<0,140,255>,
  AlphaL<
    BrownNoiseFlicker<
      Rgb<255,60,0>,
      Rgb<255,158,128>,
      50
    >,
    SmoothStep<
      Scale<
        ChangeSlowly<
          SwingSpeed<200>,
          …
        >,
        Int<-3932>,
        Int<36045>
      >,
      Int<-5898>
    >
  >
>`;

const DESIGN_COMMENT = `/* KyberStation design 19kfpkg, for pasting back in: {"name":"Fury","baseColor":{"r":0,"g":140,"b":255},…,"style":"fury","ignition":"standard",…} */`;

function Code({ label, children }: { label: string; children: string }) {
  return (
    <pre
      tabIndex={0}
      aria-label={label}
      className="overflow-x-auto rounded border border-border-subtle bg-bg-secondary p-4 font-mono text-ui-sm leading-relaxed [font-variant-ligatures:none] text-text-primary"
    >
      {children}
    </pre>
  );
}

function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex min-h-6 items-center">
      {children}
    </a>
  );
}

export default function AdvancedGuidePage() {
  return (
    <Guide
      slug="advanced"
      contents={CONTENTS}
      intro={
        <p>
          This guide is for people who already compile ProffieOS and flash their own Proffieboard. It shows what the
          Advanced editor adds, what really ends up in the exported code, and where the limits are. The code is written
          for ProffieOS 7.x, and we compile it against 7.12.
        </p>
      }
    >
      <GuideSection id="editor" title="The Advanced editor">
        <p>
          Press <strong>Advanced</strong> at the top right. It is the same design as in Simple, with more controls. The
          list on the left goes from the design, to how the blade reacts, to your saber. The blade stays at the top, slim, so
          the page has room. <strong>Bigger</strong> makes it large. <strong>View</strong> adds its LEDs one by one, and
          graphs. The blade runs the generated ProffieOS code, so you see what you export. Only some of the older ignitions are drawn our
          own way. Their page says which ones look simpler on the saber. <strong>Play all</strong> shows everything the
          design does, one after another.
        </p>
        <p>
          <strong>Guide</strong>, at the top right of each page, opens the explanation of that page. For steps instead of
          background, see <Link href="/docs/how-to">How do I…?</Link>
        </p>
        <GuidePicture
          src="/guides/advanced/editor.webp"
          alt="The Advanced editor with the Duality blade open: the blade at the top, under it a row with the color, style, ignition, retraction and fine tuning, the list of sections on the left, the list of styles in the middle and the style's settings on the right."
          width={2560}
          height={2000}
        />
      </GuideSection>

      <GuideSection id="layers-and-routing" title="Layers and routing">
        <p>Every design is exported as one stack of ProffieOS layers. This one is Stable, shortened:</p>
        <Code label="The order of layers in an exported style">{LAYER_ORDER}</Code>
        <p>
          You fill that stack from <strong>Blade Style</strong>, <strong>Color</strong>,{' '}
          <strong>Combat Effects</strong> and <strong>Ignition &amp; Retraction</strong>.
        </p>
        <p>
          In <strong>Combat Effects</strong> every effect has a choice of looks, and so do swings. A clash can crack the
          blade, and harder hits crack it further. A lockup can build heat and vent it when you let go. Press{' '}
          <strong>Try it</strong> next to a look to pick it and see it.
        </p>
        <p>
          On <strong>Ignition &amp; Retraction</strong>, <strong>Build Your Own</strong> opens a timeline. Put steps on
          it, such as a wipe, a wave, sparks or a pause, and drag them until it feels right. Steps that light the blade
          become the transitions of <code>InOutTrL</code>. Flashes and sparks become layers above it. On the same page
          you can make the ignition last as long as its sound: the code then reads <code>WavLen</code>, and falls back
          to your time when the font has no such sound.
        </p>
        <p>
          <strong>Pace</strong> sets how an ignition gets going: starts slow, starts fast, bounces first. In the code
          it bends the time of the transition with <code>BendTimePowX</code>. Ignitions made of several parts keep the
          pace they have. None of this has been tried on a saber yet.
        </p>
        <p>
          <strong>Layers</strong> adds your own right above the style: a color or a second style, with its own place,
          strength and movement. A layer can drift, follow the tilt of the blade, or ride up on a swing.
        </p>
        <p>
          <strong>Reactions</strong> are sentences: when this happens, do that, here, for this long. Pick a trigger such
          as a swing, a hard hit or holding still, and add a condition if you like (only while it points down). Press{' '}
          <strong>Try it</strong> to play it on the preview. The saber can&apos;t tell where it was hit, so a burn lands
          in a new spot each time.
        </p>
        <p>
          <strong>Phases</strong> puts several complete looks in one preset and switches between them while the blade
          is lit: from the hilt with color change, or by itself on a hard hit, a blaster block or a new ignition. The bar
          at the top of each page shows which phase you are editing.
        </p>
        <p>
          On a staff or a crossguard, a second bar shows <strong>which blade</strong> you are editing. Every blade can have
          a look of its own. In <code>config.h</code> each gets its own style in the preset, so different looks take more
          firmware space than blades that look the same.
        </p>
        <p>
          <strong>Routing</strong> lets the saber move a slider for you, while the blade is lit. Pick a source, such
          as swing speed, tilt, twist, sound, battery, a clash or a blaster block, and a slider. The saber works it out
          itself, so what you see in the preview is what it does.
        </p>
        <p>
          To try it, choose Stable, open Routing and press <strong>Reactive Shimmer</strong>, under{' '}
          <strong>Ready-made routes</strong>. It adds this layer:
        </p>
        <Code label="The shimmer layer with swing routed to it">{ROUTED}</Code>
        <p>
          The last <code>Scale</code> is the slider. At rest it stays at your setting, 10%. A fast swing adds the
          route&apos;s 60%. <strong>Combine</strong> decides how the two meet: add, multiply, replace, or the higher or
          lower one. Several routes can share a slider, and they are worked out from top to bottom.
        </p>
        <GuidePicture
          src="/guides/advanced/routing.webp"
          alt="The Routing page: ready-made routes on the left, with Reactive Shimmer first, and a form on the right with a source, a slider, how to combine them and an amount."
          width={1904}
          height={930}
        />
        <p>
          Some things can&apos;t move while the saber runs: the ignition and retraction settings, the size of clash and
          lockup effects, the number of waves, and every color except the base color. The app tells you when you pick
          one. A formula can use any source, but it can&apos;t round, or divide by something that moves. The comment
          above the code on the <strong>config.h</strong> page lists your routes.
        </p>
      </GuideSection>

      <GuideSection id="gestures" title="Gestures and buttons">
        <p>
          On <strong>Buttons &amp; Gestures</strong> you choose the prop file, the part of ProffieOS that decides what buttons
          and gestures do. There are six: Fett263, SA22C, BC, Shtok, Caiwyn and the ProffieOS standard. The page shows
          what each press does, for one and for two buttons, and has the switches of that prop, such as Twist On or
          Force Push. Your choice goes into <code>config.h</code>. It counts for the whole file, not for one preset, and
          is taken from the design that is open when you export. Good to know:
        </p>
        <ul>
          <li>
            Until you choose, the export uses the prop of your saber&apos;s profile: Fett263 for 89sabers and the stock
            V3. A saber with its own prop, such as Sabertrio, may not work fully with another one.
          </li>
          <li>
            If you pasted your own <code>config.h</code>, it keeps its prop and defines. Change them in your file.
          </li>
          <li>
            Some switches can&apos;t be compiled together. The page says which. The one you turned on last wins, and a
            comment in the file names what was left out.
          </li>
          <li>
            <strong>Special Abilities</strong> takes the place of <code>FETT263_MULTI_PHASE</code>, which those profiles
            use otherwise. ProffieOS can&apos;t compile the two together.
          </li>
          <li>
            We compiled every prop with its switches, but tried only Fett263 on a saber.
          </li>
          <li>
            The <strong>Routing</strong> tab on this page connects events to a slider. A blade style can see effects,
            not buttons, so &ldquo;Click&rdquo; there means the blaster block that a click sets off, and
            &ldquo;Twist&rdquo; means a quick turn of the hilt. Each row says what sets it off.
          </li>
        </ul>
      </GuideSection>

      <GuideSection id="interactive" title="Interactive blades">
        <p>
          The last 24 entries in Blade Style, from Rolling Star to Echo, answer to how you move. They are normal
          ProffieOS styles, with no changes to ProffieOS. Most follow the same recipe:
        </p>
        <ol>
          <li>
            Read an input: <code>SwingSpeed</code>, <code>BladeAngle</code>, <code>TwistAngle</code>, or an event such
            as <code>EFFECT_CLASH</code>.
          </li>
          <li>
            Smooth it with <code>ChangeSlowly</code>, so the blade has some weight.
          </li>
          <li>
            Turn it into a place on the blade with <code>Scale</code>, and into light with <code>SmoothStep</code> or{' '}
            <code>Bump</code>.
          </li>
        </ol>
        <p>This is Fury. Keep swinging and heat climbs from the hilt:</p>
        <Code label="The Fury style, shortened">{FURY}</Code>
        <GuidePicture
          src="/guides/advanced/fury.webp"
          alt="Fury in the preview at a slow swing: the third of the blade nearest the hilt glows orange, the rest is still blue."
          width={1776}
          height={480}
          caption="Fury at a slow swing. The Motion Simulation page has sliders for swing, angle and twist."
        />
        <p>
          The first twenty were tried on our own 89sabers saber. The last four,{' '}
          <strong>Two Spells, Fuel Gauge, Combo and Echo</strong>, have only been checked against ProffieOS code on a
          computer. A saber can&apos;t feel where it was hit, so Battle Scars places its burns in turn. High Striker
          depends on your clash settings and may need tuning.
        </p>
        <GuideNote>
          <strong>Two Spells changes the whole config.</strong> It needs <code>FETT263_SPECIAL_ABILITIES</code>, which
          the export turns on by itself. It takes the place of <code>FETT263_MULTI_PHASE</code>, so holding a button and
          twisting no longer changes presets, in any preset of that file. With any other prop file its spells never
          start.
        </GuideNote>
      </GuideSection>

      <GuideSection id="live-code" title="Write the code yourself">
        <p>
          Open <strong>Live code</strong>, under Design. It starts with the code of your current design. Change it, and
          the blade changes as you type.
        </p>
        <ul>
          <li>Mistakes are marked where they are, in plain words. Until they are fixed, the blade keeps the last code that worked.</li>
          <li>Names complete as you type, with a short explanation. The colors are listed under the code, and each opens a picker.</li>
          <li>Save, share and every export use your code exactly as you wrote it.</li>
          <li>
            From then on your code drives the blade, not the controls. A bar on the design pages says so.{' '}
            <strong>Use the controls</strong> brings back the design you had.
          </li>
        </ul>
        <GuideNote>
          It checks names, values and brackets, but it is not a compiler. The build has the last word. Code that uses
          your own templates or defines also needs them in your <code>config.h</code>.
        </GuideNote>
      </GuideSection>

      <GuideSection id="import" title="Import a config you have">
        <p>There are two kinds of import.</p>
        <h3>Your styles</h3>
        <ol>
          <li>
            Open <strong>Put it on my saber</strong>, then <strong>config.h</strong>, and scroll down to{' '}
            <strong>Import ProffieOS code</strong>.
          </li>
          <li>
            Press <strong>Paste code</strong> and paste one style, or a whole <code>config.h</code>. Press{' '}
            <strong>Read the code</strong>.
          </li>
          <li>
            Press <strong>Apply to Editor</strong>. With several presets, the button says how many it will import, and
            each one is saved in your library.
          </li>
        </ol>
        <p>
          Your code is kept as it is, and exported as it is. Changing colors in the normal pages does not change it. The{' '}
          <strong>Live code</strong> page does: edit the code there, or open <strong>Parts</strong> to see it as a tree.{' '}
          <strong>Use the controls</strong> gives you the normal controls back, but keeps only what KyberStation
          recognized. If parts of your code would be lost, it tells you which and asks first. Save the original before you
          go on.
        </p>
        <GuidePicture
          src="/guides/advanced/imported.webp"
          alt="The config.h page after an import: a box says the original ProffieOS code is preserved on export, with the buttons Save Preset and Use the controls, and the imported code below."
          width={1400}
          height={920}
        />
        <GuideNote>
          This keeps the blade styles, not the rest of the file. To keep your own hardware settings, do the next step
          too.
        </GuideNote>
        <h3>Your hardware</h3>
        <p>
          If your saber has no built-in profile, open <strong>Put it on my saber</strong>, choose{' '}
          <strong>A Proffie saber from another shop</strong>, open the saber list and pick the option to paste your{' '}
          <code>config.h</code>. The export then replaces the <code>presets[]</code> array and leaves your blades, pins
          and other settings alone. It only adds a define when a preset, such as Two Spells, can&apos;t work without it. If
          that define clashes with one of yours, it leaves a comment in the file instead, and you decide.
        </p>
      </GuideSection>

      <GuideSection id="export" title="Export and compile">
        <ol>
          <li>
            For more than one preset, open each design and press <strong>Add to saber</strong>. The list is on{' '}
            <strong>Saber Profiles</strong>, where you can change its order. While it is empty, the file holds the open
            design only.
          </li>
          <li>
            On <strong>Hardware</strong>, check the number of LEDs. It starts at the maker&apos;s number for your saber,
            and is saved with that saber.
          </li>
          <li>
            To see if it all fits on the board, open <strong>Put it on my saber</strong>, then <strong>What it costs</strong>. It
            estimates firmware space for the whole list, and battery time for the open design.
          </li>
          <li>
            Open <strong>Put it on my saber</strong> and choose your saber. For a Proffieboard V3 the app can now do the rest
            by itself: <Link href="/docs/on-your-saber#one-button">over USB, step by step</Link>. To compile it yourself, open{' '}
            <strong>Build it yourself instead</strong>.
          </li>
          <li>
            Press <strong>Download config.h</strong>. It replaces the presets on the saber, so compare it with the
            config you use now: number of blades, LED count, pins, buttons and volume.
          </li>
          <li>
            Put it in the <code>config</code> folder of ProffieOS, point <code>CONFIG_FILE</code> at it, and compile as
            usual. The board settings are in the Flash Guide.
          </li>
        </ol>
        <GuidePicture
          src="/guides/advanced/output.webp"
          alt="The page Put it on my saber, with the 89sabers V3.9 chosen. It recommends putting the design on over USB and says what was tested. On the left are the other parts of the page, such as SD card and files, config.h and What it costs."
          width={1980}
          height={1020}
        />
        <p>
          Some settings travel in the sound font&apos;s folder and need no flashing: how the swings sound (
          <strong>Audio</strong>, <strong>Swing and hum</strong>) and the pictures for a screen in the hilt (
          <strong>Put it on my saber</strong>, <strong>Small screen</strong>). They come with the ZIP and with{' '}
          <strong>Write to Card</strong>. The screen itself has to be turned on in <code>config.h</code> once. We have
          not tried it on a real screen.
        </p>
        <p>
          If you only want one style for a config you maintain yourself, press <strong>Only the open design</strong> on
          the <strong>config.h</strong> page and copy it. With more than one blade in <code>NUM_BLADES</code>, each preset needs a style for each blade.
        </p>
      </GuideSection>

      <GuideSection id="flash" title="Back up and flash">
        <p>
          <strong>Save the firmware that is on the saber before you write anything.</strong> On a saber from a shop, it
          may be the only copy you can get. Check that the backup has the full size: 524288 bytes on a V3, 262144 on a
          V2.
        </p>
        <p>
          If you flash with <code>dfu-util</code>, use the <code>.dfu</code> file, prepared as the guide shows. Do not
          write the <code>.iap</code> file to <code>0x08000000</code>. It has no boot block and the saber will not
          start. We made that mistake many times.
        </p>
        <p>
          <Out href={FLASH_GUIDE_URL}>Open the Flash Guide</Out>
        </p>
        <p>
          The app can do all of this from the browser as well. Its one button worked on our V3.9-BT in December 2026, and it
          copies the old software first. For a file you built, use <strong>Install your own file</strong>. An earlier version
          of it worked on a V3.9 in April 2026. The typed commands in the Flash Guide have worked on both.
        </p>
      </GuideSection>

      <GuideSection id="boards" title="What works on which board">
        <ul>
          <li>
            <strong>89sabers V3.9 and V3.9-BT:</strong> custom firmware is confirmed, on one saber of each. Bluetooth
            after flashing the V3.9-BT is untested.
          </li>
          <li>
            <strong>Stock Proffieboard V3:</strong> compiles, but we have not tried it on a board. If you do, please{' '}
            <Out href={ISSUES_URL}>tell us how it went</Out>.
          </li>
          <li>
            <strong>Proffieboard V2:</strong> no profile for a stock board. Paste your own <code>config.h</code>. Also
            untested on a board.
          </li>
          <li>
            <strong>Sabertrio:</strong> paste the factory config. The built-in profile covers only one of its four blades and needs a
            prop file that is not part of ProffieOS.
          </li>
          <li>
            <strong>SD card presets</strong> (confirmed on the V3.9-BT): colors and a simple look carry over. Routing,
            the interactive blades, your own code and looks for a second blade or side blades need firmware.
          </li>
          <li>
            <strong>Xenopixel, CFX and Golden Harvest:</strong> they don&apos;t run ProffieOS code. Xenopixel gets its
            own files, not yet tried on a saber. The other two get notes to copy by hand.
          </li>
        </ul>
      </GuideSection>

      <GuideSection id="code" title="Read and edit the code">
        <p>
          The file has the usual ProffieOS parts: <code>CONFIG_TOP</code>, <code>CONFIG_PROP</code>,{' '}
          <code>CONFIG_PRESETS</code> and <code>CONFIG_BUTTONS</code>. After each preset&apos;s name there is a comment
          like this one, shortened here:
        </p>
        <Code label="A KyberStation design comment, shortened">{DESIGN_COMMENT}</Code>
        <p>
          ProffieOS ignores it. KyberStation uses it to open the export again: paste the code back in, and the design
          returns with all its settings. The short key, here <code>19kfpkg</code>, is made from the style code.
        </p>
        <ul>
          <li>
            <strong>You changed only spaces, line breaks or comments:</strong> the key still fits and the design comes
            back.
          </li>
          <li>
            <strong>You changed the code, even one number:</strong> your code wins. The old design is ignored, and the
            style is imported like any other ProffieOS code. Other presets in the file still come back.
          </li>
          <li>
            <strong>You deleted the comment:</strong> the code still compiles, and it is imported as code. A few very
            large designs, such as image styles, are exported without the comment.
          </li>
        </ul>
        <p>
          Two habits help. Make changes in KyberStation for as long as it can do what you want, and edit by hand last.
          And save a copy of the design before you edit, with <strong>Save</strong> above the blade, or with{' '}
          <strong>Share</strong>, <strong>Save as file</strong>.
        </p>
        <p>
          If the exported code does not compile, or the saber shows something else than the preview, please{' '}
          <Out href={ISSUES_URL}>report it</Out> with your <code>config.h</code>. This is a hobby project, and such
          reports help a lot.
        </p>
      </GuideSection>
    </Guide>
  );
}
