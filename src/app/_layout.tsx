import { QueryClientProvider } from '@tanstack/react-query';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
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
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function RootStack() {
  const { status } = useSession();
  const { onboarding, retry } = useOnboardingStatus();
  const insets = useSafeAreaInsets();
  const signedIn = status === 'signed-in';
  const isPublicPage = PUBLIC_PATHS.has(usePathname());

  useEffect(() => {
    const timer = setTimeout(hideSplash, SPLASH_FAILSAFE_MS);
    return () => clearTimeout(timer);
  }, []);

  // While the stored session is read, show the same espresso + logo as the native splash, so even
  // an early hide shows no white flash and the wrong screen never appears.
  // Signed in: wait for the profile too, so nobody sees the tabs before onboarding or vice versa.
  if ((status === 'loading' || (signedIn && onboarding === 'loading')) && !isPublicPage) {
    return (
      <>
        <StatusBar style="light" />
        <BrandedLoadingScreen />
      </>
    );
  }

  if (signedIn && onboarding === 'error' && !isPublicPage) {
    return (
      <View style={styles.root} onLayout={hideSplash}>
        <StatusBar style="dark" />
        <ProfileLoadError onRetry={retry} />
      </View>
    );
  }

  return (
    // The native splash fades out only once the first screen has laid out.
    <View style={styles.root} onLayout={hideSplash}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Protected guard={!signedIn}>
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
      {/* Form results (sign-in, sign-up, password). After the Stack so it sits above every screen. */}
      <Toast config={toastConfig} topOffset={insets.top + spacing.sm} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
});
