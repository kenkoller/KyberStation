# Runtime verbs on the gray saber, 2026-12-23

89sabers V3.9-BT running KyberStation firmware (ProffieOS 7.12, installed
Dec 23 2026 11:18:59). The verbs were written to the card as `presets.ini` and
`presets.tmp` with that install time on the first line, and the saber loaded
all 11. Every design was blue (0,140,255) with magenta clash, green blast and
amber lockup, 1 s ignition and 2 s retraction. The factory firmware was not
tried this time; it runs the same ProffieOS style code.

Ken stepped through all 11 by hand and reported every one as the app
describes it. No per-step notes were taken.

| # | Verb (design) | What the app says | Seen |
|---|---|---|---|
| 1 | `standard` | Plain blue, magenta clash | as described |
| 2 | `advanced` (stable) | Solid blue, no flicker, all three effect colors, timing | as described |
| 3 | `advanced` (gradient) | Blue hilt to red tip, static | as described |
| 4 | `unstable` | Blue crackle, white clash and blast, yellow and blue lockup | as described |
| 5 | `fire` (fire) | Blue flames, yellow core, dimmer toward the tip, no timed ignition | as described |
| 6 | `fire` (ember) | Dim red-orange flames, base color unused | as described |
| 7 | `cycle` (pulse) | Brightens with the sound, spin-up ignition, white clash | as described |
| 8 | `cycle` (aurora) | Nearly solid blue with a slight shimmer | as described |
| 9 | `rainbow` | Fast rainbow, white clash, no blast color | as described |
| 10 | `strobe` (sithFlicker) | Hard 5 Hz blink, rainbow clash, white blast | as described |
| 11 | `strobe` (tempoLock) | 120 BPM blink, rainbow clash | as described |

`builtin` was not part of this; it points at the firmware's own presets.

Found on the way: over serial, `set_style1` is refused with "SD card is busy"
while the card is mounted on the Mac, and the style line reads `STYLE1=`.
