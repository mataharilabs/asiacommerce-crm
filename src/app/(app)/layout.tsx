import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { toProfile } from '@/lib/profile';
import { AppShellClient } from '@/components/app-shell';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  return <AppShellClient user={toProfile(user)}>{children}</AppShellClient>;
}
