import { Mail } from 'lucide-react-native';

import { Button } from '@/components/ui/button';
import { SUPPORT_EMAIL } from '@/lib/app-info';

import { LegalPage, type LegalSection } from './legal-page';
import { openSupportEmail } from './open-email';

// Public account deletion page: Google Play's "Delete account URL". It must work without the
// app. Keep it in step with the in-app flow (src/features/profile/delete-account-flow.tsx) and
// api-blinger's DELETE /users/me.
const sections: LegalSection[] = [
  {
    title: 'Delete it in the app',
    paragraphs: [
      'Open Blinger and go to Profile → Delete account. You’ll be asked to confirm with Apple or Google, then your account is closed straight away and you’re signed out.',
    ],
  },
  {
    title: 'No longer have the app?',
    paragraphs: [
      `Email ${SUPPORT_EMAIL} from the email address linked to your Apple or Google sign-in and ask us to delete your Blinger account. We’ll delete it within 30 days and confirm by email.`,
    ],
  },
  {
    title: 'What we delete',
    paragraphs: [
      'Your account and profile, photos, interests and goals, any identity details you chose to share, your likes, matches, messages and Break the Ice answers, your Spark Coach requests and usage, and your notification settings.',
    ],
  },
  {
    title: 'What we keep, and for how long',
    paragraphs: [
      'Reports and moderation decisions involving your account may be kept, with restricted access, for the period set out in our Privacy Policy, to keep other members safe and meet legal obligations.',
      'Purchase records are kept by Apple, Google and our billing provider RevenueCat as the law requires.',
    ],
  },
  {
    title: 'Subscriptions',
    paragraphs: [
      'Deleting your account does not cancel a Blinger Plus subscription. Cancel it in your App Store or Google Play subscription settings so you aren’t charged again.',
    ],
  },
];

export function DeleteAccountScreen() {
  return (
    <LegalPage
      title="Delete your Blinger account"
      intro="You can delete your account and the data that goes with it at any time."
      sections={sections}
    >
      <Button label="Email a deletion request" icon={Mail} variant="outline" onPress={() => openSupportEmail('Delete my Blinger account')} />
    </LegalPage>
  );
}
