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
            'We never infer anything about you from your photos or name. Sharing your identity is optional and you can change it any time.',
            'Alerts never include names or messages, and we never sell your data.',
          ],
        },
      ]}
    >
      <Button label="Read the Privacy Policy" icon={ExternalLink} onPress={open} />
    </LegalPage>
  );
}
