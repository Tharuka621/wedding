/** @type {import('next').NextConfig} */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const path = require('node:path');

const nextConfig = {
  turbopack: {
    root: path.resolve(__dirname),
  },
  // The MySQL driver uses Node.js networking and loads files at run time, so it is not bundled.
  serverExternalPackages: ['mysql2'],
  // Artwork in /public rarely changes, so browsers keep it for a day instead of asking about it on every visit.
  async headers() {
    const headers = [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }];
    return [{ source: '/images/:path*', headers }, { source: '/assets/:path*', headers }];
  },
};

module.exports = nextConfig;
