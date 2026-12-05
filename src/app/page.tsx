import { redirect } from 'next/navigation';

export default function HomePage() {
  // The authenticated shell lives under /app; unauthenticated users land on /login.
  redirect('/login');
}
