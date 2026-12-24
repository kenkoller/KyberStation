// Pursuit, a KyberStation preset written directly in ProffieOS code.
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
