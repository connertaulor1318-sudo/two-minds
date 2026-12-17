import type { SharedValue } from 'react-native-reanimated';

/** The palette values the burn effect needs. */
export interface BurnColorSet {
  burnChar: string;
  burnCharDeep: string;
  burnCharLip: string;
  burnCharLipHi: string;
  burnGlowCore: string;
  burnGlowMid: string;
  burnGlowDeep: string;
  burnEmberHot: string;
  burnEmber: string;
  burnAsh: string;
  burnAshDark: string;
  burnAshLight: string;
  burnSmoke: string;
  burnShadow: string;
}

export interface BurnEffectProps {
  width: number;
  height: number;
  radius: number;
  /** Time in ms, from 0 to BURN_DURATION. */
  progress: SharedValue<number>;
  colors: BurnColorSet;
}
