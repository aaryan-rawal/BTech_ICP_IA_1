'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Sparkles,
  PenSquare,
  Palette,
  BarChart3,
  ShieldAlert,
  LogOut,
  ExternalLink,
  Menu,
  X,
} from 'lucide-react';
import { AuthProvider, useAuth } from '@/lib/auth-context';
import { AuthGuard } from '@/components/AuthGuard';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/app', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/app/generate', label: 'Generate', icon: Sparkles },
  { href: '/app/editor', label: 'Editor', icon: PenSquare },
  { href: '/app/templates', label: 'Templates', icon: Palette },
  { href: '/app/analytics', label: 'Analytics', icon: BarChart3 },
];

function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, portfolioSummary, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    router.replace('/login');
  };

  const navContent = (
    <div className="flex flex-col h-full justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <Link href="/" className="flex items-center gap-2 font-bold text-base text-[#E6E8EE]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#A3E635]" />
            GH Portfolio
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white p-1"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1" aria-label="Creator workspace navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/app' ? pathname === '/app' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-[#4F46E5]',
                  active
                    ? 'bg-[#4F46E5] text-white'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}

          {user?.role === 'ADMIN' && (
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-[#A3E635] hover:bg-slate-800/70 transition focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" />
              Admin Console
            </Link>
          )}
        </nav>
      </div>

      <div className="space-y-3 border-t border-slate-800 pt-4">
        {portfolioSummary?.status === 'PUBLISHED' && (
          <Link
            href={`/u/${portfolioSummary.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between rounded-lg border border-slate-700 bg-[#0B0D12] px-3 py-2 text-xs font-medium text-[#A3E635] hover:border-[#A3E635]/60 transition"
          >
            <span>/u/{portfolioSummary.slug}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        )}

        <div className="px-2">
          <p className="text-xs font-medium text-slate-300 truncate">{user?.email}</p>
          <p className="text-[11px] text-slate-500 uppercase tracking-wide">{user?.role}</p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-red-500/10 hover:text-red-300 transition focus:outline-none focus:ring-2 focus:ring-[#EF4444]"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0B0D12] text-[#E6E8EE] flex flex-col lg:flex-row">
      {/* Mobile top bar */}
      <header className="lg:hidden flex items-center justify-between border-b border-slate-800 bg-[#151922] px-4 py-3">
        <Link href="/app" className="flex items-center gap-2 font-bold text-sm">
          <span className="h-2 w-2 rounded-full bg-[#A3E635]" />
          GH Portfolio
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation menu"
          className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 bg-[#151922] border-r border-slate-800 h-full">
            {navContent}
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800 bg-[#151922] sticky top-0 h-screen">
        {navContent}
      </aside>

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}

export default function AppWorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <AuthGuard>
        <AppShell>{children}</AppShell>
      </AuthGuard>
    </AuthProvider>
  );
}
