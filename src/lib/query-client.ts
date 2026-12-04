import { QueryClient } from '@tanstack/react-query';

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
