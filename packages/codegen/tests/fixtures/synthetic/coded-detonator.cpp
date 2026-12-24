// Detonator, a KyberStation preset written directly in ProffieOS code.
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
