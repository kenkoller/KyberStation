// Lava Blobs, a KyberStation preset written directly in ProffieOS code.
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
