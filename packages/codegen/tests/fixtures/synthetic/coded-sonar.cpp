// Sonar, a KyberStation preset written directly in ProffieOS code.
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
