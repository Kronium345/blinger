import type { Metadata } from 'expo-router/server';

export { PrivacyScreen as default } from '@/features/legal/privacy-screen';

// Written into the exported HTML (SDK 58 static rendering ignores expo-router/head).
export function generateMetadata(): Metadata {
  return { title: 'Privacy Policy · Blinger', description: 'How Blinger uses your data, and a link to the full Privacy Policy.' };
}
