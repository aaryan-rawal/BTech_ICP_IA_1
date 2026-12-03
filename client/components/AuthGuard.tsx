'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Spinner } from '@/components/ui/spinner';

interface AuthGuardProps {
  children: React.ReactNode;
  requireRole?: 'ADMIN' | 'CREATOR';
}

export function AuthGuard({ children, requireRole }: AuthGuardProps) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      const nextParam = pathname ? `?next=${encodeURIComponent(pathname)}` : '';
      router.replace(`/login${nextParam}`);
      return;
    }
    if (requireRole && user.role !== requireRole) {
      router.replace('/app');
    }
  }, [loading, user, requireRole, router, pathname]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-[#0B0D12] text-[#E6E8EE] flex flex-col items-center justify-center gap-3">
        <Spinner />
        <p className="text-sm text-slate-400">Verifying session...</p>
      </div>
    );
  }

  if (requireRole && user.role !== requireRole) {
    return (
      <div className="min-h-screen bg-[#0B0D12] text-[#E6E8EE] flex items-center justify-center p-6">
        <p className="text-sm text-slate-300">Redirecting...</p>
      </div>
    );
  }

  return <>{children}</>;
}
