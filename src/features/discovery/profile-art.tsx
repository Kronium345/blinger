import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { AppText } from '@/components/ui/text';
import { palette } from '@/theme';

// Original abstract artwork for FICTIONAL fixtures, generated from a seed. It is not a
// portrait and contains no face or skin tone: brand colours describe the UI, never people.

const FILLS = [palette.copper, palette.plum, palette.sage, palette.copperLight, palette.sand, palette.ink];

/** Small deterministic PRNG (mulberry32) so a seed always draws the same art. */
function random(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

type ProfileArtProps = { seed: number; initial: string };

export const ProfileArt = memo(function ProfileArt({ seed, initial }: ProfileArtProps) {
  const rand = random(seed);
  const pick = () => FILLS[Math.floor(rand() * FILLS.length)];
  const base = pick();
  const shapes = Array.from({ length: 4 }, (_, i) => ({
    kind: i % 2 === 0 ? 'circle' : 'arch',
    x: 10 + rand() * 80,
    y: 10 + rand() * 80,
    r: 14 + rand() * 26,
    fill: pick(),
    opacity: 0.55 + rand() * 0.4,
  }));

  return (
    <View style={StyleSheet.absoluteFill} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
        <Rect x="0" y="0" width="100" height="100" fill={base === palette.sand ? palette.cream : palette.sand} />
        {shapes.map((s, i) =>
          s.kind === 'circle' ? (
            <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill={s.fill} opacity={s.opacity} />
          ) : (
            <Path
              key={i}
              d={`M${s.x - s.r} ${s.y + s.r} V${s.y} A${s.r} ${s.r} 0 0 1 ${s.x + s.r} ${s.y} V${s.y + s.r} Z`}
              fill={s.fill}
              opacity={s.opacity}
            />
          ),
        )}
        <Circle cx="50" cy="50" r="17" fill={palette.cream} opacity={0.92} />
      </Svg>
      <View style={styles.initialWrap}>
        {/* A native Text renders the initial more crisply than SVG text on every platform. */}
        <AppText variant="display" color="text" accessible={false} accessibilityRole="none" aria-hidden>
          {initial}
        </AppText>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  initialWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
