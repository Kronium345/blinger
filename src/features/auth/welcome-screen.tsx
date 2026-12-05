import * as AppleAuthentication from 'expo-apple-authentication';
import { Image } from 'expo-image';
import { Link, router } from 'expo-router';
import { HeartHandshake, Mail, MessageCircleHeart, UserPlus, ShieldCheck, Sparkles, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { dataSource } from '@/api';
import { BlingerBrandHeader } from '@/components/brand/blinger-brand-header';
import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/text';
import { showBanner } from '@/lib/notifications/banner';
import { colors, iconSize, radius, spacing, touchTarget } from '@/theme';

import { useSession } from './session-provider';
import { useAppleSignIn } from './use-apple-sign-in';
import { useGoogleSignIn } from './use-google-sign-in';

const PILLARS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: Sparkles, title: 'Common Ground', body: 'See the goals and interests you share, not just a photo.' },
  { icon: MessageCircleHeart, title: 'Break the Ice', body: 'Answer a prompt together after you match. Skip any time.' },
  { icon: ShieldCheck, title: 'Safety built in', body: 'Report or block from every profile, match and chat.' },
];

export function WelcomeScreen() {
  const { api, signIn } = useSession();
  const apple = useAppleSignIn();
  const google = useGoogleSignIn();
  const [startingDemo, setStartingDemo] = useState(false);

  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
    } catch (error) {
      showBanner({ title: 'Couldn’t sign you in', message: error instanceof Error ? error.message : 'Please try again.' });
    }
  };

  const startDemo = () =>
    run(async () => {
      setStartingDemo(true);
      try {
        await signIn(await api.auth.startDemoSession());
      } finally {
        setStartingDemo(false);
      }
    });

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
        <SafeAreaView edges={['top']} style={styles.hero}>
          <BlingerBrandHeader tone="dark" size="lg" />
          <AppText variant="title" color="textInverse" style={styles.tagline}>
            Different roots.{'\n'}Real connections.
          </AppText>
          <AppText variant="body" color="textInverse" style={styles.intro}>
            A dating app celebrating Black and redheaded communities, and welcoming every respectful adult who wants to join
            them.
          </AppText>
        </SafeAreaView>

        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <View style={styles.pillars}>
            {PILLARS.map(({ icon: Icon, title, body }) => (
              <View key={title} style={styles.pillar}>
                <View style={styles.pillarIcon}>
                  <Icon size={iconSize.md} color={colors.primary} />
                </View>
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{title}</AppText>
                  <AppText variant="caption" color="textMuted">
                    {body}
                  </AppText>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.actions}>
            {apple.isAvailable ? (
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                cornerRadius={radius.pill}
                style={styles.appleButton}
                onPress={() => run(apple.signIn)}
              />
            ) : null}
            {google.isAvailable ? (
              <Button
                label="Continue with Google"
                variant="outline"
                loading={google.isSigningIn}
                onPress={() => run(google.signIn)}
                leading={<Image source={require('@/assets/branding/google-g.svg')} style={styles.googleG} accessible={false} />}
              />
            ) : null}
            <Button
              label="Create an account"
              variant={apple.isAvailable || google.isAvailable ? 'outline' : 'primary'}
              icon={UserPlus}
              onPress={() => router.push('/auth/sign-up')}
            />
            <Button label="Sign in with email" variant="outline" icon={Mail} onPress={() => router.push('/auth/sign-in')} />
            {/* The demo uses FICTIONAL fixtures on the device: development and preview builds only. */}
            {__DEV__ || dataSource === 'mock' ? (
              <Button label="Explore demo profiles" variant="ghost" icon={HeartHandshake} loading={startingDemo} onPress={startDemo} />
            ) : null}
          </View>

          <AppText variant="caption" color="textMuted" align="center" style={styles.fineprint}>
            Blinger is for adults aged 18 and over.{'\n'}
            {dataSource === 'mock'
              ? 'Preview build: every profile is fictional and nothing leaves this device.'
              : 'By continuing you agree to our Terms and Privacy Policy.'}
          </AppText>
          <View style={styles.links}>
            {(
              [
                ['/support', 'Support'],
                ['/privacy', 'Privacy'],
                ['/delete-account', 'Delete account'],
              ] as const
            ).map(([href, label]) => (
              <Link key={href} href={href} style={styles.link}>
                <AppText variant="label" style={styles.underline}>
                  {label}
                </AppText>
              </Link>
            ))}
          </View>
        </SafeAreaView>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: spacing.lg },
  link: { paddingVertical: spacing.sm, minHeight: touchTarget },
  underline: { textDecorationLine: 'underline' },
  root: { flex: 1, backgroundColor: colors.surfaceInverse },
  scroll: { flexGrow: 1 },
  flex: { flex: 1 },
  hero: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  tagline: { marginTop: spacing.lg },
  intro: { opacity: 0.9, maxWidth: 420 },
  sheet: {
    flexGrow: 1,
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    gap: spacing.xl,
  },
  pillars: { gap: spacing.lg },
  pillar: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  pillarIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { gap: spacing.md, marginTop: 'auto' },
  appleButton: { height: 54, width: '100%' },
  googleG: { width: 20, height: 20 },
  fineprint: { paddingHorizontal: spacing.lg },
});
