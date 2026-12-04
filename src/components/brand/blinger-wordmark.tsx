import { View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { colors, type ColorToken } from '@/theme';

import { WORDMARK_DOTS, WORDMARK_STROKE, WORDMARK_STROKES, WORDMARK_VIEWBOX } from './brand-geometry';

type BlingerWordmarkProps = {
  /** Height in dp; the width follows the wordmark's proportions. */
  height?: number;
  color?: ColorToken;
  /** Set when the wordmark stands alone; BlingerBrandHeader labels the whole lockup instead. */
  accessibilityLabel?: string;
};

const RATIO = WORDMARK_VIEWBOX.width / WORDMARK_VIEWBOX.height;

/** The original "blinger" wordmark, drawn as vector strokes so it looks the same on every platform. */
export function BlingerWordmark({ height = 28, color = 'text', accessibilityLabel }: BlingerWordmarkProps) {
  const fill = colors[color];
  const { x, y, width, height: vbHeight } = WORDMARK_VIEWBOX;
  const a11y = accessibilityLabel
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel }
    : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

  return (
    <View {...a11y}>
      <Svg width={Math.round(height * RATIO)} height={height} viewBox={`${x} ${y} ${width} ${vbHeight}`}>
        <G fill="none" stroke={fill} strokeWidth={WORDMARK_STROKE} strokeLinecap="round" strokeLinejoin="round">
          {WORDMARK_STROKES.map((d) => (
            <Path key={d} d={d} />
          ))}
        </G>
        {WORDMARK_DOTS.map(({ cx, cy, r }) => (
          <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={fill} />
        ))}
      </Svg>
    </View>
  );
}
