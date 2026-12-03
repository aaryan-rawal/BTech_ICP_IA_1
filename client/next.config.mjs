/** @type {import('next').NextConfig} */
const nextConfig = {
  // Required so Next.js transpiles TypeScript and JSON imported from ../shared/*
  experimental: {
    externalDir: true,
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'avatars.githubusercontent.com' },
      { protocol: 'https', hostname: 'raw.githubusercontent.com' },
      { protocol: 'https', hostname: 'opengraph.githubassets.com' },
    ],
  },
};

export default nextConfig;
