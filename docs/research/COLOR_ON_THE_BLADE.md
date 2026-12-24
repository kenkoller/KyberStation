# How a blade shows its colors, and how the preview copies it

Written 2026-12-24, after the question whether our preview spreads and colors light the way a real blade does. It did not, in two ways. The code is `apps/web/lib/ledColor.ts` and `apps/web/lib/blade/light.ts`.

## 1. LED numbers are light, screen numbers are not

A NeoPixel gives half the light for half the number. A screen shows half the light at about 188 of 255. ProffieOS sends a style's numbers to the LEDs as they are (`blades/ws2811_blade.h` only adds dithering), so:

| On the LEDs | Looks on a screen like | With the numbers taken as a web color (until 0.24) |
|---|---|---|
| `Rgb<0,60,255>` | 0,133,255 | a deep blue, much darker than the blade |
| `Rgb<255,10,0>` | 255,56,0 | nearly pure red, where the blade is orange-red |
| `Rgb<160,32,240>` | 208,99,248 | a deep violet, where the blade is a light one |

What this rests on:
- ProffieOS `common/color.h` says its colors are in linear space, and its named colors are web colors converted that way: `OrangeRed` is 255,14,0 there and 255,69,0 on the web, `DarkOrange` 255,68,0 and 255,140,0.
- Its author, on the Crucible: ProffieOS uses linear colors, not sRGB, and a web color is converted with 255 x (c / 255)^2.2. https://crucible.hubbe.net/t/predefined-colors-in-colors-h/3386
- A user there found colors washed out on the blade, for this reason. https://crucible.hubbe.net/t/canon-blade-styles-colors-request-info/5315
- The author's own Style Editor ends its shader with the same conversion. https://github.com/profezzorn/ProffieOS-StyleEditor

So: everything that shows a design's color converts it (`toCss`, `toHex`, `onScreen`), and everything picked on screen is converted back (`forLeds`, `fromHex`). Red, green and blue sliders and `Rgb<...>` keep the LED's numbers. Stored designs and exported code did not change.

What it means for designs whose colors were chosen by looking at the old preview: they now look paler on screen, as they always did on the saber.

## 2. How far the plastic carries one LED's light

- A usual strip has 144 LEDs a meter, one every 6.94 mm.
- In a 7/8" blade the plastic that spreads the light is about 7.5 mm from the LED. An LED shines like a flat, matte surface, so on that plastic the light x along the blade falls as 1 / (1 + (x / 7.5 mm)^2)^2. That is a round middle with long, faint tails; we used a Gaussian, which has none.
- `reach` is that distance in LEDs. 1.2 is the usual tube: brightness differs by about 2 % between an LED and a gap, so no dots. 0.4 is a clear tube (a row of dots), 0.65 light diffusion, 1.7 foam and film.
- Builders say the same in words: bare foam still shows the LEDs ("corn cob"), a film around it hides them. https://crucible.hubbe.net/t/blade-building-tips-ideas-and-questions/311 A strip with 240 LEDs a meter shows little of it. https://crucible.hubbe.net/t/review-of-240led-m-rgb-cob-ws2812b-strips/4797

## 3. What stays a guess

The four reach values are worked out from sizes, not measured on a blade. So are how white the middle gets and how wide the glow is; those depend on the camera or the eye, which is why there are two looks. To check: put the saber beside the screen in a dim room with the same design on both, and compare a mixed color (orange, violet) and the edge between a lit and a dark part.
