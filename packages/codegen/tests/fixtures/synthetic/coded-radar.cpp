// Radar, a KyberStation preset written directly in ProffieOS code.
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
