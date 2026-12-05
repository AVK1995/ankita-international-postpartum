/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    // Prefer modern formats — smaller LCP/decode with identical visuals.
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      { protocol: 'https', hostname: '**.bodyworx.in' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'cdn.bodyworx.in' },
    ],
  },
  // /register was renamed to /checkout. Keep old ad links / bookmarks
  // working; Next.js carries the query string (utm_*, fbclid) across.
  async redirects() {
    return [{ source: '/register', destination: '/checkout', permanent: true }];
  },
  experimental: {
    // Tree-shake heavy barrel imports so only used members ship in the
    // client bundle (smaller JS → faster hydrate/paint). Behaviour-neutral.
    optimizePackageImports: ['framer-motion', '@phosphor-icons/react', 'lucide-react'],
  },
};

module.exports = nextConfig;
