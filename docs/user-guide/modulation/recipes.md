# Ready-made routes

In **Advanced**, open **Reactivity → Routing** and press one under **Ready-made routes** to add its routes, then change them as you like. The saber works them out itself, but nobody has tried them on a real one yet.

| Name | Routes | What it does |
|---|---|---|
| **Reactive Shimmer** | Swing → Shimmer, add 60% | The faster you swing, the more the blade shimmers |
| **Raise to Glow** | Angle → Emitter Flare, add 50% | Raise the blade and the glow at the hilt grows |
| **Clash-Flash White** | Clash → red, green and blue, add 100% | Each clash makes the whole blade paler for half a second. The harder the hit, the closer to white |
| **Sound-Reactive Music Saber** | Sound → blue, add 80% | The louder the saber gets, the more blue goes into the color |
| **Sound-Driven Hue** | Sound → Hue Shift Speed, add 80% | The louder the saber gets, the faster the color changes |
| **Twist-Drives-Hue** | Twist → Hue Shift Speed, add 100% | Turn the hilt to run through the colors |
| **Twist-Driven Saturation** | Twist → Saturation Pulse, add 100% | Turn the hilt and the color washes out and comes back |
| **Idle Hue Drift** | Time → Hue Shift Speed, add 30% | The color drifts slowly by itself |
| **Breathing Blade** | `sin(time * 0.001) * 0.35 + 0.65` → red, green and blue, multiply | The blade slowly dims and brightens |
| **Heartbeat Pulse** | `abs(sin(time * 0.003)) * 0.6 + 0.4` → red, green and blue, multiply | The blade beats about once a second |
| **Battery Saver** | `clamp(battery + 0.3, 0, 1)` → red, green and blue, multiply | The blade dims as the battery runs down |

You can load more than one. See [Combine](./combinators.md) for what happens when two routes share a slider.
