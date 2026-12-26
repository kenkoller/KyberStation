// ─── The words of Help ───
//
// To explain something new, write its topic here and put `data-help="<id>"` on
// the control, or on the group it is in. A control with a "?" beside it or a
// good hint (`title`) needs no topic. tests/helpMode.test.tsx finds the ones
// without words.
//
// Say what it does on the blade, when someone wants it, and any limit.

import { SECTION_HELP, TRIED } from '@/lib/sectionHelp';
import type { SectionId } from '@/stores/uiStore';

export interface HelpTopic {
  /** Left out when the control says its own name. */
  name?: string;
  text: string;
}

const HELP_TOPICS = {
  // ─── The top bar ───
  help: { name: 'Help', text: 'Shows what everything is for. Point at something, or tap it, and read. Press Help again or Escape to go back to designing.' },
  history: { name: 'History', text: 'Every step you took, the newest first. Press one to go straight to it, back or forward. Reset is here too.' },
  reset: { name: 'Reset', text: 'Goes back to the blade as you opened it, or to a plain one to start again. Your saber’s settings stay, and Undo brings your design back.' },
  'history-steps': { name: 'Steps', text: 'What you changed, the newest first. Press a step to see the blade as it was then. The later steps stay in the list until you change something.' },
  undo: { name: 'Undo', text: 'Takes back your last change. Press it again to go back further. It also brings back your blade after you opened another one. Key: ⌘Z on a Mac, Ctrl+Z elsewhere.' },
  redo: { name: 'Redo', text: 'Puts back what Undo took away. It works until you change something else. Key: ⇧⌘Z on a Mac, Ctrl+Shift+Z elsewhere.' },
  save: { name: 'Save', text: 'Keeps this blade in My blades, with a name you choose. Save before you try something very different. My blades are kept in this browser only, so back them up in the gallery now and then.' },
  share: { name: 'Share', text: 'Gives you a link, a QR code or a file with your whole design, for a friend or for your own phone. A file someone sent you opens here too.' },
  find: { name: 'Find anything', text: 'Type a few letters to find any page, effect or theme, and press Enter to go there. Handy when you know what you want but not where it is.' },
  'more-menu': { name: 'More', text: 'What you need now and then: settings, the theme, the guides and setting up your saber. On a phone or tablet, sharing and the sound are here too.' },
  speed: { name: 'Speed of the blade', text: 'Plays the blade at half or a quarter of its speed, to see a quick effect well. Your saber always plays it at normal speed.' },
  sound: { name: 'Sound', text: 'Lets you hear the blade with your own sound font. Without a font it asks you to choose one from your computer.' },
  wizard: { name: 'Set up my saber', text: 'Makes a new blade in four steps: your saber, the kind of blade, a color and a mood. A good start when you don’t know where to begin. Undo brings back the blade you have now.' },
  'wizard-step': { text: 'Pick what fits best. Everything can be changed later, and Undo brings back the blade you had.' },
  theme: { name: 'Theme', text: 'Changes the colors of KyberStation itself: the background, the text and the buttons. Your blade stays the same.' },
  shortcuts: { name: 'Keyboard shortcuts', text: 'The list of keys, such as Space to light the blade and C for a clash. Good to know when you try things out a lot.' },
  settings: { name: 'Settings', text: 'How KyberStation looks and behaves: larger text, less motion, less glow, slow motion and more. Nothing here changes your saber.' },
  'exact-preview': { text: 'With this on, the blade on the screen runs the same code your saber gets, so you see what you export. Turned off, you see a simpler drawing with less flicker. Your export is the same either way.' },
  seeing: { name: 'Easier to see and read', text: 'Larger text, stronger contrast, less glow and less motion in the app. Your saber stays the same.' },
  guide: { name: 'Guide', text: 'Opens the guide in a new tab, with steps and pictures. Your blade stays open here.' },
  docs: { name: 'Guides', text: 'The guides, and what every setting does. They open in a new tab, so your blade stays open here.' },
  'all-pages': { name: 'Pages', text: 'Every page of the editor: the design, how it reacts, your saber, and the export.' },
  gallery: { name: 'My blades and gallery', text: 'The blades you saved, and many ready-made ones to start from. Opening one takes the place of the blade you have here, and Undo brings yours back.' },

  // ─── The blade ───
  blade: { name: 'Your blade', text: 'Your design as the saber will play it. Light it and try the effects to see it move. Drag it to swing it. In 3D you can press the blade for a clash, and drag beside it to look around.' },
  stage: { name: 'Your blade', text: 'Drag the blade to swing it. The faster you drag, the harder the swing, so you can see how your blade reacts.' },
  ignite: { name: 'Turn on or off', text: 'Lights the blade, or puts it out. Use it to see how your ignition and retraction look. Key: Space.' },
  'play-all': { name: 'Play all', text: 'Plays everything this blade does, one after another: how it comes on, swings and turns, every hit and lockup, and how it goes out. The words over the blade say what you see. Press again to stop.' },
  pause: { name: 'Pause', text: 'Holds the blade still, sound included, until you press it again. Good when the flicker is too much, or to look closely. You can go on changing the blade. Turn on, or any effect, starts it again.' },
  swing: { name: 'Swing', text: 'Swings the blade once. Good to see blades that change when you move them. Not every blade does.' },
  tilt: { name: 'Tilt', text: 'Points the blade up for a moment. Some blades change with the angle, such as Duality.' },
  twist: { name: 'Twist', text: 'Turns the hilt in your hand for a moment. Some blades change when you do that.' },
  'point-down': { name: 'Point down', text: 'Points the blade straight down for a moment. This blade does something special then.' },
  spell: { text: 'Casts one of the two spells of this blade. On the saber you do it with the special ability buttons of your button layout.' },
  clash: { name: 'Clash', text: 'Something hits your blade. It flashes in the clash color, or shows the clash effect you picked.' },
  blast: { name: 'Blast', text: 'You block a shot. A short flash shows where it hit the blade.' },
  lockup: { name: 'Lockup', text: 'Two blades are pressed together and spark. It lasts for as long as you hold it.' },
  effects: { text: 'Plays this effect on the blade, to see how it looks with your design. It changes nothing.' },
  resize: { text: 'Drag this edge to make the part beside it bigger or smaller. Double-click puts it back.' },
  graphs: { name: 'Graphs', text: 'What the blade is doing right now, drawn as graphs. Press one to see it large below the blade. Handy to check a gradient or a flicker, and not needed for a nice blade.' },
  view: { name: 'View', text: 'What you see up here: the look of the blade, the hilt, a ruler, the single LEDs, and how much work the picture is for your computer. Your design and your saber stay the same.' },
  'all-states': { name: 'All states at once', text: 'Shows nine small blades: off, lighting up, hit, locked and so on. Good to compare the colors. Key: ⌘5 on a Mac, Ctrl+5 elsewhere.' },
  states: { text: 'Your blade in each state, such as off, lighting up and hit. Press one to play it on the blade above.' },
  'show-hilt': { text: 'Shows or hides the hilt in this picture. Without it, the blade gets more room.' },
  'show-ruler': { text: 'Shows or hides a ruler in inches behind the blade, to see how far an effect or a band reaches.' },
  'hide-part': { text: 'Hides this part of the screen to make room for the rest. Your blade stays as it is.' },
  'show-graphs': { text: 'Shows the states of your blade and graphs of its light, to the right of it. Handy to check a gradient or a flicker.' },
  'blade-size': { name: 'Bigger or smaller blade', text: 'Switches between a slim blade, which leaves more room for the page below, and a bigger one. You can also drag the edge below the blade.' },
  fullscreen: { text: 'Shows only the blade, as large as the screen. Escape brings you back.' },
  'pin-effects': { text: 'Every effect. Its name plays it on the blade, and the box in front gives it a button of its own above the blade.' },

  // ─── Simple ───
  'simple-look': { name: 'Pick a look', text: 'Ready-made blades. Pick one that comes close to what you want, then change its color, how it lights up and how it reacts.' },
  'simple-color': { name: 'Color', text: 'The color of your blade, a second color for looks that use one, and how much the light shimmers.' },
  'simple-ignition': { name: 'On and off', text: 'How the blade lights up and goes out, and how fast.' },
  'simple-reacts': { name: 'How it reacts', text: 'What the blade does when you swing it and when it is hit.' },
  'simple-saber': { name: 'Put it on my saber', text: 'The last step: tell us which saber you have, and get your blade onto it. You can also find out what your saber can play.' },
  looks: { text: 'Opens this look on the blade. It takes the place of the one you have, and Undo brings that back.' },
  'my-blades': { name: 'My blades', text: 'The blades you saved. Press one to open it again. They are kept in this browser.' },
  'browse-gallery': { name: 'Browse all blades', text: 'Every ready-made blade, with a search and filters, without leaving this page. Press one to try it, and the list stays open for the next.' },
  'gallery-filters': { text: 'Shows only the blades that fit. You can use several filters at once, and Clear filters takes them all away.' },
  'blade-color': { text: 'The main color of your blade. Pick one of these, or any other with Any color.' },
  'second-color': { text: 'This look uses two colors. This is the other one.' },
  shimmer: { text: 'How much the light flickers. Still is an even light, Lively moves the most.' },
  'turn-on': { text: 'How the light travels when the blade comes on. The blade lights up again when you pick one, so you can see it.' },
  'turn-on-speed': { text: 'How long it takes the blade to light up. Fast feels sharp, slow feels heavy.' },
  'turn-off': { text: 'How the light goes away when the blade is switched off. The blade shows it when you pick one.' },
  'turn-off-speed': { text: 'How long it takes the blade to go out.' },
  'swing-reaction': { text: 'What the whole blade does while you swing it. It is strongest at full speed and goes back when the blade is still.' },
  'swing-color': { text: 'The color the blade turns to at full swing.' },
  'swing-effect': { text: 'Something extra that plays over the blade during a swing.' },
  'swing-effect-color': { text: 'The color of the extra swing effect.' },
  'clash-effect': { text: 'What you see when something hits the blade. The blade plays it when you pick one.' },
  'clash-color': { text: 'The color of the flash when something hits the blade. A color far from the blade’s own shows best. White works with most.' },
  'which-blade': { text: 'The blade in your saber: how long it is, how many LEDs it has and how thick it is. Open this when yours is different. The battery is here too, for the running time.' },
  'which-saber': { text: 'Pick the saber you have. Each kind gets a blade in another way, and this decides what we suggest.' },
  'phase-to-edit': { text: 'This design has several looks. Pick the one you want to change. The other settings on this page then belong to it.' },

  'blade-to-edit': { text: 'Your saber has several blades. Pick the one you want to change. The other settings on this page then belong to it.' },
  'blade-look': { name: 'Look of this blade', text: 'Where this blade gets its look: from the main blade, from one of your blades, from the gallery, or from another blade of this saber.' },
  'blade-same': { name: 'Same as the main blade', text: 'This blade gives up its own look and follows the main blade again. Undo brings its look back.' },
  'blade-own': { name: 'Own look, from the main blade', text: 'Gives this blade a copy of the main blade’s look. From then on, changes to the main blade leave it alone.' },
  'blade-pick': { name: 'Pick another look', text: 'Gives this blade the look of one of your own blades or one from the gallery. The other blades stay as they are.' },
  'blade-swap': { text: 'The two blades trade looks. When each of them lights up stays the same.' },
  'blade-both': { name: 'Use it on both side blades', text: 'The other side blade gets the same look and lights up at the same time.' },
  'blade-edit': { name: 'Edit', text: 'Goes to the Blade Style page to change this blade. The bar on top of the page says which blade you are editing.' },

  // ─── Sharing and saving ───
  'share-link': { name: 'Copy link', text: 'Puts a link in your clipboard, to paste into a message. Whoever opens it gets a copy of your blade. The link doesn’t follow later changes.' },
  'share-send': { name: 'Send link', text: 'Sends the link through an app on this device, such as your messages or mail.' },
  'share-qr': { name: 'QR code', text: 'Shows a code to scan with a phone. The quickest way to get this blade onto your own phone.' },
  'share-file': { name: 'Save as file', text: 'Saves the design as a small file. Use it as a backup, or when a design is too big for a link.' },
  'open-file': { name: 'Open a file', text: 'Opens a blade file someone sent you, or one you saved. Undo brings back the blade you have open now. A file with several blades adds them to My blades.' },
  'save-name': { name: 'Name', text: 'What this blade is called in My blades. A name you already use asks first before it replaces that blade.' },
  'save-notes': { name: 'Notes', text: 'Anything you want to remember about this blade. Only you see it.' },
  'save-tags': { name: 'Tags', text: 'Words to find this blade by later, such as dueling or red.' },

  // ─── Themes and settings ───
  'theme-pick': { text: 'Gives KyberStation these colors right away. Try a few, and pick Deep Space to go back to the usual one.' },
  'theme-filter': { text: 'Shows only the themes of this kind.' },
  'settings-parts': { text: 'Goes to this part of the settings.' },
  contrast: { name: 'High contrast', text: 'White text on black, with stronger lines around things. For when the text is hard to read.' },
  colorblind: { name: 'Colors you can tell apart', text: 'Changes the colors the app uses for good, careful and wrong, so you can tell them apart. Your blade stays the same.' },
  motion: { name: 'Less motion', text: 'Stops the moving decoration in the app. The blade itself still moves.' },
  glow: { name: 'Less glow', text: 'Draws less than half the glow around the blade, for eyes that are sensitive to light. Your saber stays the same.' },
  'font-size': { name: 'Text size', text: 'Makes all the text in the editor larger or smaller.' },
  'reset-seeing': { name: 'Back to normal', text: 'Sets all of these back to how they were at the start.' },
  aurebesh: { name: 'Aurebesh', text: 'Shows the words of the app in the alphabet of Star Wars. For fun, and hard to read.' },
  density: { name: 'Height of the rows', text: 'The height of the rows on the Layers and Reactions pages. Compact shows more, Roomy is easier to hit with a finger.' },

  // ─── Advanced: the pages ───
  'page-group': { text: 'A group of pages. Press it to fold it away or open it again.' },
  quick: { name: 'Quick', text: 'The controls people use most, on one page: color, ignition, retraction and the main sliders.' },
  'quick-color': { text: 'The color of the blade, and of the flash when it is hit, locked or blocks a shot. Pick one here, or go to the Color page for all the rest.' },
  'quick-ignition': { name: 'Ignition', text: 'How the blade lights up, and how long that takes. The blade plays it when you pick one.' },
  'quick-retraction': { name: 'Retraction', text: 'How the blade goes out, and how long that takes. The blade plays it when you pick one.' },
  surprise: { name: 'Surprise Me', text: 'Makes a random blade that fits your saber. Press it a few times for ideas. Undo brings back the blade you had.' },
  'reset-sliders': { text: 'Puts the sliders you moved back to where they start. Undo brings your values back.' },
  'back-to-list': { text: 'Goes back to the list. What you set stays.' },
  'list-settings': { text: 'Opens the settings without choosing anything new.' },
  'next-in-list': { name: 'Next', text: 'Goes to the next one in the list, or the one before, so you can try them one after the other.' },
  filter: { text: 'Type a few letters to make the list shorter.' },
  randomizer: { text: 'Makes random designs from the colors and styles of a theme you pick. You can keep the parts you like as they are.' },
  'random-theme': { text: 'Random designs take their colors and styles from this theme.' },
  'random-keep': { text: 'A random design leaves these parts as they are. Handy when you found the color but not yet the rest.' },
  'random-small': { text: 'Changes two to four things a little, such as a color or a time. Press it again and again until you like it.' },
  'random-six': { text: 'Makes six random designs to pick from. Your own stays until you take one.' },
  'color-channel': { text: 'Which color you are changing: the blade’s own, or the one of an effect such as a clash.' },
  'color-preset': { text: 'Gives this color to the part you picked above, such as the blade or the clash.' },
  'color-picker': { text: 'Opens a color picker, for any color you like. An LED can’t show gray or brown: it gets dimmer instead.' },
  'color-match': { text: 'A color that goes with the one you have. Press it to use it.' },
  'color-stand-out': { text: 'Gives the effect the color shown here, picked to stand out against your blade.' },
  'use-gradient': { text: 'Changes the blade style to Gradient, so you can set several colors from hilt to tip. Undo brings your style back.' },
  'play-ignition': { text: 'Lights the blade again, to see and time how it comes on.' },
  'play-retraction': { text: 'Puts the blade out, to see and time how it goes.' },
  'ignition-list': { name: 'Ignition', text: 'Every way the blade can light up. Pick one and press Play ignition to see it again.' },
  'retraction-list': { name: 'Retraction', text: 'Every way the blade can go out. Pick one and press Play retraction to see it again.' },
  'effects-compare': { name: 'Side by side', text: 'Shows several effects at once as strips, so you can check that they look different from each other.' },
  'effect-play': { text: 'Plays this effect on the blade above.' },
  'effect-look': { name: 'Look', text: 'The shape of the effect, such as a flash, a ripple or sparks. Each look has its own sliders below.' },
  'effect-color': { name: 'Color', text: 'The color of this effect. It shows best when it is far from the color of the blade.' },
  'try-it': { name: 'Try it', text: 'Plays this once on the blade above, so you can see what it does.' },

  // Light painting: words and pictures in the air
  'air-swing': { name: 'Swing it', text: 'Swings the blade once, slowly, so you can see how the photo comes together. The real swing takes about half a second.' },
  'air-show': { text: 'Whether the blade writes a text or draws a picture.' },
  'air-text': { name: 'Text', text: 'What your photo will say, in up to 24 letters. Short words are the easiest to read.' },
  'air-letters': { text: 'The shape of the letters. Bold ones read best from far away. Aurebesh is the alphabet of Star Wars.' },
  'air-picture': { name: 'Choose a picture', text: 'Opens a picture from your computer or phone. It stays on your device.' },
  'air-shape': { text: 'Puts this drawing in the air, to try it out or to keep.' },
  'air-colors': { text: 'More colors look more like your picture and take more room on the saber. Only its shape takes the least, and then you pick what lights it up.' },
  'air-starts': { text: 'With the blast button you can get into place first: the blade stays dark until you press it, the next swing paints, and then it is dark again. Or every swing paints.' },
  'air-photo': { name: 'How to take the photo', text: 'What you need, the settings to start with, and which way to swing.' },

  // Layers, reactions, phases and live sliders
  'example-play': { text: 'Plays this example on the small blade, with the colors of your own. Your design stays as it is until you add it.' },
  'example-add': { text: 'Puts this example on your blade and opens its settings, so you can change every part of it. Undo takes it off again.' },
  'examples-more': { name: 'More examples', text: 'Shows the ready-made ones again, to put another on your blade.' },
  'examples-back': { name: 'See the examples', text: 'Goes back to the ready-made live sliders, each with a small blade that shows what it does.' },
  'layer-add-color': { name: 'Add a color', text: 'Puts a color over a part of the blade, for a white tip or a bright band. It lies on top of your style.' },
  'layer-add-style': { name: 'Add a style', text: 'Puts a second style over the blade or a part of it, such as flames over a steady light. Each one takes memory on the saber.' },
  'layer-add-air': { name: 'Add light painting', text: 'Writes a word or a picture in the air over your style: press the blast button, and the next swing paints it. The rest of the time only your style shows.' },
  'item-row': { text: 'Press it to open its settings, and again to close them.' },
  'item-on': { text: 'Turns it off without throwing it away, so you can see the blade without it. What is off doesn’t go to your saber.' },
  'move-up': { name: 'Move up', text: 'Moves it one place up in the list. The order matters when two of them light the same part of the blade.' },
  'move-down': { name: 'Move down', text: 'Moves it one place down in the list. The order matters when two of them light the same part of the blade.' },
  duplicate: { name: 'Duplicate', text: 'Makes a copy, to try something else without losing this one.' },
  remove: { name: 'Remove', text: 'Takes it out. Undo brings it back.' },
  'pick-style': { name: 'Style', text: 'The blade style it uses. Styles that move, such as fire, cost the saber more work.' },
  'pick-color': { name: 'Color', text: 'Its color. Press it to pick another.' },
  'reaction-add': { name: 'Add a reaction', text: 'Makes a new rule: when something happens, the blade does something. For example: when it hits hard, throw sparks.' },
  'fades-over': { name: 'Fades over', text: 'How long it takes to fade away, in milliseconds. 1000 is one second.' },
  every: { name: 'Every', text: 'How often it happens. A higher number means less often.' },
  for: { name: 'For', text: 'How long it has to last before the blade reacts.' },
  'phase-add': { name: 'Add a phase', text: 'Adds another look to this design. Your saber goes from one to the next when you say so, for example after a number of clashes. More phases take more memory.' },
  'phase-edit': { name: 'Edit', text: 'Shows this phase on the blade, and makes the other pages change this one.' },
  'route-new': { name: 'New live slider', text: 'Lets the saber move a slider while the blade is on. For example: the faster you swing, the more it shimmers.' },
  'route-source': { text: 'What moves the slider, such as your swing or the angle of the blade. Pick it, then the slider it moves.' },
  'route-remove': { name: 'Remove this live slider', text: 'Takes it out. The slider stays at its own value again.' },
  'route-row': { text: 'What the saber feels, and the slider that follows it. Press it to change it.' },
  'code-color': { text: 'A color in your code. Pick another, and the code changes with it.' },

  // The saber
  'saber-add': { name: 'Add your saber', text: 'Tell KyberStation which board and blade you have. Exports then get the right settings, and you can collect the blades you want on it.' },
  'power-count': { text: 'Shows the numbers behind the power estimate, and what it takes for granted.' },
  'saber-remove': { name: 'Remove this saber', text: 'Takes this saber and its presets out of the app. Nothing changes on the real one. Undo is there for a few seconds. To keep a copy, press Save as file first.' },
  'saber-switch': { text: 'One of your sabers. Press it to work on that one: its board, its blade and its list of presets.' },
  'saber-pick': { name: 'Pick your saber', text: 'Choose the saber you have from the list, so the export fits it.' },
  'saber-list': { name: 'Presets for your saber', text: 'The blades that go on your saber, in the order it plays them. Take one off, move it, rename it, or open it. Tick several to remove them together. Undo brings back what you took off.' },
  'spoken-names': { name: 'Spoken names', text: 'When you switch presets, a Proffie saber plays a sound. Record the name of a preset, or choose a sound file, and it says that name instead. Quiet parts at both ends are cut off. The recordings go to your saber when you put the list on it from here, or with the SD card files. config.h alone doesn’t hold them.' },
  'add-to-saber': { name: 'Add to saber', text: 'Puts the open design on the list for your saber, or takes it off again. When you changed it since, the button puts the new one in its place.' },
  'on-saber': { name: 'On my saber', text: 'Puts this blade on the list for your saber without opening it. Press it again to take it off.' },
  'list-file': { name: 'A list from a file', text: 'Adds the presets of a list you saved here before.' },
  'saber-file': { name: 'A saber from a file', text: 'Adds a saber from a file you saved here before.' },
  'blade-length': { text: 'The length of your blade from the hilt to the tip. It sets the number of LEDs, for the preview and the export, so pick the one closest to yours.' },
  'show-tube': { text: 'Draws the plastic tube when the blade is off, as you see it on a real saber. It is a picture only.' },
  'flat-outline': { name: 'Outline', text: 'The shape of your flat blade, seen from the side. It is a picture only.' },
  'flat-cover': { name: 'Cover', text: 'What keeps the light in on the sides of your flat blade. Pick the one that looks like yours. It is a picture only: the same LEDs are lit, and your files stay the same.' },
  'cover-amount': { text: 'How big the cover on your flat blade is. It is a picture only.' },
  'cover-color': { name: 'Color of the cover', text: 'The color of the film, paint or plate on your flat blade. It is a picture only.' },
  'other-blades': { text: 'What the other blades of your saber do in this design, such as a color of their own. It is exported with the design.' },
  'crystal-look': { text: 'What the light in the crystal chamber does in this design. It is exported with the design.' },
  'crystal-always': { text: 'Keeps the crystal lit while the blade is off. That uses your battery, so the crystal goes dark by itself after some minutes.' },
  wires: { text: 'Which data wire and power pads of the board this light is on. Leave them alone unless your saber is wired another way: on the wrong ones it stays dark.' },
  board: { name: 'Board', text: 'The electronics in your saber. It decides which files you get, and what your saber can play. The shop you bought it from can tell you which one it is.' },
  'button-layout': { name: 'Button layout', text: 'Which rules the buttons and gestures of your saber follow. The usual one for your saber is chosen already. Another one changes the table above for every preset.' },
  'saber-words': { text: 'Says what lockup, drag, Battle Mode and the other words on this page mean.' },
  'gesture-group': { text: 'Shows what you can turn on here, and what is on. Press it again to close it.' },
  'number-of-buttons': { text: 'How many buttons your saber has. The list below shows what to press.' },
  'hilt-change': { name: 'Change this hilt', text: 'Makes a copy of this hilt that is yours, to swap its parts and colors. The first one stays as it is.' },
  'hilt-surprise': { name: 'Surprise me', text: 'Puts together a hilt from random parts. Press it again for another.' },
  'hilt-3d': { name: '3D', text: 'Shows the hilt in 3D, so you can turn it and look at it from every side. Press it again for the flat picture.' },
  'hilt-turn': { text: 'The hilt in 3D. Drag sideways to turn it round, and up or down to roll it. The arrow keys do the same, and Home puts it back.' },
  'hilt-kinds': { text: 'Shows all hilts, or only one kind of them.' },
  'hilt-pick': { text: 'Puts this hilt on the saber in the preview. It is a picture only, and nothing on your real saber changes.' },

  // Sound and export
  'audio-sounds': { name: 'Sounds', text: 'The sound font you opened, with all its sounds grouped by what they are for. Press one to hear it, or give an effect another sound.' },
  'audio-swing': { name: 'Swing and hum', text: 'How loud the hum is and how the swings sound. These settings go to your saber.' },
  'audio-effects': { name: 'Effects (preview)', text: 'Changes the sound you hear here, such as an echo. It doesn’t go to your saber.' },
  'audio-sets': { name: 'Effect sets (preview)', text: 'Ready-made sets of sound effects for the sound you hear here. They don’t go to your saber.' },
  'audio-sequencer': { name: 'Sequencer (preview)', text: 'Plays a fight on the preview: place clashes, blasts and lockups in time. It doesn’t go to your saber.' },
  'font-folder': { name: 'Choose a font folder', text: 'Opens a sound font from your computer, such as a folder of your SD card. You then hear its own sounds with your blade. Nothing is uploaded.' },
  'export-other': { name: 'Other ways', text: 'More ways to get your design out: SD card files, the code to read or paste, and what it costs in memory. The one above is what we suggest for your saber.' },
  'export-by-hand': { name: 'Build it yourself instead', text: 'The steps for who builds ProffieOS on their own computer, with the settings file from here.' },
  'install-connect': { name: 'Connect my saber', text: 'Your browser shows the sabers on your USB ports. Pick yours, and it tells us which sounds are on its card. Nothing on it is changed yet.' },
  'install-switch': { name: 'Use the saber that is connected', text: 'You have put software on this saber before, so it can say which one it is. This opens its list and its settings instead of those of the other saber.' },
  'install-dark': { name: 'Not in the list', text: 'A saber without working software, or one that waits for an update, stays dark and doesn’t show in the first list. You can still put new software on it from here.' },
  'install-sounds': { name: 'Sounds', text: 'Shows the sound folder of each preset, to change it. We ask your saber which ones are on its card.' },
  'install-sound': { text: 'The sound folder this preset plays. These are the ones on your saber’s card.' },
  'install-card': { name: 'Open its card on this computer', text: 'Your saber keeps its card to itself, so you never have to eject it for new software. This lends the card to your computer, to copy sound fonts to it. The saber takes it back when you eject it.' },
  'install-no-drive': { name: 'No drive shows up', text: 'Gives the card back to your saber and returns to your presets. If you see the drive after all, eject it instead, or a file you were copying could get damaged.' },
  'install-names': { name: 'Send the names again', text: 'Sends the recordings that say the names of your presets to the saber’s card, over the cable. What is there already is left out.' },
  'install-tap': { name: 'Tap force', text: 'How hard a hit has to be before your saber flashes and plays a clash. Choose Firm if swinging it sets off clashes.' },
  'install-go': { name: 'Put it on my saber', text: 'Builds the software with your presets, copies what is on the saber now, and puts the new one on it over the cable. In the end your saber is asked whether it runs it.' },
  'install-choose': { name: 'Choose STM32 BOOTLOADER', text: 'Opens a window of your browser. In update mode your saber goes by the name of its chip. You pick it once, and your browser remembers it.' },
  'install-find': { name: 'Find my saber', text: 'Opens the list of sabers on your USB ports, to ask yours whether the new software runs.' },
  'install-go-on': { name: 'Go on without ejecting', text: 'For when you see no drive to eject. If there is one, your computer will complain that it went away, and something it was still writing to the card could be lost.' },
  'install-stop': { name: 'Stop', text: 'Stops waiting. While we wait here, nothing is being written to your saber.' },
  'install-again': { name: 'Change something', text: 'Goes back to the sounds and settings, to put another version on your saber.' },
  'install-more': { name: 'More', text: 'The way back to the software your saber had, and the settings file this one is built from.' },
  'install-back': { name: 'Put the old software back', text: 'Puts back the copy that was made before the first time. Your saber is then as it was, with its old presets.' },
  'install-settings': { name: 'Download config.h', text: 'The settings your saber’s software is built from, for your own records or to build it yourself.' },
  'install-lines': { name: 'What the builder said', text: 'The messages from building the software. They help when you wrote code of your own, or when you report a problem.' },
  'crystal-picture': { text: 'Saves a picture of the crystal in the color of your blade.' },
  'share-as-link': { text: 'A link, a code to scan or a file. Whoever gets it can open and change the whole design.' },
  'share-as-picture': { text: 'Your blade with its name and settings as a picture or a moving GIF, to post or send. The code on it opens the design.' },
  'share-picture-moves': { text: 'A picture stands still. A GIF shows the blade lit, turning on and off, or playing an effect.' },
  'share-picture-shape': { text: 'Wide suits most posts, square suits a feed, and tall fills a phone.' },
  'share-picture-background': { text: 'The colors around your blade. The blade keeps its own.' },
  'share-picture-save': { text: 'Saves exactly what you see above to your downloads.' },
  'share-picture-send': { text: 'Hands the picture to another app on this device, such as your messages.' },
  'crystal-code': { text: 'Copies the code of your design. It is the part of a share link that holds the blade.' },
} satisfies Record<string, HelpTopic>;

export type HelpTopicId = keyof typeof HELP_TOPICS;

/** Controls that are called the same and do the same wherever they are. */
const BY_NAME: Record<string, HelpTopicId> = {
  undo: 'undo',
  redo: 'redo',
  'try it': 'try-it',
  'move up': 'move-up',
  'move down': 'move-down',
  duplicate: 'duplicate',
  remove: 'remove',
  style: 'pick-style',
  color: 'pick-color',
  every: 'every',
  for: 'for',
  'fades over': 'fades-over',
  'pick your saber': 'saber-pick',
  'choose a font folder': 'font-folder',
};

/** `page:<id>` is a page of the Advanced editor; its words are in lib/sectionHelp.ts. */
export function helpTopic(id: string): HelpTopic | undefined {
  if (id.startsWith('page:')) {
    const page = SECTION_HELP[id.slice(5) as SectionId];
    return page && { name: page.label, text: `${page.about}${page.tried ? ` ${TRIED[page.tried].long}` : ''}` };
  }
  return Object.hasOwn(HELP_TOPICS, id) ? HELP_TOPICS[id as HelpTopicId] : undefined;
}

/** "Move up: Tip" is one of these too. */
export function topicByName(name: string): HelpTopic | undefined {
  const key = name.toLowerCase().split(':')[0]!.trim();
  return Object.hasOwn(BY_NAME, key) ? HELP_TOPICS[BY_NAME[key]!] : undefined;
}

export const TOPIC_IDS = Object.keys(HELP_TOPICS) as HelpTopicId[];
export const topicIdsByName = () => Object.values(BY_NAME);
