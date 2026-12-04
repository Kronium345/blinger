import { Mail } from 'lucide-react-native';

import { Button } from '@/components/ui/button';
import { SUPPORT_EMAIL } from '@/lib/app-info';

import { LegalPage, type LegalSection } from './legal-page';
import { openSupportEmail } from './open-email';

// Public support page: the App Store and Google Play "Support URL".
const sections: LegalSection[] = [
  {
    title: 'Signing in',
    paragraphs: [
      'Blinger uses Sign in with Apple or Google. If you can’t get in, check you’re using the same Apple or Google account you joined with, then email us.',
    ],
  },
  {
    title: 'Blinger Plus',
    paragraphs: [
      'Plus is a subscription billed by the App Store or Google Play. To cancel or change it, open your store’s subscription settings (or Profile → Membership → Manage subscription). Cancelling keeps Plus until the end of the period you’ve paid for.',
      'Changed phone? Tap Restore purchases in Profile → Membership or on the Plus screen.',
    ],
  },
  {
    title: 'Spark Coach',
    paragraphs: [
      'Spark Coach suggestions are optional and you edit them before using them. It never messages anyone for you. Free members get 3 requests a month and Plus members 40; allowances reset on the 1st of each month (UTC).',
    ],
  },
  {
    title: 'Safety',
    paragraphs: [
      'Reporting and blocking are free for everyone. Use Report or Block on any profile card or match. Blocking hides you from each other straight away.',
      'If you are in danger or someone is at risk of harm, contact the emergency services first (999 in the UK).',
    ],
  },
  {
    title: 'Privacy',
    paragraphs: [
      'How Blinger uses your data is explained in our Privacy Policy at /privacy.',
      'Your exact location is never stored: only the area you pick. Your date of birth stays private (people see your age). Telling us how you identify is optional, never shown to anyone, and you can withdraw it any time in Profile › Privacy.',
    ],
  },
  {
    title: 'Deleting your account',
    paragraphs: ['Delete your account in Profile → Delete account. Without the app, see /delete-account.'],
  },
];

export function SupportScreen() {
  return (
    <LegalPage
      title="Support"
      intro={`Need help with Blinger? Email ${SUPPORT_EMAIL} and we’ll reply as soon as we can.`}
      sections={sections}
    >
      <Button label="Email support" icon={Mail} onPress={() => openSupportEmail('Blinger help')} />
    </LegalPage>
  );
}
