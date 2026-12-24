// Bleeding Crystal, a KyberStation preset written directly in ProffieOS code.
StylePtr<
  Layers<
    Layers<
      Mix<
        ChangeSlowly<
          IncrementWithReset<
            EffectPulseF<EFFECT_CLASH>,
            EffectPulseF<EFFECT_FORCE>,
            Int<32768>,
            Int<6554>
          >,
          Sum<
            Int<20000>,
            IntSelect<
              Trigger<EFFECT_IGNITION, Int<0>, Int<250>, Int<0>>,
              0,
              0,
              2000000000
            >
          >
        >,
        AudioFlicker<Rgb<230, 240, 255>, Rgb<150, 160, 180>>,
        BrownNoiseFlicker<Rgb<255, 0, 0>, Rgb<120, 0, 0>, 200>
      >,
      TransitionEffectL<
        TrConcat<
          TrInstant,
          AlphaL<Red, Bump<Int<19000>, Int<12000>>>,
          TrFade<1200>
        >,
        EFFECT_CLASH
      >,
      TransitionEffectL<TrConcat<TrInstant, White, TrFade<1500>>, EFFECT_FORCE>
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
    InOutTrL<TrWipe<350>, TrWipeIn<500>>
  >
>()
