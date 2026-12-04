import { colors, radius, spacing } from '..';
import { tw } from '../tw';

describe('twrnc is bound to the theme tokens', () => {
  it('resolves semantic colours', () => {
    expect(tw`bg-primary`).toEqual({ backgroundColor: colors.primary });
    expect(tw`text-text-muted`).toEqual({ color: colors.textMuted });
  });

  it('resolves spacing and radius tokens', () => {
    expect(tw`p-screen`).toMatchObject({ paddingTop: spacing.screen, paddingLeft: spacing.screen });
    expect(tw`rounded-xl`).toEqual({ borderRadius: radius.xl });
  });
});
