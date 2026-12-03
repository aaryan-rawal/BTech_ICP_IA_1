import Link from 'next/link';
import { ArrowLeft, Compass } from 'lucide-react';
import { Card } from '@/components/ui/card';

/**
 * Global 404 Not Found page rendered for unknown routes as well as unpublished
 * or taken-down /u/[slug] portfolios (we never return 403 to prevent slug enumeration).
 */
export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#0B0D12] text-[#E6E8EE] px-4 py-20 flex items-center justify-center">
      <Card padding="lg" className="w-full max-w-md text-center space-y-6">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#1C2230] text-[#A3E635]">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-mono text-[#A3E635]">404 · NOT FOUND</p>
          <h1 className="text-2xl font-bold tracking-tight font-display">
            Portfolio not found
          </h1>
          <p className="text-sm text-[#98A2B3] leading-relaxed">
            This portfolio link does not exist or is not currently published. You can
            preview any public GitHub profile from the home page.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#4F46E5] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#4338CA] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>
          <Link
            href="/preview/octocat"
            className="inline-flex items-center justify-center rounded-lg border border-[#262E3F] bg-[#151922] px-4 py-2.5 text-sm font-medium text-[#E6E8EE] hover:bg-[#1C2230] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
          >
            Try a sample preview
          </Link>
        </div>
      </Card>
    </main>
  );
}
