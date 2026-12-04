import { HeartHandshake } from 'lucide-react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/text';
import { tw } from '@/theme';

// Matches and chat arrive with api-blinger (matches, messages, Break the Ice prompts).
export default function MatchesScreen() {
  return (
    <Screen>
      <AppText variant="title" style={tw`py-md`}>
        Matches
      </AppText>
      <EmptyState
        icon={HeartHandshake}
        title="No matches yet"
        message="When you and someone both like each other, you’ll find them here, with an optional Break the Ice prompt to get talking."
      />
    </Screen>
  );
}
