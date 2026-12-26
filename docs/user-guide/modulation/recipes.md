# Ready-made live sliders

In **Advanced**, open **Reactivity → Live sliders** and press **Add** on one of the cards, then change it as you like. The saber works them out itself, but nobody has tried them on a real one yet.

| Name | What moves what | What it does |
|---|---|---|
| **Shimmers when you swing** | Swing → Shimmer, add 60% | The faster you swing, the more the blade shimmers |
| **Raise to glow** | Angle → Emitter Flare, add 50% | Raise the blade and the glow at the hilt grows |
| **Paler when hit** | Clash → red, green and blue, add 100% | Each clash makes the whole blade paler for half a second. The harder the hit, the closer to white |
| **Bluer when loud** | Sound → blue, add 80% | The louder the saber gets, the more blue goes into the color |
| **Louder, faster colors** | Sound → Hue Shift Speed, add 80% | The louder the saber gets, the faster the color changes |
| **Turn to change color** | Twist → Hue Shift Speed, add 100% | Turn the hilt to run through the colors |
| **Turn to wash out** | Twist → Saturation Pulse, add 100% | Turn the hilt and the color washes out and comes back |
| **Wandering color** | Time → Hue Shift Speed, add 30% | The color drifts slowly by itself |
| **Breathing** | `sin(time * 0.001) * 0.35 + 0.65` → red, green and blue, multiply | The blade slowly dims and brightens |
| **Heartbeat** | `abs(sin(time * 0.003)) * 0.6 + 0.4` → red, green and blue, multiply | The blade beats about once a second |
| **Battery saver** | `clamp(battery + 0.3, 0, 1)` → red, green and blue, multiply | The blade dims as the battery runs down |

You can load more than one. See [Combine](./combinators.md) for what happens when two share a slider.
