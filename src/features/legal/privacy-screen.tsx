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
          title: 'Your email address and password',
          paragraphs: [
            'If you create an account with email, we use your address only to confirm it, to reset your password and to contact you about your account. It’s never shown to other members.',
            'Your password is stored only as a one-way hash, so nobody at Blinger can read it. Codes we email you are single use and stop working after 10 minutes.',
          ],
        },
        {
          title: 'Your gender and who you’d like to see',
          paragraphs: [
            'Your gender (man or woman) is shown on your profile.',
            'Who you’d like to see (men, women or everyone) is private: only you can see it. We use it only to decide who you see and who sees you, both ways, and never for ranking, analytics, notifications or Spark Coach. You can change both in Edit profile.',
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
          title: 'Messages',
          paragraphs: [
            'Only you and your match can read your messages. The other member never sees whether you have read theirs. Messages are not used for ads, analytics, notifications or Spark Coach, and the app doesn’t save them on your phone.',
            'When either of you unmatches or blocks, the conversation is deleted for both of you. If you report a message, that message and up to 10 before it are kept with the report so our team can review it.',
          ],
        },
        {
          title: 'Your photos',
          paragraphs: [
            'Photos are optional. When you add one, we re-save it on our server, which removes hidden details such as location and camera information, and store it privately. Other members only see it through links that stop working after about an hour, and never after you block each other.',
            'Your first photo must show just you. To check this, our own server counts the faces in each photo you add. It only counts: it doesn’t recognise who anyone is, and nothing about a face is kept except whether the photo showed one face, none or several, which only you can see. The photo never leaves our server for this.',
            'Photos are shown to members who can see your profile. They are never used to rank or match anyone, never analysed to guess anything about you, and never used in ads, analytics or Spark Coach. Deleting a photo, or your account, removes it straight away, unless it is part of a report, when it is kept hidden for our safety team.',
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
