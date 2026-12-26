# Combine

**Combine** decides how a live slider meets the value you set. **Amount** says how much of the slider's range it may use.

Say Shimmer is at 30%, a live slider follows your swing with an amount of 50%, and you swing at 60%. It is worth 60% × 50% = 30%.

| Combine | Result | Use it when |
|---|---|---|
| **Add** | 30% + 30% = 60% | The slider is where the blade rests, and the source adds to it |
| **Multiply** | 30% × 30% = 9% | The source dims or fades what the slider does. A slider at 0 stays at 0 |
| **Replace** | 30% | The source is all that counts |
| **Lower of the two** | the lower of the two | The source sets a ceiling |
| **Higher of the two** | the higher of the two | The source sets a floor, such as a flash on a clash |

Several signals on one slider are worked out from top to bottom. **Replace** drops everything above it.

Not sure? Start with **Add** at 50%.
