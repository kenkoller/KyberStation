// Snake, a KyberStation preset written directly in ProffieOS code.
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
