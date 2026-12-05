import { QueryClientProvider } from '@tanstack/react-query';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { useDeviceContext } from 'twrnc';

import { BrandedLoadingScreen } from '@/components/brand/branded-loading-screen';
import { DynamicNotificationsHost } from '@/components/dynamic-notifications-host';
import { SessionProvider, useSession } from '@/features/auth/session-provider';
import { MembershipProvider } from '@/features/membership/membership-provider';
import { ProfileLoadError } from '@/features/onboarding/profile-load-error';
import { useOnboardingStatus } from '@/features/onboarding/use-onboarding-status';
import { queryClient } from '@/lib/query-client';
import { toastConfig } from '@/lib/toast/toast-config';
import { colors, spacing, tw } from '@/theme';

// Keep the native splash (centred logo on espresso) up until the first real screen has laid out.
// Called at module scope so it runs before React renders anything.
SplashScreen.preventAutoHideAsync().catch(() => {
  // Already hidden (e.g. after a fast refresh): nothing to keep up.
});
SplashScreen.setOptions({ fade: true, duration: 250 });

/** Hide at most once, and never let a failure here block the app. */
let splashHidden = false;
function hideSplash() {
  if (splashHidden) return;
  splashHidden = true;
  SplashScreen.hideAsync().catch(() => {});
}

/**
 * Public pages the stores link to. They don't depend on the session, so they render straight
 * away, and the static web export writes their full text into the HTML (not a loading screen).
 */
const PUBLIC_PATHS = new Set(['/support', '/privacy', '/delete-account']);

/** Last resort: if anything above stalls, the splash still goes away. Session restore has its own 4 s limit. */
const SPLASH_FAILSAFE_MS = 8000;

export default function RootLayout() {
  // Lets twrnc react to window size, font scale and platform changes.
  useDeviceContext(tw);
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <SessionProvider>
            <MembershipProvider>
              <DynamicNotificationsHost>
                <RootStack />
              </DynamicNotificationsHost>
            </MembershipProvider>
          </SessionProvider>
        </QueryClientProvider>
        <ToastHost />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Form results (sign-in, sign-up, password). Outside the screens and their loading states, so a toast
 * shown just before the session changes is not lost, and it sits above every screen.
 */
function ToastHost() {
  const insets = useSafeAreaInsets();
  return <Toast config={toastConfig} topOffset={insets.top + spacing.sm} />;
}

function RootStack() {
  const { status } = useSession();
  const { onboarding, retry } = useOnboardingStatus();
  const signedIn = status === 'signed-in';
  const isPublicPage = PUBLIC_PATHS.has(usePathname());
  // The Stack is always mounted and the loading and error screens cover it. Unmounting the navigator
  // (to show them instead) and remounting it later leaves it with stale state, and Expo Router 58 then
  // repeats ROUTE_NAMES_CHANGED forever ("not handled by any navigator").
  // At launch (stored session read, then the profile) the cover shows the same espresso + logo as the
  // native splash, so nobody sees the wrong screen. After signing in on this run, the auth screen stays
  // with its button spinner instead: a dark cover for a moment between two cream screens is a flash.
  const [sawSignedOut, setSawSignedOut] = useState(false);
  if (status === 'signed-out' && !sawSignedOut) setSawSignedOut(true);
  const loading =
    (status === 'loading' || (signedIn && onboarding === 'loading' && !sawSignedOut)) && !isPublicPage;
  const profileError = signedIn && onboarding === 'error' && !isPublicPage;
  // Keep the auth screens allowed until the profile decides where to go, so a member who just signed
  // in stays on that screen (under the cover or the error) and the guards change once.
  const authAllowed = !signedIn || onboarding === 'loading' || onboarding === 'error';

  useEffect(() => {
    const timer = setTimeout(hideSplash, SPLASH_FAILSAFE_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    // The native splash fades out once the root has laid out; the loading cover mirrors it.
    <View style={styles.root} onLayout={hideSplash}>
      <StatusBar style={loading ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Protected guard={authAllowed}>
          <Stack.Screen name="welcome" />
          <Stack.Screen name="auth/sign-up" />
          <Stack.Screen name="auth/sign-in" />
          <Stack.Screen name="auth/forgot" />
        </Stack.Protected>
        {/* Signed in without a profile: onboarding only. Under 18: the adults-only screen only. */}
        <Stack.Protected guard={signedIn && onboarding === 'needed'}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && onboarding === 'underage'}>
          <Stack.Screen name="underage" />
        </Stack.Protected>
        {/* A profile from before gender was asked: that one step, then the tabs. */}
        <Stack.Protected guard={signedIn && onboarding === 'incomplete'}>
          <Stack.Screen name="profile/gender" options={{ gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="legal/[doc]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="account/delete" options={{ presentation: 'modal' }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && onboarding === 'complete'}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="paywall" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="profile/edit" options={{ presentation: 'modal' }} />
          <Stack.Screen name="profile/privacy" options={{ presentation: 'modal' }} />
          <Stack.Screen name="profile/photos" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
          <Stack.Screen name="profile/camera" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen
            name="safety/[profileId]"
            options={{
              presentation: 'formSheet',
              sheetAllowedDetents: [0.75, 1],
              sheetGrabberVisible: true,
              contentStyle: { backgroundColor: colors.background },
            }}
          />
        </Stack.Protected>
        {/* Public pages: the stores link to these, so they work signed out and on the web. */}
        <Stack.Screen name="support" />
        <Stack.Screen name="privacy" />
        <Stack.Screen name="delete-account" />
      </Stack>
      {loading ? (
        <View style={StyleSheet.absoluteFill}>
          <BrandedLoadingScreen />
        </View>
      ) : profileError ? (
        <View style={[StyleSheet.absoluteFill, styles.root]}>
          <ProfileLoadError onRetry={retry} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
});
