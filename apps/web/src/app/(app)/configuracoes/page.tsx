import type { Metadata } from 'next';
import { SettingsScreen } from '@/features/settings/settings-screen';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.nav.settings };

export default function Page() {
  return <SettingsScreen />;
}
