# Formulas

Press **fx** next to a slider to drive it with a formula instead of a single source. The result should go from 0 to 1. The editor says right away whether the saber can run it.

## What you can use

- **Sources:** `swing`, `angle`, `twist`, `sound`, `battery`, `time`, `clash`, `lockup`, `ignition`, `retraction`. `angle` goes from -1 (down) to 1 (up). `time` counts milliseconds and only works inside `sin` or `cos`.
- **Math:** `+`, `-`, `*`, `/` by a plain number, and brackets.
- **Functions:** `min(a, b)`, `max(a, b)`, `clamp(x, low, high)`, `lerp(a, b, t)`, `abs(x)`, `sin(x)`, `cos(x)`.

## What the saber can't do

- Use `time` without `sin` or `cos`.
- Round something that moves (`floor`, `ceil`, `round`), or divide by it.
- Compare a wave over time with another moving value.

## Examples

| Formula | What it does |
|---|---|
| `sin(time * 0.001) * 0.5 + 0.5` | A slow wave, about six seconds long |
| `abs(sin(time * 0.002))` | A beat every second and a half |
| `1 - battery` | Rises as the battery runs down |
| `clamp(swing * 2, 0, 1)` | Half a swing is already full |
| `max(sound, swing)` | Whichever is stronger |
| `lerp(0.2, 1, clash)` | From 20% to 100% on a clash |

For a wave, one round takes 6283 divided by the number after `time *`, in milliseconds. So `0.001` is about 6 seconds.
