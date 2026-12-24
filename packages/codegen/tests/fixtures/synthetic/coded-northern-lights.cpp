// Northern Lights, a KyberStation preset written directly in ProffieOS code.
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
