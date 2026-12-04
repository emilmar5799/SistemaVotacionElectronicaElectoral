import { redirect } from 'next/navigation';
import { getUserInfo } from '@/lib/auth';
import Nav from './Nav';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUserInfo();

  if (!user) {
    redirect('/login');
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 p-8 transition-colors duration-300">
      <div className="max-w-6xl mx-auto">
        <Nav user={user} />
        {children}
      </div>
    </div>
  );
}
