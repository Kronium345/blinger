import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Bell, BellRing, LifeBuoy, Lock, LogOut, Pencil, ShieldCheck, Sparkles, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { dataSource, GENDER_LABELS, GOAL_LABELS } from '@/api';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/text';
import { useSession } from '@/features/auth/session-provider';
import { MembershipCard } from '@/features/membership/membership-card';
import { allInterests } from '@/features/onboarding/rules/interests';
import { myProfileKey } from '@/features/onboarding/use-onboarding-status';
import { showBanner } from '@/lib/notifications/banner';
import { notificationPermission, requestNotificationPermission, type PermissionState } from '@/lib/notifications/notifications';
import { colors, radius, spacing } from '@/theme';
import { useTabBarClearance } from '@/components/ui/tab-bar-clearance';

import { ProfilePhotos } from './profile-photos';

const PROVIDER_LABEL = { apple: 'Apple', google: 'Google', email: 'Email', demo: 'Demo' } as const;

export function ProfileScreen() {
  const clearance = useTabBarClearance();
  const { session, api, signOut } = useSession();
  const me = useQuery({ queryKey: myProfileKey, queryFn: () => api.me.getProfile() });
  const [permission, setPermission] = useState<PermissionState | null>(null);

  useEffect(() => {
    notificationPermission().then(setPermission);
  }, []);

  const enableNotifications = async () => {
    const granted = await requestNotificationPermission();
    setPermission(granted ? 'granted' : 'denied');
    showBanner(
      granted
        ? { title: 'Notifications on', message: 'We’ll only send generic alerts, never names or messages.', icon: BellRing }
        : { title: 'Notifications are off', message: 'You can turn them on in system settings.' },
    );
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: clearance }]}
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
      >
        <AppText variant="title">Profile</AppText>

        <View style={styles.card}>
          <ProfilePhotos />
          <AppText variant="heading" style={styles.section}>
            {me.data ? `${me.data.displayName}, ${me.data.age}` : '…'}
          </AppText>
          {me.data ? (
            <AppText color="textMuted">
              {me.data.gender ? `${GENDER_LABELS[me.data.gender]} · ` : ''}
              {me.data.areaLabel}
            </AppText>
          ) : null}
          <AppText variant="caption" color="textMuted">
            Signed in with {session ? PROVIDER_LABEL[session.provider] : '…'} · {session?.isDemo || dataSource === 'mock' ? 'mock data' : 'Blinger API'}
          </AppText>
          {me.data ? (
            <>
              <AppText variant="overline" color="textMuted" style={styles.section}>
                LOOKING FOR
              </AppText>
              <View style={styles.chips}>
                {me.data.goals.map((g) => (
                  <Chip key={g} label={GOAL_LABELS[g]} />
                ))}
              </View>
              <AppText variant="overline" color="textMuted" style={styles.section}>
                INTERESTS
              </AppText>
              <View style={styles.chips}>
                {allInterests(me.data).map((i) => (
                  <Chip key={i} label={i} />
                ))}
              </View>
              {me.data.bio ? <AppText style={styles.section}>{me.data.bio}</AppText> : null}
              {me.data.prompt ? (
                <View style={styles.section}>
                  <AppText variant="label">{me.data.prompt.question}</AppText>
                  <AppText>{me.data.prompt.answer}</AppText>
                </View>
              ) : null}
            </>
          ) : null}
          <Button label="Edit profile" variant="outline" size="md" icon={Pencil} onPress={() => router.push('/profile/edit')} style={styles.section} />
          <Button
            label="Privacy and optional details"
            variant="ghost"
            size="md"
            icon={Lock}
            accessibilityHint="Your optional self-identification, consent history and how your details are used"
            onPress={() => router.push('/profile/privacy')}
          />
        </View>

        <MembershipCard />

        <View style={styles.card}>
          <AppText variant="heading">Notifications</AppText>
          <AppText variant="caption" color="textMuted">
            Opt in to hear about new matches. Alerts never include names, photos or messages.
          </AppText>
          {permission === 'unsupported' ? (
            <AppText variant="caption">Not available in the web preview.</AppText>
          ) : (
            <Button
              label={permission === 'granted' ? 'Notifications are on' : 'Turn on notifications'}
              variant="outline"
              size="md"
              icon={permission === 'granted' ? BellRing : Bell}
              disabled={permission === 'granted'}
              onPress={enableNotifications}
            />
          )}
          <Button
            label="Preview the match banner"
            variant="ghost"
            size="md"
            icon={Sparkles}
            onPress={() => showBanner({ title: 'It’s mutual!', message: 'This is how a new match will look.', icon: Sparkles })}
          />
        </View>

        <View style={styles.card}>
          <AppText variant="heading">Help and privacy</AppText>
          <Button label="Support" variant="ghost" size="md" icon={LifeBuoy} onPress={() => router.push('/support')} />
          <Button label="Privacy Policy" variant="ghost" size="md" icon={ShieldCheck} onPress={() => router.push('/privacy')} />
        </View>

        <Button label="Sign out" variant="secondary" icon={LogOut} onPress={signOut} />
        <Button
          label="Delete account"
          variant="ghost"
          icon={Trash2}
          accessibilityHint="Explains what is deleted before anything happens"
          onPress={() => router.push('/account/delete')}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingTop: spacing.md },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  section: { marginTop: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
