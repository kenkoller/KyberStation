// Star Collapse, a KyberStation preset written directly in ProffieOS code.
StylePtr<
  Layers<
    Layers<
      BrownNoiseFlicker<Rgb<255, 140, 0>, Rgb<255, 225, 110>, 80>,
      TransitionEffectL<
        TrConcat<
          TrCenterWipeIn<900>,
          Black,
          TrDelay<350>,
          Black,
          TrCenterWipe<120>,
          White,
          TrDelay<150>,
          White,
          TrFade<600>,
          Rgb<140, 0, 255>,
          TrFade<2500>
        >,
        EFFECT_FORCE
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
    InOutTrL<TrCenterWipe<500>, TrCenterWipeIn<700>>
  >
>()
