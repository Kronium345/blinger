import type { Metadata } from 'expo-router/server';

export { SupportScreen as default } from '@/features/legal/support-screen';

// Written into the exported HTML (SDK 58 static rendering ignores expo-router/head).
export function generateMetadata(): Metadata {
  return { title: 'Support · Blinger', description: 'Help with Blinger: sign-in, Blinger Plus, Spark Coach, safety and privacy.' };
}
