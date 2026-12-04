import * as WebBrowser from 'expo-web-browser';
import { ExternalLink } from 'lucide-react-native';
import { Linking, Platform } from 'react-native';

import { Button } from '@/components/ui/button';
import { PRIVACY_POLICY_URL } from '@/lib/app-info';

import { LegalPage } from './legal-page';

const open = () =>
  Platform.OS === 'web' ? Linking.openURL(PRIVACY_POLICY_URL) : WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL).then(() => {});

// Public privacy page: points to the published Privacy Policy.
export function PrivacyScreen() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="Our Privacy Policy explains what Blinger collects, why, how long we keep it and your rights, including how to delete your account."
      sections={[
        {
          title: 'In short',
          paragraphs: [
            'We never infer anything about you from your photos or name.',
            'Alerts never include names or messages, and we never sell your data.',
          ],
        },
        {
          title: 'Your location',
          paragraphs: [
            'If you choose “Use my location”, your phone works out your nearest town or city once. Only that area is sent to Blinger and shown on your profile. Your exact location is never sent, stored or shared, and you can always pick your area from a list instead.',
          ],
        },
        {
          title: 'Your date of birth',
          paragraphs: [
            'We ask for your date of birth to check you are 18 or over. It stays private: other members only see your age. It can’t be changed in the app; contact support if it’s wrong.',
          ],
        },
        {
          title: 'Matches and Break the Ice',
          paragraphs: [
            'When you match, the other member sees the same profile everyone in Discover sees, nothing more. Your Break the Ice answer is shown to them only once you have both answered.',
            'If either of you unmatches or blocks, the match ends for both of you and both answers are deleted. If you report someone, their answer is kept with the report for review, but only if you had already seen it.',
          ],
        },
        {
          title: 'How you identify (optional)',
          paragraphs: [
            'You can choose to tell us whether you identify as Black, a redhead, or both. It’s optional and saved only with your explicit consent.',
            'It is never shown on your profile, never used to rank, filter or match anyone, and never shared or used in ads, analytics, notifications or Spark Coach. You can change it, or withdraw your consent and delete it straight away, in Profile › Privacy.',
          ],
        },
      ]}
    >
      <Button label="Read the Privacy Policy" icon={ExternalLink} onPress={open} />
    </LegalPage>
  );
}
