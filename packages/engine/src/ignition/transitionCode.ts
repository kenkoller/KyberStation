// Written by packages/codegen/tests/transitionCode.test.ts; don't edit.
// What each signature ignition and retraction exports for 1000 ms.

export const IGNITION_CODE: Readonly<Record<string, string>> = {
  'gravity':
    'TrJoin<TrWipeX<BendTimePowX<Scale<BladeAngle<>,Int<450>,Int<1000>>,Scale<BladeAngle<>,Int<78643>,Int<16384>>>>,TrSparkX<White,Int<260>,BendTimePowX<Scale<BladeAngle<>,Int<450>,Int<1000>>,Scale<BladeAngle<>,Int<78643>,Int<16384>>>,Int<0>>>',
  'fulcrum':
    'TrConcat<TrWaveX<White,ReverseTimeX<Int<350>>,Int<300>,Int<1000000>,Scale<TwistAngle<1>,Int<3932>,Int<28836>>>,TrCenterWipeX<BendTimePowInvX<Int<650>,Int<58982>>,Scale<TwistAngle<1>,Int<3932>,Int<28836>>>>',
  'whip-crack':
    'TrSelect<Scale<IsLessThan<Int<9000>,SwingSpeed<400>>,Int<0>,Int<1>>,TrWipeX<BendTimePowInvX<Int<1000>,Int<81920>>>,TrConcat<TrWipeX<Int<100>>,AlphaL<Black,Int<0>>,TrWaveX<White,Int<900>,Int<110>,Int<600>,Int<32768>>>>',
  'spring':
    'TrConcat<TrWipeX<Int<140>>,AlphaL<Black,SmoothStep<Sum<Int<32768>,Scale<Trigger<EFFECT_IGNITION,Int<140>,Int<600000>,Int<0>,Int<160>>,Int<0>,Int<-18022>>,Scale<Trigger<EFFECT_IGNITION,Int<140>,Int<600000>,Int<0>,Int<300>>,Int<0>,Int<18022>>,Scale<Trigger<EFFECT_IGNITION,Int<110>,Int<600000>,Int<0>,Int<460>>,Int<0>,Int<-9830>>,Scale<Trigger<EFFECT_IGNITION,Int<110>,Int<600000>,Int<0>,Int<570>>,Int<0>,Int<9830>>,Scale<Trigger<EFFECT_IGNITION,Int<90>,Int<600000>,Int<0>,Int<700>>,Int<0>,Int<-4588>>,Scale<Trigger<EFFECT_IGNITION,Int<90>,Int<600000>,Int<0>,Int<790>>,Int<0>,Int<4588>>>,Int<0>>>,TrDelayX<Int<860>>>',
  'collision':
    'TrConcat<TrJoin<TrCenterWipeInX<Int<500>>,TrWaveX<White,BendTimePowX<Int<500>,Int<294912>>,Int<280>,Int<1000>,Int<0>>,TrWaveX<White,BendTimePowX<Int<500>,Int<294912>>,Int<280>,Int<1000>,Int<32768>>>,AlphaL<Black,Int<0>>,TrJoin<TrWaveX<White,Int<200>,Int<40>,Int<1000000>,Int<16384>>,TrWaveX<White,Int<500>,Int<90>,Int<750>,Int<16384>>>>',
  'fuse':
    'TrConcat<TrJoin<TrWipeX<Int<450>>,TrSparkX<White,Int<420>,Int<450>,Int<0>>>,BrownNoiseFlicker<Black,Rgb<255,72,0>,60>,TrDelayX<Int<150>>,TrWipeX<BendTimePowX<Int<400>,Int<58982>>>>',
  'count-in':
    'TrConcat<TrInstant,AlphaL<Black,SmoothStep<Int<10923>,Int<0>>>,TrFadeX<Int<200>>,Black,TrDelayX<Int<50>>,Black,TrInstant,AlphaL<Black,SmoothStep<Int<21845>,Int<0>>>,TrFadeX<Int<200>>,Black,TrDelayX<Int<50>>,Black,TrInstant,AlphaL<Black,Int<0>>,TrFadeX<Int<200>>,Black,TrDelayX<Int<50>>,Black,TrInstant,White,TrFadeX<Int<250>>>',
  'misfire':
    'TrConcat<TrWipeX<Int<120>>,AlphaL<Black,SmoothStep<Int<5898>,Int<0>>>,TrInstant,Black,TrDelayX<Int<130>>,Black,TrWipeX<Int<100>>,AlphaL<Black,SmoothStep<Int<13763>,Int<0>>>,TrBlinkX<Int<170>,3,Int<18022>>,Black,TrDelayX<Int<230>>,Black,TrWipeX<BendTimePowX<Int<250>,Int<19661>>>>',
  'overpressure':
    'TrConcat<TrWaveX<White,ReverseTimeX<BendTimePowX<Int<600>,Int<52429>>>,Int<90>,Int<1000000>,Int<0>>,Black,TrWipeX<Int<70>>,White,TrFadeX<Int<330>>>',
  'slingshot':
    'TrConcat<TrSparkX<AlphaL<Black,Int<0>>,Int<150>,BendTimePowInvX<Int<620>,Int<72090>>,Int<32768>>,Black,TrJoin<TrWipeX<Int<80>>,TrSparkX<White,Int<260>,Int<80>,Int<0>>>,AlphaL<Black,Int<0>>,TrWaveX<White,Int<300>,Int<140>,Int<300>,Int<32768>>>',
  'light-printer':
    'TrConcat<TrJoin<TrWipeX<Int<360>>,TrSparkX<White,Int<260>,Int<360>,Int<0>>>,AlphaL<Black,Int<28836>>,TrJoin<TrWipeInX<Int<330>>,TrSparkX<White,Int<260>,Int<330>,Int<32768>>>,AlphaL<Black,Int<19005>>,TrJoin<TrWipeX<Int<310>>,TrSparkX<White,Int<260>,Int<310>,Int<0>>>>',
  'zipper':
    'TrConcat<TrWipeX<Int<500>>,AlphaL<Black,Sum<LinearSectionF<Int<6144>,Int<4096>>,LinearSectionF<Int<14336>,Int<4096>>,LinearSectionF<Int<22528>,Int<4096>>,LinearSectionF<Int<30720>,Int<4096>>>>,TrWipeInX<Int<500>>>',
};

export const RETRACTION_CODE: Readonly<Record<string, string>> = {
  'last-gasp':
    'TrConcat<TrInstant,AlphaL<Black,SmoothStep<Sum<Int<32768>,Scale<Trigger<EFFECT_RETRACTION,Int<360>,Int<600000>,Int<0>,Int<0>>,Int<0>,Int<-26214>>,Scale<Trigger<EFFECT_RETRACTION,Int<120>,Int<600000>,Int<0>,Int<440>>,Int<0>,Int<13763>>,Scale<Trigger<EFFECT_RETRACTION,Int<380>,Int<600000>,Int<0>,Int<620>>,Int<0>,Int<-20316>>>,Int<0>>>,TrDelayX<Int<1000>>>',
  'smoulder':
    'TrConcat<TrFadeX<Int<280>>,BrownNoiseFlicker<Black,Rgb<255,72,0>,60>,TrWipeInX<BendTimePowX<Int<720>,Int<55706>>>>',
  'hourglass':
    'TrSelect<Sum<Scale<IsLessThan<Int<11796>,BladeAngle<>>,Int<0>,Int<1>>,Scale<IsLessThan<Int<20972>,BladeAngle<>>,Int<0>,Int<1>>>,TrWipeX<BendTimePowX<Int<1000>,Int<72090>>>,TrCenterWipeX<BendTimePowX<Int<1000>,Int<72090>>,Int<16384>>,TrWipeInX<BendTimePowX<Int<1000>,Int<72090>>>>',
  'tape-measure':
    'TrConcat<TrWipeInX<BendTimePowX<Int<780>,Int<163840>>>,Black,TrWaveX<White,Int<220>,Int<130>,Int<1000000>,Int<0>>>',
  'tube-tv':
    'TrConcat<TrFadeX<Int<80>>,White,TrCenterWipeInX<BendTimePowInvX<Int<300>,Int<52429>>,Int<16384>>,Black,TrWaveX<White,Int<620>,Int<420>,Int<1000000>,Int<16384>>>',
  'brownout':
    'TrConcat<TrInstant,AlphaL<Black,Scale<RandomF,Int<9830>,Int<14746>>>,TrDelayX<Int<260>>,AlphaL<Black,Scale<RandomF,Int<19005>,Int<23593>>>,TrDelayX<Int<240>>,AlphaL<Black,Scale<RandomF,Int<27525>,Int<30802>>>,TrDelayX<Int<240>>,AlphaL<Black,Int<0>>,TrFadeX<Int<260>>>',
  'unzip':
    'TrConcat<TrWipeInX<Int<500>>,AlphaL<Black,Sum<LinearSectionF<Int<6144>,Int<4096>>,LinearSectionF<Int<14336>,Int<4096>>,LinearSectionF<Int<22528>,Int<4096>>,LinearSectionF<Int<30720>,Int<4096>>>>,TrWipeX<Int<500>>>',
  'flick-off':
    'TrSelect<Scale<IsLessThan<Int<9000>,SwingSpeed<400>>,Int<0>,Int<1>>,TrWipeInX<BendTimePowInvX<Int<1000>,Int<81920>>>,TrConcat<TrJoin<TrWipeX<BendTimePowX<Int<450>,Int<52429>>>,TrSparkX<White,Int<160>,BendTimePowX<Int<450>,Int<52429>>,Int<0>>>,Black,TrWaveX<White,Int<550>,Int<200>,Int<1000000>,Int<32768>>>>',
  'sever':
    'TrConcat<TrWaveX<White,ReverseTimeX<Int<220>>,Int<260>,Int<1000000>,Scale<TwistAngle<1>,Int<3932>,Int<28836>>>,AlphaL<Black,Int<0>>,TrCenterWipeX<Int<400>,Scale<TwistAngle<1>,Int<3932>,Int<28836>>>,Rgb<255,84,8>,TrCenterWipeX<BendTimePowX<Int<380>,Int<49152>>,Scale<TwistAngle<1>,Int<3932>,Int<28836>>>>',
};
