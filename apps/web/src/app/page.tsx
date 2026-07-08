'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth-provider';

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    router.replace(user ? `/${user.role}` : '/login');
  }, [user, loading, router]);

  return (
    <div className="text-muted-foreground flex min-h-screen items-center justify-center">
      Loading…
    </div>
  );
}
