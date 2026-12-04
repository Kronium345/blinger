import Svg, { Path } from 'react-native-svg';

import { colors } from '@/theme';

// Original Blinger mark: a heart with a four-point spark (no flame). Same geometry as
// scripts/generate-brand-assets.mjs, which renders the app icon and splash from it.
const HEART =
  'M44 88 C18 70 8 54 8 40 C8 28 17 20 28 20 C35 20 40.5 23.5 44 29.5 C47.5 23.5 53 20 60 20 C71 20 80 28 80 40 C80 54 70 70 44 88 Z';
const SPARK = 'M82 4 Q84.2 13.8 94 16 Q84.2 18.2 82 28 Q79.8 18.2 70 16 Q79.8 13.8 82 4 Z';

type BrandMarkProps = {
  size?: number;
  heartColor?: string;
  sparkColor?: string;
};

export function BrandMark({ size = 48, heartColor = colors.primary, sparkColor = colors.accent }: BrandMarkProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d={HEART} fill={heartColor} />
      <Path d={SPARK} fill={sparkColor} />
    </Svg>
  );
}
