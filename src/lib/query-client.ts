import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

// On iOS and Android, "focused" means the app is in the foreground, so polling (chat, unread badge)
// pauses in the background. Web already uses the page's visibility.
if (Platform.OS !== 'web') {
  focusManager.setEventListener((setFocused) => {
    const subscription = AppState.addEventListener('change', (state) => setFocused(state === 'active'));
    return () => subscription.remove();
  });
}

/**
 * One client for the app. In-memory cache only: profile data is never persisted to
 * unencrypted storage (AGENTS.md › Architecture).
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    },
  },
});
