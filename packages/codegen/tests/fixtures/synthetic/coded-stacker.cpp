// Stacker, a KyberStation preset written directly in ProffieOS code.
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
