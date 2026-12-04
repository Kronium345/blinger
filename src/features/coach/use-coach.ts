import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import type { CoachResult, CoachSuggestion } from '@/api';
import { useSession } from '@/features/auth/session-provider';
import { membershipKeys } from '@/features/membership/membership-provider';
import { useMembership } from '@/features/membership/use-membership';

import { coachErrorMessage } from './coach-errors';

/** A suggestion the member can edit before copying. Nothing is ever sent for them. */
export type EditableSuggestion = CoachSuggestion & { draft: string };

/** Runs one Spark Coach tool and keeps its editable suggestions. Usage is refreshed from the server. */
export function useCoachRequest<Input>(run: (api: ReturnType<typeof useSession>['api'], input: Input) => Promise<CoachResult>) {
  const { api, session } = useSession();
  const { isPlus } = useMembership();
  const queryClient = useQueryClient();
  const [suggestions, setSuggestions] = useState<EditableSuggestion[]>([]);
  const [demo, setDemo] = useState(false);

  const mutation = useMutation({
    mutationFn: (input: Input) => run(api, input),
    onSuccess: (result) => {
      setDemo(result.demo);
      setSuggestions(result.suggestions.map((s) => ({ ...s, draft: s.text })));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: membershipKeys.usage(session?.userId ?? 'signed-out') }),
  });

  return {
    request: mutation.mutate,
    isPending: mutation.isPending,
    error: mutation.error ? coachErrorMessage(mutation.error, { isPlus }) : null,
    suggestions,
    demo,
    edit: (id: string, draft: string) => setSuggestions((list) => list.map((s) => (s.id === id ? { ...s, draft } : s))),
    discard: (id: string) => setSuggestions((list) => list.filter((s) => s.id !== id)),
    clear: () => setSuggestions([]),
  };
}
