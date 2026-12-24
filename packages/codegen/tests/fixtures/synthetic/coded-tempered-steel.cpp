// Tempered Steel, a KyberStation preset written directly in ProffieOS code.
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
