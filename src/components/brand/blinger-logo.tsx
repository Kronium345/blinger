import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { palette, radius } from '@/theme';

import { HEART_PATH, HEART_RIGHT_PATH, LOGO_VIEWBOX, SPARKLE_PATH } from './brand-geometry';

type BlingerLogoProps = {
  /** Width and height in dp. */
  size?: number;
  /**
   * `color`: sand / terracotta heart with a cream sparkle, for espresso or other dark surfaces.
   * `mono`: one colour (`monoColor`), for tinted or very small uses.
   */
  variant?: 'color' | 'mono';
  monoColor?: string;
  /**
   * Draw the logo inside an espresso tile, like the app icon. Use it on cream or white surfaces,
   * where the golden-sand half would not stand out.
   */
  tile?: boolean;
  /** Set when the logo stands alone. Leave it out when nearby text already names Blinger. */
  accessibilityLabel?: string;
};

/** The Blinger heart and sparkle, drawn from the same geometry as the app icon and splash screen. */
export function BlingerLogo({ size = 48, variant = 'color', monoColor = palette.cream, tile, accessibilityLabel }: BlingerLogoProps) {
  const mono = variant === 'mono';
  const markSize = tile ? Math.round(size * 0.78) : size;
  const a11y = accessibilityLabel
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel }
    : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

  const mark = (
    <Svg width={markSize} height={markSize} viewBox={`0 0 ${LOGO_VIEWBOX.width} ${LOGO_VIEWBOX.height}`}>
      <Path d={HEART_PATH} fill={mono ? monoColor : palette.sand} />
      <Path d={HEART_RIGHT_PATH} fill={mono ? monoColor : palette.copperLight} />
      <Path d={SPARKLE_PATH} fill={mono ? monoColor : palette.cream} />
    </Svg>
  );

  if (!tile) return <View {...a11y}>{mark}</View>;
  return (
    <View
      {...a11y}
      style={{
        width: size,
        height: size,
        borderRadius: Math.min(radius.lg, size * 0.24),
        backgroundColor: palette.ink,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {mark}
    </View>
  );
}
