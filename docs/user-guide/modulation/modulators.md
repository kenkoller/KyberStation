# Sources

A source is a live signal that moves a slider while the blade is lit. The saber works all of these out itself (not tried on a real one yet). The list in the app comes from [`packages/codegen/src/routes.ts`](../../../packages/codegen/src/routes.ts).

| Source | What it follows |
|---|---|
| **Swing** | How fast you swing |
| **Angle** | Straight down is 0, level is half, straight up is full |
| **Twist** | How far you turn the hilt, either way |
| **Sound** | How loud the saber's own sound is. It flickers a little all the time |
| **Battery** | How full the battery is |
| **Time** | A slow wave, up and down in 10 seconds |
| **Clash** | Each clash, fading in half a second. Harder hits count more |
| **Lockup** | Full while any lockup is held |
| **Ignition**, **Retraction** | While the blade lights up or goes out |
| **Blaster block**, **2 blocks in a row** | What a click sets off with the Fett263 prop |
| **Lightning block** | Full while you hold it |
| **Twist flick**, **Stab**, **Swing start**, **Clash hit**, **Shake** | A short pulse when you do it |

A blade style on the saber sees effects, not buttons. That is why there is no "button" source: use the effect the button sets off.

Preon is not in the list. The blade is dark then, so nothing would show.
