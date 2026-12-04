import type { Metadata } from 'expo-router/server';

export { DeleteAccountScreen as default } from '@/features/legal/delete-account-screen';

// Written into the exported HTML (SDK 58 static rendering ignores expo-router/head).
export function generateMetadata(): Metadata {
  return { title: 'Delete your account · Blinger', description: 'How to delete your Blinger account and data, in the app or by email.' };
}
