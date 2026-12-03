import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AuthProvider } from '@/lib/auth-context';
import { Toaster } from '@/components/ui/toast';
import './globals.css';

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
).replace(/\/$/, '');

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'GitFolio — GitHub to Developer Portfolio Generator',
    template: '%s | GitFolio',
  },
  description:
    'Enter any GitHub username to score repositories, generate concise project descriptions, and publish a responsive developer portfolio plus one-page resume PDF.',
  openGraph: {
    type: 'website',
    siteName: 'GitFolio',
    title: 'GitFolio — GitHub to Developer Portfolio Generator',
    description:
      'Turn public GitHub repositories into a Minimal, Bento, or Terminal developer portfolio with live charts and instant sync.',
    url: siteUrl,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GitFolio — GitHub to Developer Portfolio Generator',
    description:
      'Turn public GitHub repositories into a Minimal, Bento, or Terminal developer portfolio with live charts and instant sync.',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className="dark"
    >
      <body className="min-h-screen bg-[#0B0D12] text-[#E6E8EE] antialiased selection:bg-[#4F46E5]/35 selection:text-white">
        <AuthProvider>
          {children}
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  );
}
