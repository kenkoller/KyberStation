# Patterns from film

Starting points for live sliders that move the way a blade does on screen. They are our reading of the films, so tune them to taste.

| Blade | Start from | What moves what |
|---|---|---|
| **Kylo Ren**, barely held together | Unstable | Swing → Shimmer, add 50%. Clash → Noise Intensity, add 60% |
| **Darth Maul**, calm until he fights | Stable, deep red | Swing → Shimmer, add 70%. Clash → Shimmer, higher of the two, 100% |
| **Anakin on Mustafar**, heat under the blue | Stable, blue | `sin(time * 0.0005) * 0.5 + 0.5` → red, add 25%. Swing → Shimmer, add 50% |
| **Qui-Gon Jinn**, almost still | Stable, green | `sin(time * 0.0005) * 0.1 + 0.9` → red, green and blue, multiply 100% |
| **Ahsoka**, clean and sharp | Stable, white, short ignition | Clash → Shimmer, higher of the two, 100% |

One or two live sliders are usually enough. Ask what one thing this blade does that others don't, and start with that.
