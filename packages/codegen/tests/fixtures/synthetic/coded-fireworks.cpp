// Fireworks, a KyberStation preset written directly in ProffieOS code.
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
