import type { Preset } from '../types.js';

/** `importedSource` of a design whose code came with the app. */
export const PRESET_CODE = 'KyberStation';

/**
 * Blades written directly in ProffieOS code, for ideas the controls can't
 * express. The code is exactly what the 34-design deck of 2026-12-23 put on an
 * 89sabers V3.9-BT; all of them lit and took a hit there. How they look on the
 * blade has not been judged yet.
 *
 * The preview, every export and Live code use the code. The colors and timing
 * beside it are for the gallery, and for a design turned back into controls.
 */
const coded = (
  id: string,
  name: string,
  description: string,
  baseColor: Preset['config']['baseColor'],
  timing: Pick<Preset['config'], 'ignition' | 'retraction' | 'ignitionMs' | 'retractionMs'>,
  code: string,
): Preset => ({
  id: `coded-${id}`,
  name,
  character: 'Original',
  era: 'expanded-universe',
  affiliation: 'other',
  tier: 'detailed',
  continuity: 'creative',
  screenAccurate: false,
  author: 'KyberStation',
  description,
  config: {
    name,
    baseColor,
    clashColor: { r: 255, g: 255, b: 255 },
    lockupColor: { r: 255, g: 200, b: 80 },
    blastColor: { r: 255, g: 255, b: 255 },
    style: 'stable',
    shimmer: 0,
    ledCount: 144,
    ...timing,
    importedRawCode: code.trim(),
    importedSource: PRESET_CODE,
  },
});

export const CODED_PRESETS: Preset[] = [
  coded('star-collapse', 'Star Collapse', 'A burning star. Use the Force and it collapses into the middle, goes dark and explodes.',
    { r: 255, g: 150, b: 20 }, { ignition: 'center', retraction: 'center', ignitionMs: 500, retractionMs: 700 }, `
StylePtr<
  Layers<
    Layers<
      BrownNoiseFlicker<Rgb<255, 140, 0>, Rgb<255, 225, 110>, 80>,
      TransitionEffectL<
        TrConcat<
          TrCenterWipeIn<900>,
          Black,
          TrDelay<350>,
          Black,
          TrCenterWipe<120>,
          White,
          TrDelay<150>,
          White,
          TrFade<600>,
          Rgb<140, 0, 255>,
          TrFade<2500>
        >,
        EFFECT_FORCE
      >
    >,
    BlastL<Rgb<255, 255, 255>>,
    SimpleClashL<Rgb<255, 255, 255>, 40>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<TrCenterWipe<500>, TrCenterWipeIn<700>>
  >
>()
`),
  coded('lava-blobs', 'Lava Blobs', 'Three glowing blobs drift up and down and merge when they meet. Just watch.',
    { r: 255, g: 40, b: 0 }, { ignition: 'standard', retraction: 'fadeout', ignitionMs: 1200, retractionMs: 1200 }, `
StylePtr<
  Layers<
    Layers<
      Rgb<40, 0, 60>,
      AlphaL<
        Rgb<255, 40, 0>,
        Bump<Sin<Int<3>, Int<3000>, Int<29000>>, Int<12000>>
      >,
      AlphaL<
        Rgb<255, 0, 120>,
        Bump<Sin<Int<5>, Int<29000>, Int<4000>>, Int<9000>>
      >,
      AlphaL<
        Rgb<255, 140, 0>,
        Bump<Sin<Int<7>, Int<8000>, Int<24000>>, Int<7000>>
      >
    >,
    BlastL<Rgb<255, 255, 255>>,
    SimpleClashL<Rgb<255, 255, 255>, 40>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<TrWipe<1200>, TrFade<1200>>
  >
>()
`),
  coded('pursuit', 'Pursuit', 'Red and blue lights take turns, one on each half of the blade. Hit something for a white strobe.',
    { r: 0, g: 30, b: 255 }, { ignition: 'standard', retraction: 'standard', ignitionMs: 250, retractionMs: 300 }, `
StylePtr<
  Layers<
    Layers<
      Black,
      AlphaL<
        Blinking<Rgb<255, 0, 0>, Black, 400, 500>,
        SmoothStep<Int<16000>, Int<-200>>
      >,
      AlphaL<
        Blinking<Black, Rgb<0, 30, 255>, 400, 500>,
        SmoothStep<Int<16768>, Int<200>>
      >,
      TransitionEffectL<
        TrConcat<TrInstant, Strobe<Black, White, 20, 25>, TrDelay<1200>>,
        EFFECT_CLASH
      >
    >,
    BlastL<Rgb<255, 255, 255>>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<TrWipe<250>, TrWipeIn<300>>
  >
>()
`),
  coded('geiger', 'Geiger', 'Point it at the floor and it crackles. The lower it points, the more it crackles.',
    { r: 70, g: 170, b: 0 }, { ignition: 'glitch', retraction: 'flickerOut', ignitionMs: 500, retractionMs: 500 }, `
StylePtr<
  Layers<
    Layers<
      Mix<InvertF<BladeAngle<>>, Rgb<0, 20, 5>, Rgb<70, 170, 0>>,
      AlphaL<
        Rgb<200, 255, 140>,
        Mult<SparkleF<400, 1500>, InvertF<BladeAngle<>>>
      >
    >,
    BlastL<Rgb<255, 255, 255>>,
    SimpleClashL<Rgb<255, 255, 255>, 40>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<
      TrConcat<
        TrWipe<500>,
        AlphaL<Black, IsLessThan<RandomPerLEDF, Int<983>>>,
        TrInstant
      >,
      TrConcat<
        TrFade<75>,
        AlphaL<Black, IsLessThan<RandomPerLEDF, Int<8192>>>,
        TrWipeIn<425>
      >
    >
  >
>()
`),
  coded('eclipse', 'Eclipse', 'A sun at rest. Swing it and darkness swallows the blade from the middle.',
    { r: 255, g: 170, b: 40 }, { ignition: 'center', retraction: 'center', ignitionMs: 600, retractionMs: 700 }, `
StylePtr<
  Layers<
    Layers<
      AudioFlicker<Rgb<255, 170, 40>, Rgb<200, 110, 10>>,
      AlphaL<
        Black,
        Bump<
          Int<16384>,
          Scale<
            ChangeSlowly<
              SwingSpeed<350>,
              Sum<
                Int<40000>,
                IntSelect<
                  Trigger<EFFECT_IGNITION, Int<0>, Int<250>, Int<0>>,
                  0,
                  0,
                  2000000000
                >
              >
            >,
            Int<500>,
            Int<60000>
          >
        >
      >
    >,
    BlastL<Rgb<255, 255, 255>>,
    SimpleClashL<Rgb<255, 255, 255>, 40>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<TrCenterWipe<600>, TrCenterWipeIn<700>>
  >
>()
`),
  coded('s-o-s', 'S O S', 'It signals S O S in Morse code, over and over.',
    { r: 255, g: 20, b: 0 }, { ignition: 'standard', retraction: 'standard', ignitionMs: 300, retractionMs: 400 }, `
StylePtr<
  Layers<
    Layers<
      Rgb<40, 0, 0>,
      TransitionLoopL<
        TrConcat<
          TrInstant,
          Rgb<255, 20, 0>,
          TrDelay<180>,
          Rgb<40, 0, 0>,
          TrDelay<180>,
          Rgb<255, 20, 0>,
          TrDelay<180>,
          Rgb<40, 0, 0>,
          TrDelay<180>,
          Rgb<255, 20, 0>,
          TrDelay<180>,
          Rgb<40, 0, 0>,
          TrDelay<540>,
          Rgb<255, 20, 0>,
          TrDelay<540>,
          Rgb<40, 0, 0>,
          TrDelay<180>,
          Rgb<255, 20, 0>,
          TrDelay<540>,
          Rgb<40, 0, 0>,
          TrDelay<180>,
          Rgb<255, 20, 0>,
          TrDelay<540>,
          Rgb<40, 0, 0>,
          TrDelay<540>,
          Rgb<255, 20, 0>,
          TrDelay<180>,
          Rgb<40, 0, 0>,
          TrDelay<180>,
          Rgb<255, 20, 0>,
          TrDelay<180>,
          Rgb<40, 0, 0>,
          TrDelay<180>,
          Rgb<255, 20, 0>,
          TrDelay<180>,
          Rgb<40, 0, 0>,
          TrDelay<1600>
        >
      >
    >,
    BlastL<Rgb<255, 255, 255>>,
    SimpleClashL<Rgb<255, 255, 255>, 40>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<TrWipe<300>, TrWipeIn<400>>
  >
>()
`),
  coded('detonator', 'Detonator', 'Block a blaster shot to arm it. It blinks faster and faster, and five seconds later it goes off.',
    { r: 90, g: 70, b: 0 }, { ignition: 'stutter', retraction: 'standard', ignitionMs: 600, retractionMs: 400 }, `
StylePtr<
  Layers<
    Layers<
      Stripes<3000, -400, Rgb<40, 30, 0>, Rgb<90, 70, 0>, Rgb<20, 15, 0>>,
      TransitionEffectL<
        TrConcat<
          TrInstant,
          Blinking<Red, Black, 500, 500>,
          TrDelay<2000>,
          Blinking<Red, Black, 250, 500>,
          TrDelay<1500>,
          Blinking<Red, Black, 100, 500>,
          TrDelay<1500>,
          White,
          TrDelay<200>,
          BrownNoiseFlicker<White, Rgb<255, 120, 0>, 300>,
          TrFade<1500>
        >,
        EFFECT_BLAST
      >
    >,
    SimpleClashL<Rgb<255, 255, 255>, 40>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<
      TrConcat<
        TrWipe<200>,
        AlphaL<Black, SmoothStep<Int<10923>, Int<0>>>,
        TrWipe<200>,
        AlphaL<Black, SmoothStep<Int<21845>, Int<0>>>,
        TrWipe<200>
      >,
      TrWipeIn<400>
    >
  >
>()
`),
  coded('lightning-rod', 'Lightning Rod', 'A dark storm cloud. Point it straight up at the sky and lightning strikes it.',
    { r: 30, g: 30, b: 90 }, { ignition: 'crackle', retraction: 'flickerOut', ignitionMs: 500, retractionMs: 600 }, `
StylePtr<
  Layers<
    Layers<
      BrownNoiseFlicker<Rgb<10, 10, 40>, Rgb<30, 30, 90>, 60>,
      AlphaL<
        Stripes<
          2500,
          -4000,
          White,
          Rgb<60, 60, 255>,
          Black,
          Rgb<160, 180, 255>,
          Black
        >,
        Mult<
          IsGreaterThan<BladeAngle<>, Int<27000>>,
          Scale<BrownNoiseF<Int<4000>>, Int<9000>, Int<32768>>
        >
      >
    >,
    BlastL<Rgb<255, 255, 255>>,
    SimpleClashL<Rgb<255, 255, 255>, 40>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<
      TrConcat<
        TrFade<400>,
        AlphaL<Black, IsLessThan<RandomPerLEDF, Int<8192>>>,
        TrFade<100>
      >,
      TrConcat<
        TrFade<90>,
        AlphaL<Black, IsLessThan<RandomPerLEDF, Int<8192>>>,
        TrWipeIn<510>
      >
    >
  >
>()
`),
  coded('snake', 'Snake', 'A small snake crawls up the blade. Every hit feeds it and it grows, nine times over. The tenth starts it small again.',
    { r: 0, g: 255, b: 40 }, { ignition: 'scroll', retraction: 'standard', ignitionMs: 600, retractionMs: 500 }, `
StylePtr<
  Layers<
    Layers<
      Rgb<0, 10, 2>,
      AlphaL<
        Stripes<1500, 0, Rgb<0, 255, 40>, Rgb<0, 120, 10>>,
        Bump<
          Saw<Int<14>, Int<-4000>, Int<36768>>,
          Scale<
            IncrementModuloF<EffectPulseF<EFFECT_CLASH>, Int<32768>, Int<3640>>,
            Int<3000>,
            Int<30000>
          >
        >
      >
    >,
    BlastL<Rgb<255, 255, 255>>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<TrWipe<600>, TrWipeIn<500>>
  >
>()
`),
  coded('waterfall', 'Waterfall', 'The water always runs downhill. Turn the blade over and it turns around. Held level, it stands still.',
    { r: 0, g: 110, b: 255 }, { ignition: 'standard', retraction: 'standard', ignitionMs: 500, retractionMs: 700 }, `
StylePtr<
  Layers<
    StripesX<
      Int<3500>,
      Scale<BladeAngle<>, Int<-2500>, Int<2500>>,
      Rgb<0, 70, 255>,
      Rgb<150, 220, 255>,
      Rgb<0, 30, 140>,
      White,
      Rgb<0, 110, 255>
    >,
    BlastL<Rgb<255, 255, 255>>,
    SimpleClashL<Rgb<255, 255, 255>, 40>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<TrWipe<500>, TrWipeIn<700>>
  >
>()
`),
  coded('fireworks', 'Fireworks', 'A night sky. Hit something to launch a rocket. Each one bursts in a new color.',
    { r: 30, g: 30, b: 120 }, { ignition: 'standard', retraction: 'fadeout', ignitionMs: 600, retractionMs: 800 }, `
StylePtr<
  Layers<
    Layers<
      Rgb<0, 0, 22>,
      SparkleL<Rgb<120, 120, 160>, 20, 300>,
      TransitionEffectL<
        TrWaveX<Rgb<255, 190, 90>, Int<300>, Int<120>, Int<450>, Int<0>>,
        EFFECT_CLASH
      >,
      TransitionEffectL<
        TrConcat<
          TrDelay<420>,
          AlphaL<White, Bump<Int<30000>, Int<14000>>>,
          TrFade<200>,
          AlphaL<
            ColorSelect<
              IncrementModuloF<EffectPulseF<EFFECT_CLASH>, Int<5>, Int<1>>,
              TrInstant,
              Rgb<255, 0, 40>,
              Rgb<0, 255, 60>,
              Rgb<60, 80, 255>,
              Rgb<255, 0, 255>,
              Rgb<255, 200, 0>
            >,
            SparkleF<600, 3000>
          >,
          TrFade<2200>
        >,
        EFFECT_CLASH
      >
    >,
    BlastL<Rgb<255, 255, 255>>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<TrWipe<600>, TrFade<800>>
  >
>()
`),
  coded('hologram', 'Hologram', 'A failing projection. Lines crawl over it, spots drop out and it glitches pink.',
    { r: 0, g: 200, b: 255 }, { ignition: 'glitch', retraction: 'flickerOut', ignitionMs: 500, retractionMs: 500 }, `
StylePtr<
  Layers<
    Layers<
      Stripes<1500, -700, Rgb<0, 200, 255>, Rgb<0, 90, 160>>,
      AlphaL<Black, SparkleF<200, 2500>>,
      AlphaL<Rgb<255, 0, 90>, IsLessThan<SlowNoise<Int<5000>>, Int<3500>>>
    >,
    BlastL<Rgb<255, 255, 255>>,
    SimpleClashL<Rgb<255, 255, 255>, 40>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<
      TrConcat<
        TrWipe<500>,
        AlphaL<Black, IsLessThan<RandomPerLEDF, Int<983>>>,
        TrInstant
      >,
      TrConcat<
        TrFade<75>,
        AlphaL<Black, IsLessThan<RandomPerLEDF, Int<8192>>>,
        TrWipeIn<425>
      >
    >
  >
>()
`),
  coded('northern-lights', 'Northern Lights', 'Green and violet curtains drift through each other. Just watch.',
    { r: 0, g: 255, b: 90 }, { ignition: 'standard', retraction: 'fadeout', ignitionMs: 1500, retractionMs: 1500 }, `
StylePtr<
  Layers<
    Mix<
      SlowNoise<Int<800>>,
      StripesX<
        Int<9000>,
        Int<-250>,
        Rgb<0, 255, 90>,
        Rgb<0, 40, 30>,
        Rgb<0, 200, 160>,
        Rgb<0, 25, 40>
      >,
      StripesX<
        Int<14000>,
        Int<180>,
        Rgb<120, 0, 255>,
        Rgb<10, 0, 50>,
        Rgb<0, 120, 255>,
        Rgb<20, 0, 60>
      >
    >,
    BlastL<Rgb<255, 255, 255>>,
    SimpleClashL<Rgb<255, 255, 255>, 40>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<TrWipe<1500>, TrFade<1500>>
  >
>()
`),
  coded('stacker', 'Stacker', 'Every hit drops a block. The eighth fills the blade and clears it.',
    { r: 255, g: 0, b: 80 }, { ignition: 'standard', retraction: 'standard', ignitionMs: 300, retractionMs: 400 }, `
StylePtr<
  Layers<
    Layers<
      Rgb<6, 0, 20>,
      AlphaL<
        StripesX<
          Int<2048>,
          Int<0>,
          Rgb<255, 0, 80>,
          Rgb<255, 160, 0>,
          Rgb<0, 220, 255>,
          Rgb<80, 255, 0>
        >,
        SmoothStep<
          IncrementModuloF<EffectPulseF<EFFECT_CLASH>, Int<32768>, Int<4096>>,
          Int<-200>
        >
      >,
      TransitionEffectL<
        TrWaveX<White, Int<200>, Int<100>, Int<250>, Int<32768>>,
        EFFECT_CLASH
      >,
      TransitionPulseL<
        TrConcat<TrInstant, White, TrFade<700>>,
        Mult<
          EffectPulseF<EFFECT_CLASH>,
          IsLessThan<
            IncrementModuloF<EffectPulseF<EFFECT_CLASH>, Int<32768>, Int<4096>>,
            Int<2000>
          >
        >
      >
    >,
    BlastL<Rgb<255, 255, 255>>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<TrWipe<300>, TrWipeIn<400>>
  >
>()
`),
  coded('jacobs-ladder', "Jacob's Ladder", 'An arc climbs the blade, gets wider and snaps. Then the next one starts.',
    { r: 150, g: 90, b: 255 }, { ignition: 'crackle', retraction: 'flickerOut', ignitionMs: 500, retractionMs: 500 }, `
StylePtr<
  Layers<
    Layers<
      Rgb<4, 0, 14>,
      AlphaL<
        BrownNoiseFlicker<White, Rgb<150, 90, 255>, 400>,
        Bump<
          Saw<Int<40>, Int<0>, Int<34000>>,
          Scale<Saw<Int<40>, Int<0>, Int<34000>>, Int<1500>, Int<9000>>
        >
      >
    >,
    BlastL<Rgb<255, 255, 255>>,
    SimpleClashL<Rgb<255, 255, 255>, 40>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<
      TrConcat<
        TrFade<400>,
        AlphaL<Black, IsLessThan<RandomPerLEDF, Int<8192>>>,
        TrFade<100>
      >,
      TrConcat<
        TrFade<75>,
        AlphaL<Black, IsLessThan<RandomPerLEDF, Int<8192>>>,
        TrWipeIn<425>
      >
    >
  >
>()
`),
  coded('oil-slick', 'Oil Slick', 'Colors drift slowly, like oil on water. A swing smears them.',
    { r: 255, g: 0, b: 120 }, { ignition: 'standard', retraction: 'fadeout', ignitionMs: 700, retractionMs: 900 }, `
StylePtr<
  Layers<
    RotateColorsX<
      Sum<
        Saw<Int<3>>,
        Scale<
          ChangeSlowly<
            SwingSpeed<400>,
            Sum<
              Int<50000>,
              IntSelect<
                Trigger<EFFECT_IGNITION, Int<0>, Int<250>, Int<0>>,
                0,
                0,
                2000000000
              >
            >
          >,
          Int<0>,
          Int<16000>
        >
      >,
      Gradient<
        Rgb<255, 0, 120>,
        Rgb<0, 255, 200>,
        Rgb<120, 0, 255>,
        Rgb<255, 160, 0>
      >
    >,
    BlastL<Rgb<255, 255, 255>>,
    SimpleClashL<Rgb<255, 255, 255>, 40>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<TrWipe<700>, TrFade<900>>
  >
>()
`),
  coded('bleeding-crystal', 'Bleeding Crystal', 'White at first. Every hit bleeds it redder, and after five it is Sith red. Use the Force to heal it.',
    { r: 230, g: 240, b: 255 }, { ignition: 'standard', retraction: 'standard', ignitionMs: 350, retractionMs: 500 }, `
StylePtr<
  Layers<
    Layers<
      Mix<
        ChangeSlowly<
          IncrementWithReset<
            EffectPulseF<EFFECT_CLASH>,
            EffectPulseF<EFFECT_FORCE>,
            Int<32768>,
            Int<6554>
          >,
          Sum<
            Int<20000>,
            IntSelect<
              Trigger<EFFECT_IGNITION, Int<0>, Int<250>, Int<0>>,
              0,
              0,
              2000000000
            >
          >
        >,
        AudioFlicker<Rgb<230, 240, 255>, Rgb<150, 160, 180>>,
        BrownNoiseFlicker<Rgb<255, 0, 0>, Rgb<120, 0, 0>, 200>
      >,
      TransitionEffectL<
        TrConcat<
          TrInstant,
          AlphaL<Red, Bump<Int<19000>, Int<12000>>>,
          TrFade<1200>
        >,
        EFFECT_CLASH
      >,
      TransitionEffectL<TrConcat<TrInstant, White, TrFade<1500>>, EFFECT_FORCE>
    >,
    BlastL<Rgb<255, 255, 255>>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<TrWipe<350>, TrWipeIn<500>>
  >
>()
`),
  coded('sonar', 'Sonar', 'A faint ping runs up the blade now and then. Hit something for a strong one, and watch the echoes come back.',
    { r: 0, g: 255, b: 180 }, { ignition: 'center', retraction: 'center', ignitionMs: 500, retractionMs: 600 }, `
StylePtr<
  Layers<
    Layers<
      Rgb<0, 14, 20>,
      TransitionLoopL<
        TrConcat<
          TrWaveX<Rgb<0, 90, 70>, Int<500>, Int<250>, Int<800>, Int<0>>,
          AlphaL<Black, Int<0>>,
          TrDelay<3000>
        >
      >,
      TransitionEffectL<
        TrWaveX<Rgb<0, 255, 180>, Int<500>, Int<250>, Int<700>, Int<0>>,
        EFFECT_CLASH
      >,
      TransitionEffectL<
        TrConcat<
          TrDelay<750>,
          AlphaL<Black, Int<0>>,
          TrWaveX<Rgb<0, 150, 110>, Int<500>, Int<250>, Int<900>, Int<32768>>
        >,
        EFFECT_CLASH
      >,
      TransitionEffectL<
        TrConcat<
          TrDelay<1700>,
          AlphaL<Black, Int<0>>,
          TrWaveX<Rgb<0, 70, 55>, Int<500>, Int<250>, Int<1100>, Int<0>>
        >,
        EFFECT_CLASH
      >
    >,
    BlastL<Rgb<255, 255, 255>>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<TrCenterWipe<500>, TrCenterWipeIn<600>>
  >
>()
`),
  coded('tempered-steel', 'Tempered Steel', 'It lights white hot and cools to steel in about twenty seconds. A hit heats it up again.',
    { r: 60, g: 80, b: 110 }, { ignition: 'standard', retraction: 'fadeout', ignitionMs: 400, retractionMs: 900 }, `
StylePtr<
  Layers<
    Layers<
      AudioFlicker<Rgb<60, 80, 110>, Rgb<35, 50, 75>>,
      TransitionEffectL<
        TrConcat<
          TrInstant,
          White,
          TrFade<2500>,
          Rgb<255, 200, 40>,
          TrFade<5000>,
          Rgb<255, 60, 0>,
          TrFade<6000>,
          Rgb<120, 10, 0>,
          TrFade<6000>
        >,
        EFFECT_IGNITION
      >,
      TransitionEffectL<
        TrConcat<
          TrInstant,
          Rgb<255, 200, 40>,
          TrFade<3000>,
          Rgb<255, 60, 0>,
          TrFade<4000>,
          Rgb<120, 10, 0>,
          TrFade<4000>
        >,
        EFFECT_CLASH
      >,
      TransitionEffectL<
        TrConcat<
          TrInstant,
          AlphaL<Rgb<255, 220, 120>, SparkleF<800, 4000>>,
          TrFade<700>
        >,
        EFFECT_CLASH
      >
    >,
    BlastL<Rgb<255, 255, 255>>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<TrWipe<400>, TrFade<900>>
  >
>()
`),
  coded('radar', 'Radar', 'A sweep runs back and forth. Block a blaster shot and a contact shows up.',
    { r: 60, g: 255, b: 90 }, { ignition: 'scroll', retraction: 'standard', ignitionMs: 600, retractionMs: 500 }, `
StylePtr<
  Layers<
    Layers<
      Rgb<0, 16, 4>,
      AlphaL<
        Rgb<0, 90, 20>,
        Bump<Sin<Int<12>, Int<0>, Int<32768>>, Int<9000>>
      >,
      AlphaL<
        Rgb<60, 255, 90>,
        Bump<Sin<Int<12>, Int<0>, Int<32768>>, Int<2500>>
      >,
      TransitionEffectL<
        TrConcat<
          TrInstant,
          AlphaL<Rgb<255, 40, 0>, Bump<EffectRandomF<EFFECT_BLAST>, Int<2500>>>,
          TrDelay<1500>,
          AlphaL<Rgb<255, 40, 0>, Bump<EffectRandomF<EFFECT_BLAST>, Int<2500>>>,
          TrFade<3500>
        >,
        EFFECT_BLAST
      >
    >,
    SimpleClashL<Rgb<255, 255, 255>, 40>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<TrWipe<600>, TrWipeIn<500>>
  >
>()
`),
  coded('frostbite', 'Frostbite', 'Hold still and frost creeps down from the tip. Swing to shatter it.',
    { r: 0, g: 90, b: 255 }, { ignition: 'standard', retraction: 'fadeout', ignitionMs: 800, retractionMs: 900 }, `
StylePtr<
  Layers<
    Layers<
      AudioFlicker<Rgb<0, 90, 255>, Rgb<0, 50, 170>>,
      AlphaL<
        BrownNoiseFlicker<Rgb<190, 235, 255>, White, 40>,
        SmoothStep<
          Scale<
            ChangeSlowly<
              IsLessThan<SwingSpeed<250>, Int<6000>>,
              Sum<
                Sum<Int<4000>, Scale<SwingSpeed<250>, Int<0>, Int<120000>>>,
                IntSelect<
                  Trigger<EFFECT_IGNITION, Int<0>, Int<250>, Int<0>>,
                  0,
                  0,
                  2000000000
                >
              >
            >,
            Int<34000>,
            Int<-2000>
          >,
          Int<2500>
        >
      >,
      AlphaL<
        White,
        Mult<
          SparkleF<60, 1500>,
          ChangeSlowly<
            IsLessThan<SwingSpeed<250>, Int<6000>>,
            Sum<
              Sum<Int<4000>, Scale<SwingSpeed<250>, Int<0>, Int<120000>>>,
              IntSelect<
                Trigger<EFFECT_IGNITION, Int<0>, Int<250>, Int<0>>,
                0,
                0,
                2000000000
              >
            >
          >
        >
      >
    >,
    BlastL<Rgb<255, 255, 255>>,
    SimpleClashL<Rgb<255, 255, 255>, 40>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<TrWipe<800>, TrFade<900>>
  >
>()
`),
  coded('glow-stick', 'Glow Stick', 'It lights dark. Hit something to crack it. The glow spreads from there and slowly fades.',
    { r: 90, g: 255, b: 0 }, { ignition: 'standard', retraction: 'fadeout', ignitionMs: 300, retractionMs: 600 }, `
StylePtr<
  Layers<
    Layers<
      Rgb<0, 3, 1>,
      TransitionEffectL<
        TrConcat<
          TrCenterWipeX<Int<700>, Int<19660>>,
          BrownNoiseFlicker<Rgb<90, 255, 0>, Rgb<160, 255, 60>, 30>,
          TrFade<40000>
        >,
        EFFECT_CLASH
      >
    >,
    BlastL<Rgb<255, 255, 255>>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<TrWipe<300>, TrFade<600>>
  >
>()
`),
  coded('silver-screen', 'Silver Screen', 'An old black and white film, with grain, dust and a scratch that wanders.',
    { r: 235, g: 235, b: 235 }, { ignition: 'standard', retraction: 'flickerOut', ignitionMs: 500, retractionMs: 500 }, `
StylePtr<
  Layers<
    Layers<
      BrownNoiseFlicker<Rgb<150, 150, 150>, Rgb<235, 235, 235>, 150>,
      AlphaL<Black, SparkleF<80, 2000>>,
      AlphaL<Black, Bump<Sin<Int<9>, Int<2000>, Int<30000>>, Int<700>>>,
      AlphaL<
        Black,
        Scale<
          IsLessThan<SlowNoise<Int<8000>>, Int<2500>>,
          Int<0>,
          Int<20000>
        >
      >
    >,
    BlastL<Rgb<255, 255, 255>>,
    SimpleClashL<Rgb<255, 255, 255>, 40>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<
      TrWipe<500>,
      TrConcat<
        TrFade<75>,
        AlphaL<Black, IsLessThan<RandomPerLEDF, Int<8192>>>,
        TrWipeIn<425>
      >
    >
  >
>()
`),
  coded('code-rain', 'Code Rain', 'Green code falls from the tip to the hilt.',
    { r: 0, g: 255, b: 70 }, { ignition: 'glitch', retraction: 'standard', ignitionMs: 500, retractionMs: 500 }, `
StylePtr<
  Layers<
    Layers<
      Rgb<0, 8, 2>,
      SparkleL<Rgb<120, 255, 150>, 30, 400>,
      AlphaL<
        Rgb<0, 255, 70>,
        Bump<Saw<Int<47>, Int<36000>, Int<-4000>>, Int<3000>>
      >,
      AlphaL<
        Rgb<200, 255, 200>,
        Bump<Saw<Int<47>, Int<36000>, Int<-4000>>, Int<900>>
      >,
      AlphaL<
        Rgb<0, 255, 70>,
        Bump<Saw<Int<71>, Int<36000>, Int<-4000>>, Int<3000>>
      >,
      AlphaL<
        Rgb<200, 255, 200>,
        Bump<Saw<Int<71>, Int<36000>, Int<-4000>>, Int<900>>
      >,
      AlphaL<
        Rgb<0, 255, 70>,
        Bump<Saw<Int<113>, Int<36000>, Int<-4000>>, Int<3000>>
      >,
      AlphaL<
        Rgb<200, 255, 200>,
        Bump<Saw<Int<113>, Int<36000>, Int<-4000>>, Int<900>>
      >,
      AlphaL<
        Rgb<0, 255, 70>,
        Bump<Saw<Int<29>, Int<36000>, Int<-4000>>, Int<3000>>
      >,
      AlphaL<
        Rgb<200, 255, 200>,
        Bump<Saw<Int<29>, Int<36000>, Int<-4000>>, Int<900>>
      >
    >,
    BlastL<Rgb<255, 255, 255>>,
    SimpleClashL<Rgb<255, 255, 255>, 40>,
    LockupTrL<
      AudioFlickerL<Rgb<255, 200, 80>>,
      TrInstant,
      TrFade<300>,
      SaberBase::LOCKUP_NORMAL
    >,
    LockupTrL<
      AudioFlickerL<Rgb<255, 150, 0>>,
      TrInstant,
      TrFade<400>,
      SaberBase::LOCKUP_DRAG
    >,
    LockupTrL<
      Stripes<3000, -3500, Rgb<100, 100, 255>, White, Rgb<50, 50, 200>>,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_LIGHTNING_BLOCK
    >,
    LockupTrL<
      AlphaL<
        Mix<NoisySoundLevel, Rgb<255, 200, 0>, White>,
        SmoothStep<Int<26000>, Int<4000>>
      >,
      TrInstant,
      TrFade<500>,
      SaberBase::LOCKUP_MELT
    >,
    InOutTrL<
      TrConcat<
        TrWipe<500>,
        AlphaL<Black, IsLessThan<RandomPerLEDF, Int<983>>>,
        TrInstant
      >,
      TrWipeIn<500>
    >
  >
>()
`),
];
