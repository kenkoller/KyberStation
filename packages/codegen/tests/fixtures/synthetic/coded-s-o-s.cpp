// S O S, a KyberStation preset written directly in ProffieOS code.
StylePtr<
  Layers<
    Layers<
      Rgb<40, 0, 0>,
      TransitionLoopL<
        TrConcat<
          TrInstant,
          Rgb<255, 20, 0>,
          TrDelay<180>,
          Rgb<40, 0, 0>,
          TrDelay<180>,
          Rgb<255, 20, 0>,
          TrDelay<180>,
          Rgb<40, 0, 0>,
          TrDelay<180>,
          Rgb<255, 20, 0>,
          TrDelay<180>,
          Rgb<40, 0, 0>,
          TrDelay<540>,
          Rgb<255, 20, 0>,
          TrDelay<540>,
          Rgb<40, 0, 0>,
          TrDelay<180>,
          Rgb<255, 20, 0>,
          TrDelay<540>,
          Rgb<40, 0, 0>,
          TrDelay<180>,
          Rgb<255, 20, 0>,
          TrDelay<540>,
          Rgb<40, 0, 0>,
          TrDelay<540>,
          Rgb<255, 20, 0>,
          TrDelay<180>,
          Rgb<40, 0, 0>,
          TrDelay<180>,
          Rgb<255, 20, 0>,
          TrDelay<180>,
          Rgb<40, 0, 0>,
          TrDelay<180>,
          Rgb<255, 20, 0>,
          TrDelay<180>,
          Rgb<40, 0, 0>,
          TrDelay<1600>
        >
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
    InOutTrL<TrWipe<300>, TrWipeIn<400>>
  >
>()
